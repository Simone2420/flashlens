"use no memo";
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform, NativeModules } from 'react-native';
import {
  requestPinWidget,
  requestWidgetUpdate,
} from 'react-native-android-widget';
import { buildHardVocabularyWidgetPair, type WidgetDeckMode } from '../widgets/HardVocabularyWidget';
import { buildStreakMasterWidgetPair } from '../widgets/StreakMasterWidget';
import { buildQuickLauncherWidgetPair } from '../widgets/QuickLauncherWidget';
import {
  WIDGET_SHARED_DATA_KEY,
  WIDGET_HARD_INDEX_KEY,
  WIDGET_DECK_MODE_KEY,
  WIDGET_THEME_MODE_KEY,
  WIDGET_FRONT_MODE_KEY,
  WIDGET_MINIMAL_MODE_KEY,
  WIDGET_ACTIVE_USER_KEY,
  WIDGET_FLIPPED_KEY,
  WIDGET_FEEDBACK_KEY,
  WIDGET_PENDING_REVIEWS_KEY,
  DEFAULT_WIDGET_CARD,
  PendingWidgetReview,
  WidgetThemeMode,
  WidgetFrontModeSetting,
  WidgetMinimalModeSetting,
  resolveWidgetDisplayModes,
  getCardEffectiveImageUrl,
  isWidgetCardArchived,
  isWidgetSessionActive,
  getLocalDateStr,
  formatLocalClockTime,
  getNextLocalMidnightMs,
  buildSafeWidgetThumbnail,
  resolveCachedWidgetThumbnail,
  getDeckBuckets,
  resolveEffectiveDeck,
} from '../widgets/widgetHelpers';
import { useFlashcardStore } from '../store/useFlashcardStore';
import { useUserStore } from '../store/useUserStore';
import { flashcardApiService, userApiService, authService } from './api';
import type { Flashcard, LivesState } from '../types';

export {
  buildSafeWidgetThumbnail,
  formatLocalClockTime,
  getNextLocalMidnightMs,
};
export type { WidgetThemeMode, WidgetFrontModeSetting, WidgetMinimalModeSetting };

export interface WidgetSyncData {
  userId?: string | null;
  isAuthenticated: boolean;
  streakDays: number;
  currentLives: number;
  maxLives: number;
  nextRegenMinutes: number;
  nextRegenTimestamp: number;
  nextRegenTimeLabel: string | null;
  wordOfTheDay: {
    targetWord: string;
    nativeTranslation: string;
    category: string;
    exampleSentence: string;
  };
  dailyXp: number;
  dailyGoalXp: number;
  dueCardsCount: number;
  lastStreakDate: string | null;
  hasPracticedToday: boolean;
  lastUpdated: string;
}

class WidgetService {
  private static instance: WidgetService;

  public static getInstance(): WidgetService {
    if (!WidgetService.instance) {
      WidgetService.instance = new WidgetService();
    }
    return WidgetService.instance;
  }

  public async getWidgetThemeMode(): Promise<WidgetThemeMode> {
    try {
      const raw = await AsyncStorage.getItem(WIDGET_THEME_MODE_KEY);
      if (raw === 'AUTO' || raw === 'LIGHT' || raw === 'DARK') {
        return raw;
      }
    } catch {}
    return 'AUTO';
  }

  public async setWidgetThemeMode(mode: WidgetThemeMode): Promise<void> {
    try {
      await AsyncStorage.setItem(WIDGET_THEME_MODE_KEY, mode);
    } catch {}
    await this.refreshWidgetsOnResume();
  }

  public async getWidgetFrontMode(): Promise<WidgetFrontModeSetting> {
    try {
      const raw = await AsyncStorage.getItem(WIDGET_FRONT_MODE_KEY);
      if (
        raw === 'FOLLOW_APP' ||
        raw === 'ENGLISH_IMAGE' ||
        raw === 'SPANISH_IMAGE' ||
        raw === 'IMAGE_ONLY'
      ) {
        return raw;
      }
    } catch {}
    return 'FOLLOW_APP';
  }

  public async setWidgetFrontMode(mode: WidgetFrontModeSetting): Promise<void> {
    try {
      await AsyncStorage.setItem(WIDGET_FRONT_MODE_KEY, mode);
      await AsyncStorage.setItem(WIDGET_FLIPPED_KEY, '0');
    } catch {}
    await this.refreshWidgetsOnResume();
  }

