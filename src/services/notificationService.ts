import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import { useFlashcardStore } from '../store/useFlashcardStore';
import { useUserStore } from '../store/useUserStore';

export type NotificationType =
  | 'LIVES_FULL'
  | 'STREAK_DANGER'
  | 'STREAK_EMERGENCY'
  | 'SRS_DUE'
  | 'LEARNING_PILL'
  | 'FEEDBACK_SYNC';

export interface LocalNotificationPayload {
  id: string;
  title: string;
  body: string;
  type: NotificationType;
  route: string;
  data?: Record<string, any>;
  scheduledAt: string;
  isDelivered?: boolean;
}

export interface NotificationPermissionStatus {
  granted: boolean;
  status: string;
  canAskAgain: boolean;
}

const CHANNEL_ID = 'flashlens-alerts';
const NOTIFICATIONS_STORAGE_KEY = '@flashlens_local_notifications';
const NOTIFICATION_PREF_KEY = '@flashlens_notifications_enabled';

// Configurar cómo responde el sistema ante notificaciones en primer plano
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

function buildLocalDate(daysOffset: number, hour: number, minute: number): Date {
  const target = new Date();
  target.setDate(target.getDate() + daysOffset);
  target.setHours(hour, minute, 0, 0);
  return target;
}

class NotificationService {
  private static instance: NotificationService;
  private listeners: ((notification: LocalNotificationPayload) => void)[] = [];
  private navigationListeners: ((route: string, data?: any) => void)[] = [];
  private isConfigured: boolean = false;
  private scheduledLivesFullId: string | null = null;
  private syncPromise: Promise<void> | null = null;
  private syncQueued: boolean = false;
  private pendingModalRoute: { route: string; data?: any } | null = null;
  private pendingNavigationRoute: { route: string; data?: any } | null = null;
  private lastHandledResponseId: string | null = null;

  public static getInstance(): NotificationService {
    if (!NotificationService.instance) {
      NotificationService.instance = new NotificationService();
      NotificationService.instance.setupNotificationChannels();
      NotificationService.instance.setupResponseListener();
    }
    return NotificationService.instance;
  }

  private hasActiveSession(): boolean {
    try {
      const { isLoggedIn, isOnboarded } = useUserStore.getState();
      return Boolean(isLoggedIn && isOnboarded);
    } catch {
      return false;
    }
  }