  public async getWidgetMinimalMode(): Promise<WidgetMinimalModeSetting> {
    try {
      const raw = await AsyncStorage.getItem(WIDGET_MINIMAL_MODE_KEY);
      if (raw === 'FOLLOW_APP' || raw === 'ON' || raw === 'OFF') {
        return raw;
      }
    } catch {}
    return 'FOLLOW_APP';
  }

  public async setWidgetMinimalMode(mode: WidgetMinimalModeSetting): Promise<void> {
    try {
      await AsyncStorage.setItem(WIDGET_MINIMAL_MODE_KEY, mode);
    } catch {}
    await this.refreshWidgetsOnResume();
  }

  /**
   * Aísla el estado de widgets y tarjetas en memoria cuando cambia el usuario conectado.
   */
  public async handleUserSwitch(newUserId: string): Promise<void> {
    if (!newUserId) return;
    try {
      const prevUserId = await AsyncStorage.getItem(WIDGET_ACTIVE_USER_KEY);
      if (prevUserId && prevUserId === newUserId) {
        return;
      }

      // Usuario nuevo o cambio de cuenta: limpiar residuos del usuario anterior
      try {
        useFlashcardStore.getState().clearLocalDeck();
      } catch {}

      await AsyncStorage.multiRemove([
        WIDGET_HARD_INDEX_KEY,
        WIDGET_FLIPPED_KEY,
        WIDGET_DECK_MODE_KEY,
        WIDGET_FEEDBACK_KEY,
        WIDGET_PENDING_REVIEWS_KEY,
        WIDGET_SHARED_DATA_KEY,
      ]);

      await AsyncStorage.setItem(WIDGET_ACTIVE_USER_KEY, newUserId);

      if (Platform.OS === 'android') {
        try {
          NativeModules.FlashLensWidgetHelper?.clearThumbnailCache?.();
        } catch {}
      }

      // Cargar las tarjetas reales de la cuenta nueva en segundo plano
      useFlashcardStore
        .getState()
        .fetchCardsFromApi()
        .catch(() => {});
    } catch (e) {
      console.warn('Error en handleUserSwitch:', e);
    }
  }

  /**
   * Renderiza ambos widgets en su estado dedicado "Sin sesión".
   */
  private async renderLoggedOutWidgets(themeMode: WidgetThemeMode): Promise<void> {
    if (Platform.OS !== 'android') return;

    try {
      await requestWidgetUpdate({
        widgetName: 'HardVocabularyWidget',
        renderWidget: (widgetInfo) =>
          buildHardVocabularyWidgetPair(
            {
              card: DEFAULT_WIDGET_CARD,
              isAuthenticated: false,
              hasCards: false,
              widgetWidth: widgetInfo.width,
              widgetHeight: widgetInfo.height,
            },
            themeMode
          ),
      });
    } catch {}

    try {
      await requestWidgetUpdate({
        widgetName: 'StreakMasterWidget',
        renderWidget: (widgetInfo) =>
          buildStreakMasterWidgetPair(
            {
              currentStreak: 0,
              hasPracticedToday: false,
              livesCount: 5,
              maxLives: 5,
              nextRegenTimeLabel: null,
              dailyXp: 0,
              dailyGoalXp: 50,
              dueCardsCount: 0,
              isAuthenticated: false,
              widgetWidth: widgetInfo.width,
              widgetHeight: widgetInfo.height,
            },
            themeMode
          ),
      });
    } catch {}

    try {
      await requestWidgetUpdate({
        widgetName: 'QuickLauncherWidget',
        renderWidget: (widgetInfo) =>
          buildQuickLauncherWidgetPair(
            {
              dueCardsCount: 0,
              isAuthenticated: false,
              widgetWidth: widgetInfo.width,
              widgetHeight: widgetInfo.height,
            },
            themeMode
          ),
      });
    } catch {}
  }

  /**
   * Sincroniza el estado de la app con AsyncStorage, caché de miniaturas, WorkManager y Widgets.
   */
  public async syncWidgetData(
    streakDays: number,
    lives: LivesState,
    cardOfTheDay?: Flashcard | null,
    dailyXp: number = 0,
    dailyGoalXp: number = 50
  ): Promise<WidgetSyncData> {
    const now = new Date();
    const userState = useUserStore.getState();
    const authenticated = isWidgetSessionActive(userState);
    const themeMode = await this.getWidgetThemeMode();

    if (!authenticated) {
      const loggedOutPayload: WidgetSyncData = {
        userId: null,
        isAuthenticated: false,
        streakDays: 0,
        currentLives: 5,
        maxLives: 5,
        nextRegenMinutes: 0,
        nextRegenTimestamp: 0,
        nextRegenTimeLabel: null,
        wordOfTheDay: {
          targetWord: DEFAULT_WIDGET_CARD.targetWord,
          nativeTranslation: DEFAULT_WIDGET_CARD.nativeTranslation,
          category: DEFAULT_WIDGET_CARD.conceptCategory,
          exampleSentence: DEFAULT_WIDGET_CARD.contextSentence,
        },
        dailyXp: 0,
        dailyGoalXp: 50,
        dueCardsCount: 0,
        lastStreakDate: null,
        hasPracticedToday: false,
        lastUpdated: now.toISOString(),
      };
      try {
        await AsyncStorage.setItem(
          WIDGET_SHARED_DATA_KEY,
          JSON.stringify(loggedOutPayload)
        );
      } catch {}
      await this.renderLoggedOutWidgets(themeMode);
      return loggedOutPayload;
    }

    const activeUserId = userState.profile.id;
    let nextRegenTimestamp = 0;

    if (lives.currentLives < lives.maxLives) {
      if (lives.nextRegenerationAt) {
        nextRegenTimestamp = new Date(lives.nextRegenerationAt).getTime();
      } else {
        nextRegenTimestamp = Date.now() + 15 * 60 * 1000;
      }
    }

    const nextRegenMinutes =
      lives.currentLives < lives.maxLives && nextRegenTimestamp > Date.now()
        ? Math.max(1, Math.ceil((nextRegenTimestamp - Date.now()) / 60000))
        : 0;
    const nextRegenTimeLabel =
      lives.currentLives < lives.maxLives
        ? formatLocalClockTime(nextRegenTimestamp)
        : null;

    const todayLocal = getLocalDateStr(now);
    const lastStreakDate = userState.profile?.lastStreakDate ?? null;
    const hasPracticedToday = lastStreakDate === todayLocal;

    const careerTrack = userState.profile?.careerTrack || undefined;
    const learningPace = userState.profile?.learningPace || undefined;
    const [frontSetting, minimalSetting] = await Promise.all([
      this.getWidgetFrontMode(),
      this.getWidgetMinimalMode(),
    ]);
    const { frontMode, minimalMode } = resolveWidgetDisplayModes(
      frontSetting,
      minimalSetting,
      userState.profile?.mazoFrontMode,
      userState.profile?.mazoMinimalMode
    );

    let storedMode: WidgetDeckMode = 'DUE';
    let currentIndex = 0;
    let isFlipped = false;

    try {
      const [modeRaw, storedIdx, storedFlip] = await Promise.all([
        AsyncStorage.getItem(WIDGET_DECK_MODE_KEY),
        AsyncStorage.getItem(WIDGET_HARD_INDEX_KEY),
        AsyncStorage.getItem(WIDGET_FLIPPED_KEY),
      ]);
      if (
        modeRaw === 'DUE' ||
        modeRaw === 'CAREER' ||
        modeRaw === 'PHRASES' ||
        modeRaw === 'HARD' ||
        modeRaw === 'FAVORITES' ||
        modeRaw === 'ALL'
      ) {
        storedMode = modeRaw;
      }
      if (storedIdx) {
        currentIndex = parseInt(storedIdx, 10) || 0;
      }
      isFlipped = storedFlip === '1';
    } catch {}

    const rawCards = useFlashcardStore.getState()?.cards || [];
    const buckets = getDeckBuckets(rawCards, now, false, careerTrack);
    const hasCards = buckets.allCards.length > 0;
    const { effectiveMode, targetDeck } = resolveEffectiveDeck(storedMode, buckets);
    const dueCardsCount = buckets.dueCards.length;

    const safeIndex =
      targetDeck.length > 0 ? currentIndex % targetDeck.length : 0;
    const validProvidedCard =
      cardOfTheDay && !isWidgetCardArchived(cardOfTheDay, now)
        ? cardOfTheDay
        : null;
    const activeCard: Flashcard =
      validProvidedCard ||
      targetDeck[safeIndex] ||
      targetDeck[0] ||
      DEFAULT_WIDGET_CARD;

    if (Platform.OS === 'android' && hasCards) {
      try {
        const prefetchUrls = buckets.allCards
          .slice(0, 30)
          .map((c) => buildSafeWidgetThumbnail(getCardEffectiveImageUrl(c)))
          .filter((u): u is string => Boolean(u && u.startsWith('http')));
        if (prefetchUrls.length > 0) {
          NativeModules.FlashLensWidgetHelper?.prefetchThumbnails?.(prefetchUrls);
        }
      } catch {}
    }

    const thumbnailUrl = hasCards
      ? await resolveCachedWidgetThumbnail(getCardEffectiveImageUrl(activeCard))
      : null;

    const payload: WidgetSyncData = {
      userId: activeUserId,
      isAuthenticated: true,
      streakDays,
      currentLives: lives.currentLives,
      maxLives: lives.maxLives,
      nextRegenMinutes,
      nextRegenTimestamp,
      nextRegenTimeLabel,
      wordOfTheDay: {
        targetWord: activeCard.targetWord,
        nativeTranslation:
          activeCard.nativeTranslation ||
          activeCard.primaryTranslation ||
          'Pan comido',
        category: activeCard.conceptCategory || 'IDIOM_EXPRESSION',
        exampleSentence: activeCard.contextSentence || '',
      },
      dailyXp,
      dailyGoalXp,
      dueCardsCount,
      lastStreakDate,
      hasPracticedToday,
      lastUpdated: now.toISOString(),
    };

    try {
      await Promise.all([
        AsyncStorage.setItem(WIDGET_ACTIVE_USER_KEY, activeUserId),
        AsyncStorage.setItem(WIDGET_SHARED_DATA_KEY, JSON.stringify(payload)),
      ]);

      if (Platform.OS === 'android') {
        try {
          NativeModules.FlashLensWidgetHelper?.scheduleWidgetRefresh?.(
            nextRegenTimestamp,
            getNextLocalMidnightMs()
          );
        } catch {}

        await Promise.allSettled([
          requestWidgetUpdate({
            widgetName: 'HardVocabularyWidget',
            renderWidget: (widgetInfo) =>
              buildHardVocabularyWidgetPair(
                {
                  card: activeCard,
                  currentStreak: streakDays,
                  hasPracticedToday,
                  currentIndex: safeIndex + 1,
                  totalCards: Math.max(1, targetDeck.length),
                  isHardMode: effectiveMode === 'HARD',
                  deckMode: effectiveMode,
                  frontMode,
                  minimalMode,
                  careerTrack,
                  livesCount: lives.currentLives,
                  maxLives: lives.maxLives,
                  nextRegenTimeLabel,
                  isFlipped,
                  thumbnailUrl,
                  isAuthenticated: true,
                  hasCards,
                  widgetWidth: widgetInfo.width,
                  widgetHeight: widgetInfo.height,
                },
                themeMode
              ),
          }),
          requestWidgetUpdate({
            widgetName: 'StreakMasterWidget',
            renderWidget: (widgetInfo) =>
              buildStreakMasterWidgetPair(
                {
                  currentStreak: streakDays,
                  hasPracticedToday,
                  livesCount: lives.currentLives,
                  maxLives: lives.maxLives,
                  nextRegenTimeLabel,
                  dailyXp,
                  dailyGoalXp,
                  dueCardsCount,
                  learningPace,
                  careerTrack,
                  isAuthenticated: true,
                  widgetWidth: widgetInfo.width,
                  widgetHeight: widgetInfo.height,
                },
                themeMode
              ),
          }),
          requestWidgetUpdate({
            widgetName: 'QuickLauncherWidget',
            renderWidget: (widgetInfo) =>
              buildQuickLauncherWidgetPair(
                {
                  dueCardsCount,
                  learningPace,
                  careerTrack,
                  currentStreak: streakDays,
                  isAuthenticated: true,
                  widgetWidth: widgetInfo.width,
                  widgetHeight: widgetInfo.height,
                },
                themeMode
              ),
          }),
        ]);
      }
    } catch (e) {
      console.error('Error sincronizando datos del widget:', e);
    }

    return payload;
  }