  public async setupNotificationChannels(): Promise<void> {
    if (this.isConfigured) return;
    try {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
          name: 'Alertas FlashLens',
          description: 'Recordatorios de racha, vidas recuperadas y repaso diario',
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#E8B400',
          enableVibrate: true,
          enableLights: true,
          showBadge: true,
          sound: 'default',
        });
      }
      this.isConfigured = true;
    } catch (e) {
      console.warn('Error configurando canal de notificaciones Android:', e);
    }
  }

  private handleNotificationResponse(response: Notifications.NotificationResponse | null | undefined): void {
    if (!response) return;
    const responseId = response.notification?.request?.identifier || null;
    if (responseId && this.lastHandledResponseId === responseId) {
      return;
    }
    const contentData = response.notification?.request?.content?.data as Record<string, any> | undefined;
    if (!contentData?.route) return;

    if (responseId) {
      this.lastHandledResponseId = responseId;
    }
    Notifications.clearLastNotificationResponse?.();

    this.dispatchNavigation(String(contentData.route), contentData);
  }

  private setupResponseListener(): void {
    try {
      Notifications.addNotificationResponseReceivedListener(response => {
        this.handleNotificationResponse(response);
      });
    } catch (e) {
      console.warn('Error configurando response listener de notificaciones:', e);
    }
  }

  public async checkInitialNotificationResponse(): Promise<void> {
    try {
      const lastResponse =
        typeof Notifications.getLastNotificationResponse === 'function'
          ? Notifications.getLastNotificationResponse()
          : await Notifications.getLastNotificationResponseAsync();
      this.handleNotificationResponse(lastResponse);
    } catch (e) {
      console.warn('Error leyendo última respuesta de notificación:', e);
    }
  }

  public async getPermissionStatus(): Promise<NotificationPermissionStatus> {
    if (Platform.OS === 'web') {
      return { granted: true, status: 'granted', canAskAgain: true };
    }
    try {
      const perm: any = await Notifications.getPermissionsAsync();
      const status = String(perm?.status || (perm?.granted ? 'granted' : 'undetermined'));
      const granted = Boolean(perm?.granted || status === 'granted');
      const canAskAgain = perm?.canAskAgain !== false;
      return { granted, status, canAskAgain };
    } catch {
      return { granted: false, status: 'denied', canAskAgain: false };
    }
  }

  public async requestPermissionDetailed(): Promise<NotificationPermissionStatus> {
    if (Platform.OS === 'web') {
      return { granted: true, status: 'granted', canAskAgain: true };
    }
    try {
      await this.setupNotificationChannels();
      const current = await this.getPermissionStatus();
      if (current.granted) return current;

      const req: any = await Notifications.requestPermissionsAsync();
      const status = String(req?.status || (req?.granted ? 'granted' : 'denied'));
      const granted = Boolean(req?.granted || status === 'granted');
      const canAskAgain = req?.canAskAgain !== false;
      return { granted, status, canAskAgain };
    } catch {
      return { granted: false, status: 'denied', canAskAgain: false };
    }
  }

  public async requestPermissions(): Promise<boolean> {
    const res = await this.requestPermissionDetailed();
    return res.granted;
  }

  public async ensurePermissionsIfUndetermined(): Promise<boolean> {
    if (!this.hasActiveSession() || !(await this.isEnabled())) {
      return false;
    }
    const current = await this.getPermissionStatus();
    if (current.granted) {
      await this.syncDailyNotificationSchedule();
      return true;
    }
    if (current.status === 'undetermined' && current.canAskAgain) {
      const req = await this.requestPermissionDetailed();
      if (req.granted) {
        await this.syncDailyNotificationSchedule();
        return true;
      }
    }
    return false;
  }

  public async isEnabled(): Promise<boolean> {
    try {
      const val = await AsyncStorage.getItem(NOTIFICATION_PREF_KEY);
      if (val !== null) return val === 'true';
      return Boolean(useUserStore.getState().profile.notificationsEnabled);
    } catch {
      return Boolean(useUserStore.getState().profile.notificationsEnabled);
    }
  }

  public async syncPreferenceFromProfile(enabled: boolean): Promise<void> {
    try {
      await AsyncStorage.setItem(NOTIFICATION_PREF_KEY, enabled ? 'true' : 'false');
      if (!enabled || !this.hasActiveSession()) {
        await this.cancelAll();
        return;
      }

      const perm = await this.getPermissionStatus();
      if (perm.granted) {
        await this.syncDailyNotificationSchedule();
      } else if (perm.status === 'undetermined' && perm.canAskAgain) {
        const req = await this.requestPermissionDetailed();
        if (req.granted) {
          await this.syncDailyNotificationSchedule();
        }
      }
    } catch (e) {
      console.warn('Error sincronizando preferencia de notificaciones:', e);
    }
  }

  public async setEnabled(
    enabled: boolean
  ): Promise<{ enabled: boolean; granted: boolean; canAskAgain: boolean }> {
    try {
      if (!enabled) {
        await AsyncStorage.setItem(NOTIFICATION_PREF_KEY, 'false');
        await this.cancelAll();
        return { enabled: false, granted: false, canAskAgain: true };
      }

      await this.setupNotificationChannels();
      const perm = await this.requestPermissionDetailed();
      if (!perm.granted) {
        await AsyncStorage.setItem(NOTIFICATION_PREF_KEY, 'false');
        await this.cancelAll();
        return { enabled: false, granted: false, canAskAgain: perm.canAskAgain };
      }

      await AsyncStorage.setItem(NOTIFICATION_PREF_KEY, 'true');
      await this.syncDailyNotificationSchedule();
      return { enabled: true, granted: true, canAskAgain: true };
    } catch (e) {
      console.error('Error guardando preferencia de notificaciones:', e);
      return { enabled: false, granted: false, canAskAgain: false };
    }
  }

  /**
   * Serializa sincronizaciones concurrentes para evitar carreras al cancelar/reprogramar.
   */
  public async syncDailyNotificationSchedule(): Promise<void> {
    if (this.syncPromise) {
      this.syncQueued = true;
      await this.syncPromise;
      return;
    }

    this.syncPromise = (async () => {
      do {
        this.syncQueued = false;
        await this.performSyncDailyNotificationSchedule();
      } while (this.syncQueued);
    })().finally(() => {
      this.syncPromise = null;
    });

    await this.syncPromise;
  }

  /**
   * Programa la cadencia diaria de notificaciones locales en Android/iOS:
   * 1. 12:00 PM: Píldora del Día (DAILY)
   * 2. 04:00 PM: Repaso SM-2 (hoy si aún no pasa y hay vencidas + respaldo mañana)
   * 3. 08:00 PM y 10:30 PM: Alertas de racha (hoy solo si falta practicar; mañana siempre garantizadas)
   * 4. Vidas al 100% si hay regeneración pendiente
   */
  private async performSyncDailyNotificationSchedule(): Promise<void> {
    if (!this.hasActiveSession() || !(await this.isEnabled())) {
      await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
      this.scheduledLivesFullId = null;
      return;
    }

    const perm = await this.getPermissionStatus();
    if (!perm.granted) {
      return;
    }

    try {
      await this.setupNotificationChannels();
      await Notifications.cancelAllScheduledNotificationsAsync();
      this.scheduledLivesFullId = null;

      const channelConfig = Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {};
      const { profile: userState, lives } = useUserStore.getState();
      const now = new Date();
      const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const hasPracticedToday = userState.lastStreakDate === todayStr;

      // 1. [12:00 PM] Píldora del Día (diaria recurrente)
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Píldora del Día disponible',
          body: 'Descubre tu nueva expresión de hoy, escucha su pronunciación nativa y guárdala en tu mazo.',
          data: { route: 'PILL_MODAL' },
          sound: 'default',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: 12,
          minute: 0,
          ...channelConfig,
        },
      });

      // 2. [04:00 PM] Repaso SM-2 (sin conteo fijo obsoleto en días futuros)
      const flashcardState = useFlashcardStore.getState();
      const dueCount = flashcardState.getDueCards().length;
      const totalCards = flashcardState.cards.length;
      const todayReviewDate = buildLocalDate(0, 16, 0);

      if (dueCount > 0 && todayReviewDate.getTime() > now.getTime() + 60_000) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title:
              dueCount === 1
                ? 'Tienes 1 tarjeta pendiente de repaso'
                : `Tienes ${dueCount} tarjetas pendientes de repaso`,
            body: 'Tu calendario SM-2 calculó que hoy es el momento óptimo para afianzarlas.',
            data: { route: 'REVIEW_MODAL' },
            sound: 'default',
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: todayReviewDate,
            ...channelConfig,
          },
        });
      }

      if (totalCards > 0) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: 'Hora de tu repaso SM-2',
            body: 'Dedica 2 minutos a reforzar tu vocabulario antes de olvidarlo.',
            data: { route: 'REVIEW_MODAL' },
            sound: 'default',
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: buildLocalDate(1, 16, 0),
            ...channelConfig,
          },
        });
      }

      // 3. [08:00 PM y 10:30 PM] Alertas de Racha
      const streak = userState.currentStreak || 0;
      const streakWord = streak === 1 ? 'día' : 'días';

      if (!hasPracticedToday) {
        const todayWarning = buildLocalDate(0, 20, 0);
        if (todayWarning.getTime() > now.getTime() + 60_000) {
          await Notifications.scheduleNotificationAsync({
            content: {
              title:
                streak > 0
                  ? `Protege tu racha de ${streak} ${streakWord}`
                  : 'Mantén vivo tu hábito de hoy',
              body: 'Aún no has completado tu práctica de hoy. Solo toma 2 minutos.',
              data: { route: 'STREAK_DANGER' },
              sound: 'default',
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: todayWarning,
              ...channelConfig,
            },
          });
        }

        const todayEmergency = buildLocalDate(0, 22, 30);
        if (todayEmergency.getTime() > now.getTime() + 60_000) {
          await Notifications.scheduleNotificationAsync({
            content: {
              title:
                streak > 0
                  ? `Últimos 90 min para salvar tu racha de ${streak} ${streakWord}`
                  : 'Última oportunidad del día',
              body: 'Falta menos de hora y media para medianoche. Entra ahora y completa una sesión corta.',
              data: { route: 'STREAK_EMERGENCY' },
              sound: 'default',
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: todayEmergency,
              ...channelConfig,
            },
          });
        }
      }

      // Siempre garantizar alertas de racha para mañana, incluso si hoy ya practicó
      const tomorrowWarningTitle =
        hasPracticedToday && streak > 0
          ? `Protege tu racha de ${streak} ${streakWord}`
          : 'Protege tu racha diaria';
      const tomorrowEmergencyTitle =
        hasPracticedToday && streak > 0
          ? `Últimos 90 min para salvar tu racha de ${streak} ${streakWord}`
          : 'Últimos 90 min para mantener tu racha';

      await Notifications.scheduleNotificationAsync({
        content: {
          title: tomorrowWarningTitle,
          body: 'Aún no has completado tu práctica de hoy. Solo toma 2 minutos.',
          data: { route: 'STREAK_DANGER' },
          sound: 'default',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: buildLocalDate(1, 20, 0),
          ...channelConfig,
        },
      });

      await Notifications.scheduleNotificationAsync({
        content: {
          title: tomorrowEmergencyTitle,
          body: 'Falta menos de hora y media para medianoche. Entra ahora y completa una sesión corta.',
          data: { route: 'STREAK_EMERGENCY' },
          sound: 'default',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: buildLocalDate(1, 22, 30),
          ...channelConfig,
        },
      });

      // 4. Vidas al 100% si faltan corazones
      if (lives.currentLives < lives.maxLives && lives.nextRegenerationAt) {
        const msUntilNext = Math.max(0, new Date(lives.nextRegenerationAt).getTime() - Date.now());
        const remainingLives = Math.max(0, lives.maxLives - lives.currentLives - 1);
        const secondsUntilFull = Math.ceil(msUntilNext / 1000) + remainingLives * 15 * 60;
        if (secondsUntilFull > 0) {
          await this.scheduleLivesFull(secondsUntilFull);
        }
      }
    } catch (e) {
      console.warn('Error sincronizando calendario de notificaciones:', e);
    }
  }

  /**
   * Notificación de recuperación completa de vidas
   */
  public async scheduleLivesFull(secondsUntilFull: number): Promise<void> {
    if (!this.hasActiveSession() || !(await this.isEnabled()) || secondsUntilFull <= 0) {
      return;
    }

    const perm = await this.getPermissionStatus();
    if (!perm.granted) return;

    try {
      await this.setupNotificationChannels();
      await this.cancelLivesFull();

      this.scheduledLivesFullId = await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Tus 5 vidas están al 100%',
          body: 'Recuperaste todos tus corazones. Vuelve al Roadmap para continuar tu lección.',
          data: { route: '/(tabs)/roadmap' },
          sound: 'default',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: Math.max(1, Math.round(secondsUntilFull)),
          ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
        },
      });
    } catch (e) {
      console.warn('Error programando notificación nativa de vidas:', e);
    }
  }

  public async cancelLivesFull(): Promise<void> {
    if (!this.scheduledLivesFullId) return;
    try {
      await Notifications.cancelScheduledNotificationAsync(this.scheduledLivesFullId);
    } catch {
      // ignore if already fired or missing
    } finally {
      this.scheduledLivesFullId = null;
    }
  }

  /**
   * Notificación de feedback sincronizado
   */
  public async notifyFeedbackSynced(count: number): Promise<void> {
    const payload: LocalNotificationPayload = {
      id: `fb-synced-${Date.now()}`,
      title: 'Opiniones enviadas',
      body:
        count === 1
          ? 'Tu comentario se sincronizó con éxito en Google Sheets.'
          : `Tus ${count} comentarios pendientes se sincronizaron con éxito en Google Sheets.`,
      type: 'FEEDBACK_SYNC',
      route: '/(tabs)/profile',
      scheduledAt: new Date().toISOString(),
      isDelivered: true,
    };

    if (AppState.currentState === 'active' || Platform.OS === 'web') {
      this.notifyListeners(payload);
      return;
    }

    if (!(await this.isEnabled())) return;
    const perm = await this.getPermissionStatus();
    if (!perm.granted) return;

    try {
      await this.setupNotificationChannels();
      await Notifications.scheduleNotificationAsync({
        content: {
          title: payload.title,
          body: payload.body,
          data: { route: payload.route },
          sound: 'default',
        },
        trigger: Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null,
      });
    } catch (e) {
      console.warn('Error disparando notificación nativa de feedback:', e);
    }
  }

  /**
   * Dispara una notificación de prueba real en el sistema Android/iOS
   */
  public async triggerTestNotification(
    type: NotificationType
  ): Promise<{ payload: LocalNotificationPayload | null; granted: boolean; canAskAgain: boolean }> {
    await this.setupNotificationChannels();
    const perm = await this.requestPermissionDetailed();
    if (!perm.granted) {
      return { payload: null, granted: false, canAskAgain: perm.canAskAgain };
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

    const dueCount = useFlashcardStore.getState().getDueCards().length;
    const streak = useUserStore.getState().profile.currentStreak || 0;
    const streakWord = streak === 1 ? 'día' : 'días';

    let title = 'Notificación FlashLens';
    let body = 'Sistema de notificaciones locales activo en este dispositivo.';
    let route = '/(tabs)';

    if (type === 'LIVES_FULL') {
      title = 'Tus 5 vidas están al 100%';
      body = 'Recuperaste todos tus corazones. Vuelve al Roadmap para continuar tu lección.';
      route = '/(tabs)/roadmap';
    } else if (type === 'STREAK_DANGER') {
      title =
        streak > 0
          ? `Protege tu racha de ${streak} ${streakWord}`
          : 'Mantén vivo tu hábito de hoy';
      body = 'Aún no has completado tu práctica de hoy. Solo toma 2 minutos.';
      route = 'STREAK_DANGER';
    } else if (type === 'STREAK_EMERGENCY') {
      title =
        streak > 0
          ? `Últimos 90 min para salvar tu racha de ${streak} ${streakWord}`
          : 'Última oportunidad del día';
      body = 'Falta menos de hora y media para medianoche. Entra ahora y completa una sesión corta.';
      route = 'STREAK_EMERGENCY';
    } else if (type === 'SRS_DUE') {
      title =
        dueCount > 0
          ? dueCount === 1
            ? 'Tienes 1 tarjeta pendiente de repaso'
            : `Tienes ${dueCount} tarjetas pendientes de repaso`
          : 'Hora de tu repaso SM-2';
      body = 'Dedica 2 minutos a reforzar tu vocabulario antes de olvidarlo.';
      route = 'REVIEW_MODAL';
    } else if (type === 'LEARNING_PILL') {
      title = 'Píldora del Día disponible';
      body = 'Descubre tu nueva expresión de hoy, escucha su pronunciación nativa y guárdala en tu mazo.';
      route = 'PILL_MODAL';
    }

    const payload: LocalNotificationPayload = {
      id: `test-${Date.now()}`,
      title,
      body,
      type,
      route,
      scheduledAt: new Date().toISOString(),
      isDelivered: true,
    };

    if (Platform.OS === 'web') {
      this.notifyListeners(payload);
      return { payload, granted: true, canAskAgain: true };
    }

    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: payload.title,
          body: payload.body,
          data: { route: payload.route },
          sound: 'default',
        },
        trigger: Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null,
      });
    } catch (e) {
      console.warn('Error disparando notificación nativa de prueba:', e);
    }

    return { payload, granted: true, canAskAgain: true };
  }

  public addListener(callback: (notification: LocalNotificationPayload) => void) {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter(l => l !== callback);
    };
  }

  public addNavigationListener(callback: (route: string, data?: any) => void) {
    this.navigationListeners.push(callback);
    if (this.pendingNavigationRoute) {
      const pending = this.pendingNavigationRoute;
      this.pendingNavigationRoute = null;
      setTimeout(() => {
        callback(pending.route, pending.data);
      }, 0);
    }
    return () => {
      this.navigationListeners = this.navigationListeners.filter(l => l !== callback);
    };
  }

  public setPendingModalRoute(route: string, data?: any): void {
    this.pendingModalRoute = { route, data };
  }

  public consumePendingModalRoute(): { route: string; data?: any } | null {
    const pending = this.pendingModalRoute;
    this.pendingModalRoute = null;
    return pending;
  }

  private notifyListeners(notification: LocalNotificationPayload) {
    this.listeners.forEach(cb => cb(notification));
  }

  public dispatchNavigation(route: string, data?: any): void {
    if (route === 'PILL_MODAL' || route === 'REVIEW_MODAL') {
      this.setPendingModalRoute(route, data);
    }
    if (this.navigationListeners.length === 0) {
      this.pendingNavigationRoute = { route, data };
      return;
    }
    this.navigationListeners.forEach(cb => cb(route, data));
  }

  public notifyNavigationListeners(route: string, data?: any) {
    this.dispatchNavigation(route, data);
  }

  public async getScheduledCount(): Promise<number> {
    if (Platform.OS === 'web') return 0;
    try {
      const all = await Notifications.getAllScheduledNotificationsAsync();
      return all.length;
    } catch {
      return 0;
    }
  }

  public async cancelAll(): Promise<void> {
    this.scheduledLivesFullId = null;
    this.pendingModalRoute = null;
    this.pendingNavigationRoute = null;
    try {
      await AsyncStorage.removeItem(NOTIFICATIONS_STORAGE_KEY);
      if (Platform.OS !== 'web') {
        await Notifications.cancelAllScheduledNotificationsAsync();
        await Notifications.dismissAllNotificationsAsync().catch(() => {});
      }
    } catch (e) {
      console.error('Error cancelando notificaciones:', e);
    }
  }
}

export const notificationService = NotificationService.getInstance();