  /**
   * Solicita al launcher Android anclar el widget en 1 toque.
   */
  public async pinWidget(
    widgetName:
      | 'HardVocabularyWidget'
      | 'StreakMasterWidget'
      | 'QuickLauncherWidget'
  ): Promise<boolean> {
    if (Platform.OS !== 'android') return false;
    try {
      const accepted = await requestPinWidget({ widgetName });
      return Boolean(accepted);
    } catch (e) {
      console.warn('Error solicitando pin de widget:', e);
      return false;
    }
  }

  /**
   * Sincroniza calificaciones SM-2 y XP realizadas en segundo plano desde el widget,
   * descartando reseñas que pertenezcan a otra cuenta o sin sesión activa.
   */
  public async flushPendingWidgetReviews(): Promise<void> {
    try {
      const userState = useUserStore.getState();
      if (!isWidgetSessionActive(userState)) {
        return;
      }
      const currentUserId = userState.profile.id;

      const raw = await AsyncStorage.getItem(WIDGET_PENDING_REVIEWS_KEY);
      if (!raw) return;

      let pending: PendingWidgetReview[] = [];
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) pending = parsed;
      } catch {}

      await AsyncStorage.removeItem(WIDGET_PENDING_REVIEWS_KEY);

      const ownReviews = pending.filter(
        (item) => item && item.userId === currentUserId
      );
      if (ownReviews.length === 0) return;

      try {
        await (useFlashcardStore as any).persist?.rehydrate?.();
      } catch {}
      try {
        await (useUserStore as any).persist?.rehydrate?.();
      } catch {}

      const token = await authService.getStoredToken().catch(() => null);
      if (!token) return;

      let hasXpOrActivity = false;
      for (const item of ownReviews) {
        if (item.xpDelta > 0) hasXpOrActivity = true;
        if (
          item.cardId &&
          !item.cardId.startsWith('fc-') &&
          !item.cardId.startsWith('card-') &&
          item.cardId !== 'w-default'
        ) {
          try {
            const serverCard = await flashcardApiService.rateCard(
              item.cardId,
              item.rating
            );
            if (serverCard?.id) {
              useFlashcardStore.setState((state) => ({
                cards: state.cards.map((c) =>
                  c.id === item.cardId
                    ? {
                        ...c,
                        repetitionNumber: serverCard.repetitionNumber,
                        easeFactor: serverCard.easeFactor,
                        intervalDays: serverCard.intervalDays,
                        lastRating: serverCard.lastRating || item.rating,
                        nextReviewAt: serverCard.nextReviewAt || c.nextReviewAt,
                      }
                    : c
                ),
              }));
            }
          } catch {}
        }
      }

      if (hasXpOrActivity) {
        try {
          await userApiService.registerDailyActivity('FLASHCARD_DECK');
        } catch {}
        try {
          await useUserStore.getState().syncWithBackend();
        } catch {}
      }
    } catch (e) {
      console.warn('Error sincronizando repasos pendientes del widget:', e);
    }
  }

  /**
   * Limpia estado de widgets, tarjetas en memoria y caché de fotos al cerrar sesión.
   */
  public async clearWidgetsOnLogout(): Promise<void> {
    const themeMode = await this.getWidgetThemeMode();

    try {
      useFlashcardStore.getState().clearLocalDeck();
    } catch {}

    try {
      await AsyncStorage.multiRemove([
        WIDGET_SHARED_DATA_KEY,
        WIDGET_HARD_INDEX_KEY,
        WIDGET_FLIPPED_KEY,
        WIDGET_DECK_MODE_KEY,
        WIDGET_ACTIVE_USER_KEY,
        WIDGET_PENDING_REVIEWS_KEY,
        WIDGET_FEEDBACK_KEY,
      ]);
    } catch {}

    if (Platform.OS === 'android') {
      try {
        NativeModules.FlashLensWidgetHelper?.clearThumbnailCache?.();
      } catch {}
      try {
        NativeModules.FlashLensWidgetHelper?.cancelScheduledRefreshes?.();
      } catch {}

      await this.renderLoggedOutWidgets(themeMode);
    }
  }

  public async getWidgetData(): Promise<WidgetSyncData | null> {
    try {
      const raw = await AsyncStorage.getItem(WIDGET_SHARED_DATA_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  /**
   * Fuerza la regeneración de vidas y refresca los widgets nativos
   * cuando la aplicación cambia de estado (active o background).
   */
  public async refreshWidgetsOnResume(): Promise<void> {
    try {
      useUserStore.getState().checkLivesRegeneration();
      useUserStore.getState().checkStreakIntegrity();
      const state = useUserStore.getState();
      const todayStr = getLocalDateStr(new Date());
      const dailyXp =
        state.profile.lastDailyXpDate === todayStr
          ? state.profile.dailyXp || 0
          : 0;
      await this.syncWidgetData(
        state.profile.currentStreak,
        state.lives,
        null as any,
        dailyXp
      );
    } catch (e) {
      console.warn('Error en refreshWidgetsOnResume:', e);
    }
  }
}

export const widgetService = WidgetService.getInstance();
