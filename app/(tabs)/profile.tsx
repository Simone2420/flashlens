import React, { useState, useEffect, useCallback } from 'react';
import { CareerProfilingModal } from '../../src/components/onboarding/CareerProfilingModal';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  Modal,
  TextInput,
  RefreshControl,
  AppState,
  Linking,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  User,
  Heart,
  Flame,
  Zap,
  Sparkles,
  RotateCcw,
  CheckCircle2,
  MessageSquare,
  LogOut,
  Compass,
  ShieldCheck,
  Cloud,
  CloudOff,
  Pencil,
  Calendar,
  Plus,
  Sun,
  Briefcase,
  Moon,
  Monitor,
  Brain,
  AlertTriangle,
  Archive,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SPACING, SHADOWS } from '../../src/constants/theme';
import { Header } from '../../src/components/common/Header';
import { useUserStore } from '../../src/store/useUserStore';
import { useRoadmapStore } from '../../src/store/useRoadmapStore';
import { isCardArchived, useFlashcardStore } from '../../src/store/useFlashcardStore';
import {
  notificationService,
  type NotificationPermissionStatus,
} from '../../src/services/notificationService';
import { LearningPace } from '../../src/types';
import { authService } from '../../src/services/api';
import {
  CompactStreakWidget,
  ExpandedMasteryWidget,
  QuickLauncherWidgetPreview,
} from '../../src/components/widgets/HomeScreenWidgets';
import { WidgetHowToModal } from '../../src/components/widgets/WidgetHowToModal';
import {
  widgetService,
  type WidgetThemeMode,
  type WidgetFrontModeSetting,
  type WidgetMinimalModeSetting,
} from '../../src/services/widgetService';
import { resolveWidgetDisplayModes } from '../../src/widgets/widgetHelpers';
import { MicroFeedbackModal } from '../../src/components/feedback/MicroFeedbackModal';
import { ArchivedCardsModal } from '../../src/components/srs/ArchivedCardsModal';

export default function ProfileScreen() {
  const router = useRouter();
  const {
    profile,
    lives,
    setLearningPace,
    toggleNotifications,
    refillLivesDemo,
    resetDemoUser,
    logout,
    setRoleForDemo,
    updateUserProfile,
  } = useUserStore();
  const { recalculatePaceTransition, resetRoadmapProgress } = useRoadmapStore();
  const { cards, resetToMockDeck, fetchCardsFromApi } = useFlashcardStore();
  const archivedCount = (cards || []).filter((c) => isCardArchived(c)).length;

  const [isFeedbackModalVisible, setIsFeedbackModalVisible] = useState(false);
  const [showWidgetHowTo, setShowWidgetHowTo] = useState(false);
  const [isEditProfileVisible, setIsEditProfileVisible] = useState(false);
  const [showCareerModal, setShowCareerModal] = useState(false);
  const [showArchivedModal, setShowArchivedModal] = useState(false);
  const [editFullName, setEditFullName] = useState(profile.fullName || profile.username || '');
  const [editAge, setEditAge] = useState(profile.age ? String(profile.age) : '24');
  const [savingProfile, setSavingProfile] = useState(false);
  const [isCloudConnected, setIsCloudConnected] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [widgetThemeMode, setWidgetThemeModeState] = useState<WidgetThemeMode>('AUTO');
  const [widgetFrontMode, setWidgetFrontModeState] =
    useState<WidgetFrontModeSetting>('FOLLOW_APP');
  const [widgetMinimalMode, setWidgetMinimalModeState] =
    useState<WidgetMinimalModeSetting>('FOLLOW_APP');
  const [osPermission, setOsPermission] = useState<NotificationPermissionStatus>({
    granted: true,
    status: 'granted',
    canAskAgain: true,
  });

  const refreshNotificationPermission = useCallback(async () => {
    const status = await notificationService.getPermissionStatus();
    setOsPermission(status);
    if (status.granted && useUserStore.getState().profile.notificationsEnabled) {
      notificationService.syncDailyNotificationSchedule().catch(() => {});
    }
  }, []);

  useEffect(() => {
    widgetService.getWidgetThemeMode().then(setWidgetThemeModeState).catch(() => {});
    widgetService.getWidgetFrontMode().then(setWidgetFrontModeState).catch(() => {});
    widgetService.getWidgetMinimalMode().then(setWidgetMinimalModeState).catch(() => {});
    refreshNotificationPermission().catch(() => {});
    const sub = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') {
        refreshNotificationPermission().catch(() => {});
      }
    });
    return () => sub.remove();
  }, [refreshNotificationPermission]);

  const handleWidgetThemeChange = useCallback(async (nextMode: WidgetThemeMode) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setWidgetThemeModeState(nextMode);
    await widgetService.setWidgetThemeMode(nextMode);
  }, []);

  const handleWidgetFrontModeChange = useCallback(
    async (nextMode: WidgetFrontModeSetting) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setWidgetFrontModeState(nextMode);
      await widgetService.setWidgetFrontMode(nextMode);
    },
    []
  );

  const handleWidgetMinimalModeChange = useCallback(
    async (nextMode: WidgetMinimalModeSetting) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setWidgetMinimalModeState(nextMode);
      await widgetService.setWidgetMinimalMode(nextMode);
    },
    []
  );

  const resolvedWidgetDisplay = resolveWidgetDisplayModes(
    widgetFrontMode,
    widgetMinimalMode,
    profile.mazoFrontMode,
    profile.mazoMinimalMode
  );

  const handleCycleWidgetTheme = useCallback(() => {
    const next: WidgetThemeMode =
      widgetThemeMode === 'AUTO'
        ? 'LIGHT'
        : widgetThemeMode === 'LIGHT'
        ? 'DARK'
        : 'AUTO';
    handleWidgetThemeChange(next);
  }, [widgetThemeMode, handleWidgetThemeChange]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.allSettled([
        useUserStore.getState().syncWithBackend(),
        useFlashcardStore.getState().fetchCardsFromApi(),
        useRoadmapStore.getState().fetchTreeFromApi(),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, []);

  // Control de interfaz: oculto para el usuario normal en producción
  const SHOW_RBAC_SECTION = false;

  useEffect(() => {
    authService
      .getStoredToken()
      .then(token => {
        setIsCloudConnected(Boolean(token));
      })
      .catch(() => {
        setIsCloudConnected(false);
      });
  }, []);

  const handlePaceChange = (newPace: LearningPace) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setLearningPace(newPace);
    recalculatePaceTransition(newPace);
  };

  const showOpenSettingsAlert = useCallback(() => {
    Alert.alert(
      'Permiso de notificaciones desactivado',
      'Activa las notificaciones de FlashLens en los ajustes de Android para recibir recordatorios de racha, vidas y repaso.',
      [
        { text: 'Ahora no', style: 'cancel' },
        { text: 'Abrir Ajustes', onPress: () => Linking.openSettings().catch(() => {}) },
      ]
    );
  }, []);

  const handleToggleNotifications = async (nextVal: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const res = await toggleNotifications(nextVal);
    await refreshNotificationPermission();
    if (nextVal && !res.granted) {
      showOpenSettingsAlert();
    }
  };

  const handleRequestOrOpenNotificationSettings = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (osPermission.canAskAgain) {
      const res = await notificationService.requestPermissionDetailed();
      setOsPermission(res);
      if (res.granted) {
        await notificationService.syncDailyNotificationSchedule();
        return;
      }
    }
    showOpenSettingsAlert();
  };

  const handleTestNotification = async (
    type: 'LIVES_FULL' | 'STREAK_DANGER' | 'SRS_DUE' | 'LEARNING_PILL'
  ) => {
    const res = await notificationService.triggerTestNotification(type);
    await refreshNotificationPermission();
    if (!res.granted) {
      showOpenSettingsAlert();
    }
  };

  const handleLogout = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(
      'Cerrar Sesión',
      '¿Estás seguro de que deseas salir de tu cuenta? Podrás volver a iniciar sesión o ingresar como demo en cualquier momento.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Cerrar Sesión',
          style: 'destructive',
          onPress: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            logout();
            router.replace('/(auth)/login' as any);
          },
        },
      ]
    );
  };

  const insets = useSafeAreaInsets();

  return (
    <View style={styles.container}>
      <Header
        title="PERFIL & CONFIGURACIÓN"
        rightAction={
          <TouchableOpacity
            onPress={handleLogout}
            style={styles.headerLogoutBtn}
            accessibilityLabel="Cerrar sesión"
            accessibilityRole="button"
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <LogOut size={16} color="#BA1A1A" />
          </TouchableOpacity>
        }
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: Math.max(insets.bottom + 40, 60) }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor="#E8B400"
            colors={['#E8B400', '#1C1B1B']}
          />
        }
      >
        {/* Tarjeta Principal del Perfil */}
        <View style={styles.profileHeaderCard}>
          {/* Badge de Sincronización en la Nube */}
          <View style={[styles.syncStatusPill, isCloudConnected ? styles.syncOnline : styles.syncOffline]}>
            {isCloudConnected ? <Cloud size={13} color="#15803D" /> : <CloudOff size={13} color="#B45309" />}
            <Text style={[styles.syncStatusText, isCloudConnected ? styles.syncOnlineText : styles.syncOfflineText]}>
              {isCloudConnected ? 'Progreso guardado en la nube ☁️' : 'Modo Local Offline 📱'}
            </Text>
          </View>

          <View style={styles.avatarCircle}>
            <User size={36} color="#765A00" />
          </View>
          <Text style={styles.usernameText}>{profile.fullName || profile.username}</Text>
          <Text style={styles.emailText}>{profile.email}</Text>
          {profile.age ? (
            <Text style={styles.ageText}>🎂 {profile.age} Años</Text>
          ) : null}

          {/* Botón para Editar Perfil */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setEditFullName(profile.fullName || profile.username || '');
              setEditAge(profile.age ? String(profile.age) : '24');
              setIsEditProfileVisible(true);
            }}
            style={styles.editProfileBtn}
          >
            <Pencil size={13} color="#765A00" />
            <Text style={styles.editProfileBtnText}>Editar Información</Text>
          </TouchableOpacity>

          {/* Estadísticas Clave */}
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Flame size={18} color="#E8B400" fill="#E8B400" />
              <Text style={styles.statVal}>{profile.currentStreak} Días</Text>
              <Text style={styles.statLbl}>Racha</Text>
            </View>
            <View style={styles.statItem}>
              <Heart size={18} color="#EF4444" fill="#EF4444" />
              <Text style={styles.statVal}>{lives.currentLives}/5</Text>
              <Text style={styles.statLbl}>Vidas</Text>
            </View>
            <View style={styles.statItem}>
              <Zap size={18} color="#E8B400" />
              <Text style={styles.statVal}>{profile.xp} XP</Text>
              <Text style={styles.statLbl}>Nivel {profile.diagnosedLevel}</Text>
            </View>
          </View>
        </View>

        {/* 🛡️ SISTEMA DE AUTORIZACIÓN Y ROLES RBAC (V1.0) - Oculto para usuario final */}
        {SHOW_RBAC_SECTION && (
          <>
            <Text style={styles.sectionHeading}>SISTEMA DE AUTORIZACIÓN RBAC (V1.0)</Text>
            <View style={styles.rbacCard}>
              <View style={styles.rbacHeaderRow}>
                <View style={styles.rbacIconBox}>
                  <ShieldCheck size={20} color="#765A00" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rbacTitle}>Rol Activo del Usuario:</Text>
                  <Text style={styles.rbacActiveRoleText}>
                    {profile.roles?.includes('ROLE_ADMIN')
                      ? 'ROLE_ADMIN (Administrador CMS)'
                      : profile.roles?.includes('ROLE_PREMIUM_STUDENT')
                      ? 'ROLE_PREMIUM_STUDENT (Premium / Beta)'
                      : 'ROLE_STUDENT (Estudiante Regular)'}
                  </Text>
                </View>
              </View>

              <Text style={styles.rbacDescription}>
                Perfil estándar con permisos esenciales asignados para estudio de vocabulario y dictado fonético:
              </Text>

              <View style={styles.roleButtonsContainer}>
                <View
                  style={[
                    styles.roleSelectBtn,
                    styles.roleSelectBtnActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.roleSelectBtnText,
                      styles.roleSelectBtnTextActive,
                    ]}
                  >
                    🎓 Estudiante Regular
                  </Text>
                </View>
              </View>

              <View style={styles.rbacPermissionsSummary}>
                <Text style={styles.rbacPermissionsCount}>
                  {profile.permissions?.length || 0} permisos activos asignados dinámicamente
                </Text>
                <Text style={styles.rbacSpeedsAllowed}>
                  Velocidades de audio habilitadas:{' '}
                  {profile.permissions?.includes('AUDIO_LAB:SPEED_EXTENDED')
                    ? '0.25x, 0.5x, 0.75x, 1.0x, 1.25x, 1.50x, 2.0x (Completo)'
                    : '0.5x, 0.75x, 1.0x, 1.25x (Estándar)'}
                </Text>
              </View>
            </View>
          </>
        )}

        {/* EVALUACIÓN DE NIVEL CEFR / DIAGNÓSTICO */}
        <Text style={styles.sectionHeading}>EVALUACIÓN DE NIVEL CEFR</Text>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            router.push('/diagnostic' as any);
          }}
          style={styles.diagnosticProfileCard}
        >
          <View style={styles.diagProfileLeft}>
            <View style={styles.diagProfileIcon}>
              <Sparkles size={20} color="#765A00" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.diagProfileTitle}>
                Prueba Diagnóstica Oficial (25 Preguntas)
              </Text>
              <Text style={styles.diagProfileSub}>
                {profile.hasCompletedDiagnostic
                  ? `Nivel calibrado: ${profile.diagnosedLevel}. Toca para volver a evaluarte.`
                  : 'Calibra tu nivel real para desbloquear lecciones recomendadas.'}
              </Text>
            </View>
          </View>
          <View style={styles.diagProfilePill}>
            <Text style={styles.diagProfilePillText}>
              {profile.hasCompletedDiagnostic ? 'Recalibrar' : 'Empezar'} ➔
            </Text>
          </View>
        </TouchableOpacity>

        {/* 1. SELECTOR DE RITMO DE APRENDIZAJE */}
        <Text style={styles.sectionHeading}>RITMO DE APRENDIZAJE (ADAPTATIVO)</Text>
        <View style={styles.paceSelectorCard}>
          <TouchableOpacity
            onPress={() => handlePaceChange('SLOW')}
            style={[styles.paceOption, profile.learningPace === 'SLOW' && styles.paceOptionActive]}
          >
            <Text style={styles.paceEmoji}>🐢</Text>
            <View style={styles.paceTextCol}>
              <Text style={styles.paceTitle}>Suave</Text>
              <Text style={styles.paceSub}>Más guía • 5 prácticas por tema</Text>
            </View>
            {profile.learningPace === 'SLOW' && <CheckCircle2 size={18} color="#765A00" />}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handlePaceChange('MEDIUM')}
            style={[styles.paceOption, profile.learningPace === 'MEDIUM' && styles.paceOptionActive]}
          >
            <Text style={styles.paceEmoji}>⚖️</Text>
            <View style={styles.paceTextCol}>
              <Text style={styles.paceTitle}>Equilibrado</Text>
              <Text style={styles.paceSub}>Balance ideal • 4 prácticas por tema</Text>
            </View>
            {profile.learningPace === 'MEDIUM' && <CheckCircle2 size={18} color="#765A00" />}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handlePaceChange('FAST')}
            style={[styles.paceOption, profile.learningPace === 'FAST' && styles.paceOptionActive]}
          >
            <Text style={styles.paceEmoji}>⚡</Text>
            <View style={styles.paceTextCol}>
              <Text style={styles.paceTitle}>Intensivo</Text>
              <Text style={styles.paceSub}>Reto directo • 3 prácticas por tema</Text>
            </View>
            {profile.learningPace === 'FAST' && <CheckCircle2 size={18} color="#765A00" />}
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setShowCareerModal(true)}
            style={{
              marginTop: 12,
              padding: 14,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: '#86EFAC',
              backgroundColor: '#F0FDF4',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 11,
                backgroundColor: '#DCFCE7',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Briefcase size={18} color="#166534" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: '800', color: '#166534' }}>
                Contexto de Carrera & Ritmo
              </Text>
              <Text style={{ fontSize: 11, color: '#15803D', marginTop: 2 }}>
                Área: {profile.careerTrack || 'GENERAL'} • Etapa: {profile.stage || 'Sin definir'}
              </Text>
            </View>
            <View
              style={{
                paddingHorizontal: 11,
                paddingVertical: 6,
                backgroundColor: '#E8B400',
                borderRadius: 10,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '800', color: '#1C1B1B' }}>Editar</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setShowArchivedModal(true)}
            style={{
              marginTop: 10,
              padding: 14,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: '#D4D4D4',
              backgroundColor: '#F7F3F2',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 11,
                backgroundColor: '#FFFFFF',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Archive size={18} color="#5E5E5E" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: '800', color: '#1C1B1B' }}>
                Tarjetas Archivadas ({archivedCount})
              </Text>
              <Text style={{ fontSize: 11, color: '#5E5E5E', marginTop: 2 }}>
                Restaura tarjetas pausadas de otras carreras, una por una o en bloque.
              </Text>
            </View>
            <View
              style={{
                paddingHorizontal: 10,
                paddingVertical: 6,
                backgroundColor: '#FFFFFF',
                borderWidth: 1,
                borderColor: '#C4C7C7',
                borderRadius: 10,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '800', color: '#1C1B1B' }}>Gestionar</Text>
            </View>
          </TouchableOpacity>

          <CareerProfilingModal
            visible={showCareerModal}
            initialStage={profile.stage}
            initialCareerTrack={profile.careerTrack}
            initialGoal={profile.goal}
            initialPace={profile.learningPace}
            onClose={() => setShowCareerModal(false)}
            onSave={async (payload) => {
              await useUserStore.getState().updatePreferences(payload);
              await Promise.allSettled([
                useRoadmapStore.getState().fetchTreeFromApi(),
                useFlashcardStore.getState().fetchCardsFromApi(),
              ]);
            }}
          />

          <ArchivedCardsModal
            visible={showArchivedModal}
            onClose={() => setShowArchivedModal(false)}
            onChanged={() => {
              fetchCardsFromApi().catch(() => {});
            }}
          />
        </View>

        {/* 2. SIMULADOR DE WIDGETS DE PANTALLA DE INICIO */}
        <Text style={styles.sectionHeading}>WIDGETS DE PANTALLA DE INICIO (ANDROID)</Text>
        <Text style={styles.sectionSubtitle}>
          Prueba los widgets interactivos y fíjalos en 1 toque a tu pantalla de inicio:
        </Text>

        <View style={styles.widgetsPreviewContainer}>
          <View style={styles.widgetThemeSelectorRow}>
            <Text style={styles.widgetThemeSelectorLabel}>Tema del widget:</Text>
            <View style={styles.widgetThemePills}>
              {(
                [
                  { mode: 'AUTO', label: 'Auto', Icon: Monitor },
                  { mode: 'LIGHT', label: 'Claro', Icon: Sun },
                  { mode: 'DARK', label: 'Oscuro', Icon: Moon },
                ] as const
              ).map(({ mode, label, Icon }) => {
                const active = widgetThemeMode === mode;
                return (
                  <TouchableOpacity
                    key={mode}
                    activeOpacity={0.8}
                    onPress={() => handleWidgetThemeChange(mode)}
                    style={[
                      styles.widgetThemePill,
                      active && styles.widgetThemePillActive,
                    ]}
                  >
                    <Icon
                      size={12}
                      color={active ? '#1C1B1B' : '#64748B'}
                    />
                    <Text
                      style={[
                        styles.widgetThemePillText,
                        active && styles.widgetThemePillTextActive,
                      ]}
                    >
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={[styles.widgetThemeSelectorRow, { marginTop: 8 }]}>
            <Text style={styles.widgetThemeSelectorLabel}>Cara del widget:</Text>
            <View style={[styles.widgetThemePills, { flexWrap: 'wrap', justifyContent: 'flex-end' }]}>
              {(
                [
                  { mode: 'FOLLOW_APP', label: 'Mazo' },
                  { mode: 'ENGLISH_IMAGE', label: 'EN' },
                  { mode: 'SPANISH_IMAGE', label: 'ES' },
                  { mode: 'IMAGE_ONLY', label: 'Foto' },
                ] as const
              ).map(({ mode, label }) => {
                const active = widgetFrontMode === mode;
                return (
                  <TouchableOpacity
                    key={mode}
                    activeOpacity={0.8}
                    onPress={() => handleWidgetFrontModeChange(mode)}
                    style={[
                      styles.widgetThemePill,
                      active && styles.widgetThemePillActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.widgetThemePillText,
                        active && styles.widgetThemePillTextActive,
                      ]}
                    >
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={[styles.widgetThemeSelectorRow, { marginTop: 8 }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.widgetThemeSelectorLabel}>Minimalista:</Text>
              {resolvedWidgetDisplay.frontMode === 'IMAGE_ONLY' ? (
                <Text style={{ fontSize: 10, color: '#94A3B8', fontWeight: '600' }}>
                  No aplica en Solo Foto
                </Text>
              ) : null}
            </View>
            <View style={styles.widgetThemePills}>
              {(
                [
                  { mode: 'FOLLOW_APP', label: 'Mazo' },
                  { mode: 'ON', label: 'Sí' },
                  { mode: 'OFF', label: 'No' },
                ] as const
              ).map(({ mode, label }) => {
                const disabled = resolvedWidgetDisplay.frontMode === 'IMAGE_ONLY';
                const active = !disabled && widgetMinimalMode === mode;
                return (
                  <TouchableOpacity
                    key={mode}
                    disabled={disabled}
                    activeOpacity={0.8}
                    onPress={() => handleWidgetMinimalModeChange(mode)}
                    style={[
                      styles.widgetThemePill,
                      active && styles.widgetThemePillActive,
                      disabled && { opacity: 0.4 },
                    ]}
                  >
                    <Text
                      style={[
                        styles.widgetThemePillText,
                        active && styles.widgetThemePillTextActive,
                      ]}
                    >
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={styles.widgetSubSection}>
            <Text style={styles.widgetTagLabel}>Widget Accesos Rápidos (4×1 • Sprint 3m, Lens, SM-2):</Text>
            <QuickLauncherWidgetPreview
              themeMode={widgetThemeMode}
              onToggleThemeMode={handleCycleWidgetTheme}
            />
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={async () => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                const pinned = await widgetService.pinWidget('QuickLauncherWidget');
                if (!pinned) {
                  setShowWidgetHowTo(true);
                } else {
                  Alert.alert(
                    '¡Listo para fijar!',
                    'Confirma en el diálogo de Android para añadir "FlashLens • Accesos Rápidos" a tu pantalla.'
                  );
                }
              }}
              style={styles.pinSingleBtnPrimary}
            >
              <Plus size={14} color="#1C1B1B" />
              <Text style={styles.pinSingleBtnPrimaryText}>Fijar en mi pantalla</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.widgetSubSection}>
            <Text style={styles.widgetTagLabel}>Widget Compacto (2×2 • Racha y Meta):</Text>
            <View style={{ alignItems: 'center' }}>
              <CompactStreakWidget
                themeMode={widgetThemeMode}
                onToggleThemeMode={handleCycleWidgetTheme}
              />
            </View>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={async () => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                const pinned = await widgetService.pinWidget('StreakMasterWidget');
                if (!pinned) {
                  setShowWidgetHowTo(true);
                } else {
                  Alert.alert(
                    '¡Listo para fijar!',
                    'Confirma en el diálogo de Android para añadir "FlashLens • Racha y Meta" a tu pantalla.'
                  );
                }
              }}
              style={styles.pinSingleBtn}
            >
              <Plus size={14} color="#765A00" />
              <Text style={styles.pinSingleBtnText}>Fijar en mi pantalla</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.widgetSubSection}>
            <Text style={styles.widgetTagLabel}>Widget Inteligente (4×2 • Micro-Repaso con Flip y Audio):</Text>
            <ExpandedMasteryWidget
              themeMode={widgetThemeMode}
              onToggleThemeMode={handleCycleWidgetTheme}
              frontModeSetting={widgetFrontMode}
              minimalModeSetting={widgetMinimalMode}
              onCycleFrontMode={() => {
                const next: WidgetFrontModeSetting =
                  resolvedWidgetDisplay.frontMode === 'ENGLISH_IMAGE'
                    ? 'SPANISH_IMAGE'
                    : resolvedWidgetDisplay.frontMode === 'SPANISH_IMAGE'
                    ? 'IMAGE_ONLY'
                    : 'ENGLISH_IMAGE';
                handleWidgetFrontModeChange(next);
              }}
              onToggleMinimalMode={() => {
                if (resolvedWidgetDisplay.frontMode === 'IMAGE_ONLY') return;
                handleWidgetMinimalModeChange(
                  resolvedWidgetDisplay.minimalMode ? 'OFF' : 'ON'
                );
              }}
            />
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={async () => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                const pinned = await widgetService.pinWidget('HardVocabularyWidget');
                if (!pinned) {
                  setShowWidgetHowTo(true);
                } else {
                  Alert.alert(
                    '¡Listo para fijar!',
                    'Confirma en el diálogo de Android para añadir "FlashLens • Micro-Repaso" a tu pantalla.'
                  );
                }
              }}
              style={styles.pinSingleBtnPrimary}
            >
              <Plus size={14} color="#1C1B1B" />
              <Text style={styles.pinSingleBtnPrimaryText}>Fijar en mi pantalla</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            activeOpacity={0.88}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              setShowWidgetHowTo(true);
            }}
            style={styles.howToWidgetBtn}
          >
            <Sparkles size={16} color="#765A00" />
            <Text style={styles.howToWidgetBtnText}>VER GUÍA Y OPCIONES DE WIDGETS</Text>
          </TouchableOpacity>
        </View>

        {/* 3. NOTIFICACIONES LOCALES ON-DEVICE */}
        <Text style={styles.sectionHeading}>NOTIFICACIONES PROGRAMADAS</Text>
        <View style={styles.settingsCard}>
          <View style={styles.switchRow}>
            <View style={styles.switchTextCol}>
              <Text style={styles.settingTitle}>Notificaciones Inteligentes</Text>
              <Text style={styles.settingSubtitle}>
                Alertas de vidas al 100%, peligro de racha y píldora diaria
              </Text>
            </View>
            <Switch
              value={profile.notificationsEnabled}
              onValueChange={handleToggleNotifications}
              trackColor={{ false: '#E0E0E0', true: '#E8B400' }}
              thumbColor="#FFFFFF"
            />
          </View>

          {profile.notificationsEnabled && !osPermission.granted && (
            <View style={styles.notifPermWarningBox}>
              <AlertTriangle size={16} color="#B45309" />
              <Text style={styles.notifPermWarningText}>
                Permiso del sistema desactivado en Android.
              </Text>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleRequestOrOpenNotificationSettings}
                style={styles.notifPermWarningBtn}
              >
                <Text style={styles.notifPermWarningBtnText}>
                  {osPermission.canAskAgain ? 'Permitir' : 'Ajustes'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {__DEV__ && profile.notificationsEnabled && (
            <View style={styles.testNotifsGrid}>
              <Text style={styles.testNotifTitle}>Probar Notificación en Vivo:</Text>
              <View style={styles.notifButtonsRow}>
                <TouchableOpacity
                  onPress={() => handleTestNotification('LIVES_FULL')}
                  style={styles.testNotifBtn}
                >
                  <Heart size={13} color="#765A00" />
                  <Text style={styles.testNotifBtnText}>Vidas Llenas</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handleTestNotification('STREAK_DANGER')}
                  style={styles.testNotifBtn}
                >
                  <Flame size={13} color="#765A00" />
                  <Text style={styles.testNotifBtnText}>Peligro Racha</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handleTestNotification('SRS_DUE')}
                  style={styles.testNotifBtn}
                >
                  <Brain size={13} color="#765A00" />
                  <Text style={styles.testNotifBtnText}>Repaso SM-2</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handleTestNotification('LEARNING_PILL')}
                  style={styles.testNotifBtn}
                >
                  <Sparkles size={13} color="#765A00" />
                  <Text style={styles.testNotifBtnText}>Píldora del Día</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        {/* 4. HERRAMIENTAS DE DESARROLLO (solo en __DEV__) */}
        {__DEV__ && (
          <>
            <Text style={styles.sectionHeading}>HERRAMIENTAS DE DESARROLLO</Text>
            <View style={styles.demoActionsCard}>
              <TouchableOpacity onPress={refillLivesDemo} style={styles.demoActionBtn}>
                <Heart size={16} color="#EF4444" fill="#EF4444" />
                <Text style={styles.demoActionBtnText}>Recargar 5 Vidas al Instante</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  Alert.alert('Reiniciar Datos', '¿Deseas restaurar los datos al estado inicial?', [
                    { text: 'Cancelar', style: 'cancel' },
                    {
                      text: 'Reiniciar',
                      style: 'destructive',
                      onPress: () => {
                        resetDemoUser();
                        resetRoadmapProgress();
                        resetToMockDeck();
                        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                      },
                    },
                  ]);
                }}
                style={[styles.demoActionBtn, styles.demoActionBtnDanger]}
              >
                <RotateCcw size={16} color="#BA1A1A" />
                <Text style={styles.demoActionBtnTextDanger}>Restaurar Mazo y Progreso Inicial</Text>
              </TouchableOpacity>
            </View>
          </>
        )}

        {/* 5. GESTIÓN DE SESIÓN & CUENTA */}
        <Text style={styles.sectionHeading}>CUENTA & SOPORTE</Text>
        <View style={styles.demoActionsCard}>
          <TouchableOpacity
            onPress={() => setIsFeedbackModalVisible(true)}
            style={styles.demoActionBtn}
          >
            <MessageSquare size={16} color="#765A00" />
            <Text style={styles.demoActionBtnText}>Enviar Opinión o Sugerencia</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push({
                pathname: '/(auth)/onboarding' as any,
                params: { fromLogin: 'true' },
              });
            }}
            style={styles.demoActionBtn}
            accessibilityLabel="Ver diapositivas de bienvenida y guía"
            accessibilityRole="button"
          >
            <Compass size={16} color="#765A00" />
            <Text style={styles.demoActionBtnText}>Ver Diapositivas de Bienvenida (Guía)</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleLogout}
            style={[styles.demoActionBtn, styles.demoActionBtnDanger]}
            accessibilityLabel="Cerrar sesión actual"
            accessibilityRole="button"
          >
            <LogOut size={16} color="#BA1A1A" />
            <Text style={styles.demoActionBtnTextDanger}>Cerrar Sesión</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <MicroFeedbackModal
        visible={isFeedbackModalVisible}
        onClose={() => setIsFeedbackModalVisible(false)}
      />

      <WidgetHowToModal
        visible={showWidgetHowTo}
        onClose={() => setShowWidgetHowTo(false)}
      />

      {/* Modal para Editar Perfil */}
      <Modal visible={isEditProfileVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.editModalCard}>
            <Text style={styles.editModalTitle}>Editar Perfil</Text>
            <Text style={styles.editModalSubtitle}>
              Actualiza tus datos para sincronizarlos con tu cuenta en la nube
            </Text>

            <View style={styles.modalInputGroup}>
              <Text style={styles.modalInputLabel}>NOMBRE COMPLETO</Text>
              <TextInput
                style={styles.modalInput}
                value={editFullName}
                onChangeText={setEditFullName}
                placeholder="Ej: Carlos Gómez"
                placeholderTextColor="#888888"
              />
            </View>

            <View style={styles.modalInputGroup}>
              <Text style={styles.modalInputLabel}>EDAD</Text>
              <TextInput
                style={styles.modalInput}
                value={editAge}
                onChangeText={setEditAge}
                placeholder="Ej: 24"
                keyboardType="number-pad"
                placeholderTextColor="#888888"
              />
            </View>

            <View style={styles.modalActionsRow}>
              <TouchableOpacity
                onPress={() => setIsEditProfileVisible(false)}
                style={styles.modalCancelBtn}
                disabled={savingProfile}
              >
                <Text style={styles.modalCancelBtnText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={async () => {
                  const trimmed = editFullName.trim();
                  const parsedAge = parseInt(editAge.trim(), 10);
                  if (!trimmed) {
                    Alert.alert('Nombre requerido', 'Por favor ingresa tu nombre completo.');
                    return;
                  }
                  if (isNaN(parsedAge) || parsedAge < 5 || parsedAge > 120) {
                    Alert.alert('Edad inválida', 'Por favor ingresa una edad numérica válida.');
                    return;
                  }
                  setSavingProfile(true);
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  try {
                    await updateUserProfile({
                      fullName: trimmed,
                      age: parsedAge,
                    });
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                    setIsEditProfileVisible(false);
                  } catch (e: any) {
                    Alert.alert('Error', e?.message || 'No se pudo actualizar el perfil.');
                  } finally {
                    setSavingProfile(false);
                  }
                }}
                style={styles.modalSaveBtn}
                disabled={savingProfile}
              >
                <Text style={styles.modalSaveBtnText}>
                  {savingProfile ? 'Guardando...' : 'Guardar Cambios'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FDF8F8',
  },
  scrollContent: {
    padding: SPACING.md,
    paddingBottom: 90,
  },
  profileHeaderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: SPACING.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    marginBottom: SPACING.lg,
    ...SHADOWS.card,
  },
  avatarCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FFF8E1',
    borderWidth: 2,
    borderColor: '#E8B400',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  usernameText: {
    color: '#1C1B1B',
    fontSize: 18,
    fontWeight: '900',
  },
  emailText: {
    color: '#5E5E5E',
    fontSize: 12,
    marginTop: 2,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    marginTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: '#F1EDEC',
    paddingTop: SPACING.md,
  },
  statItem: {
    alignItems: 'center',
  },
  statVal: {
    color: '#1C1B1B',
    fontSize: 14,
    fontWeight: '800',
    marginTop: 4,
  },
  statLbl: {
    color: '#5E5E5E',
    fontSize: 10,
    fontWeight: '600',
  },
  sectionHeading: {
    color: '#1C1B1B',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginTop: SPACING.md,
  },
  sectionSubtitle: {
    color: '#5E5E5E',
    fontSize: 11,
    marginBottom: 10,
  },
  paceSelectorCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    gap: 6,
    ...SHADOWS.card,
  },
  paceOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FDF8F8',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    gap: 12,
  },
  paceOptionActive: {
    backgroundColor: '#FFF8E1',
    borderColor: '#E8B400',
  },
  paceEmoji: {
    fontSize: 22,
  },
  paceTextCol: {
    flex: 1,
  },
  paceTitle: {
    color: '#1C1B1B',
    fontSize: 13,
    fontWeight: '800',
  },
  paceSub: {
    color: '#5E5E5E',
    fontSize: 11,
    marginTop: 2,
  },
  widgetsPreviewContainer: {
    gap: 14,
    marginBottom: SPACING.md,
  },
  widgetSubSection: {
    gap: 6,
  },
  widgetTagLabel: {
    color: '#765A00',
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 8,
  },
  howToWidgetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF8E1',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: '#E8B400',
    marginTop: 10,
    gap: 8,
  },
  howToWidgetBtnText: {
    color: '#765A00',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  pinSingleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'center',
    backgroundColor: '#FFF8E1',
    borderColor: '#E8B400',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginTop: 6,
  },
  pinSingleBtnText: {
    color: '#765A00',
    fontSize: 11.5,
    fontWeight: '800',
  },
  pinSingleBtnPrimary: {
    flexDirection: 'row',
    gap: 6,
    backgroundColor: '#E8B400',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  pinSingleBtnPrimaryText: {
    color: '#1C1B1B',
    fontSize: 12,
    fontWeight: '900',
  },
  widgetThemeSelectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    gap: 8,
  },
  widgetThemeSelectorLabel: {
    color: '#475569',
    fontSize: 11.5,
    fontWeight: '800',
  },
  widgetThemePills: {
    flexDirection: 'row',
    gap: 6,
  },
  widgetThemePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  widgetThemePillActive: {
    backgroundColor: '#E8B400',
    borderColor: '#D97706',
  },
  widgetThemePillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
  },
  widgetThemePillTextActive: {
    color: '#1C1B1B',
  },
  settingsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    ...SHADOWS.card,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  switchTextCol: {
    flex: 1,
    paddingRight: 10,
  },
  settingTitle: {
    color: '#1C1B1B',
    fontSize: 13,
    fontWeight: '800',
  },
  settingSubtitle: {
    color: '#5E5E5E',
    fontSize: 11,
    marginTop: 2,
  },
  testNotifsGrid: {
    marginTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: '#F1EDEC',
    paddingTop: 10,
  },
  testNotifTitle: {
    color: '#1C1B1B',
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 8,
  },
  notifButtonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  testNotifBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFF8E1',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D4A400',
  },
  notifPermWarningBox: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  notifPermWarningText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
    color: '#92400E',
  },
  notifPermWarningBtn: {
    backgroundColor: '#D97706',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  notifPermWarningBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  testNotifBtnText: {
    color: '#765A00',
    fontSize: 11,
    fontWeight: '700',
  },
  demoActionsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    gap: 8,
    ...SHADOWS.card,
  },
  demoActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F7F3F2',
    padding: 12,
    borderRadius: 14,
    gap: 10,
  },
  demoActionBtnDanger: {
    backgroundColor: '#FEE2E2',
  },
  demoActionBtnText: {
    color: '#1C1B1B',
    fontSize: 13,
    fontWeight: '700',
  },
  demoActionBtnTextDanger: {
    color: '#BA1A1A',
    fontSize: 13,
    fontWeight: '700',
  },
  diagnosticProfileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: SPACING.md,
    borderWidth: 1.5,
    borderColor: '#E8B400',
    marginBottom: SPACING.lg,
    ...SHADOWS.card,
  },
  diagProfileLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  diagProfileIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFF8E1',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E8B400',
  },
  diagProfileTitle: {
    color: '#1C1B1B',
    fontSize: 14,
    fontWeight: '800',
  },
  diagProfileSub: {
    color: '#5E5E5E',
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  diagProfilePill: {
    backgroundColor: '#E8B400',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    marginLeft: 8,
  },
  diagProfilePillText: {
    color: '#1C1B1B',
    fontSize: 11,
    fontWeight: '800',
  },
  rbacCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    ...SHADOWS.card,
  },
  rbacHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  rbacIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#FFF9E6',
    borderWidth: 1,
    borderColor: '#E8B400',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rbacTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#747878',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  rbacActiveRoleText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1C1B1B',
    marginTop: 1,
  },
  rbacDescription: {
    fontSize: 11,
    color: '#5E5E5E',
    lineHeight: 16,
    marginBottom: 10,
  },
  roleButtonsContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  roleSelectBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 8,
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleSelectBtnActive: {
    backgroundColor: '#FFF9E6',
    borderColor: '#E8B400',
  },
  roleSelectBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#5E5E5E',
  },
  roleSelectBtnTextActive: {
    color: '#765A00',
    fontWeight: '800',
  },
  rbacPermissionsSummary: {
    backgroundColor: '#F9F9F9',
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: '#EEEEEE',
  },
  rbacPermissionsCount: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2E7D32',
  },
  rbacSpeedsAllowed: {
    fontSize: 10,
    color: '#666666',
    marginTop: 2,
  },
  headerLogoutBtn: {
    padding: 6,
    marginLeft: 6,
    borderRadius: 8,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 16,
    marginBottom: 12,
  },
  syncOnline: {
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  syncOffline: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  syncStatusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  syncOnlineText: {
    color: '#15803D',
  },
  syncOfflineText: {
    color: '#B45309',
  },
  ageText: {
    fontSize: 12,
    color: '#765A00',
    marginTop: 4,
    fontWeight: '700',
  },
  editProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFDF0',
    borderWidth: 1,
    borderColor: '#E8B400',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginTop: 10,
  },
  editProfileBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#765A00',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.md,
  },
  editModalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    padding: SPACING.lg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1C1B1B',
    ...SHADOWS.card,
  },
  editModalTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#1C1B1B',
    marginBottom: 4,
  },
  editModalSubtitle: {
    fontSize: 12,
    color: '#5E5E5E',
    marginBottom: SPACING.md,
  },
  modalInputGroup: {
    marginBottom: SPACING.sm + 4,
  },
  modalInputLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#5E5E5E',
    letterSpacing: 0.5,
    marginBottom: 5,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    backgroundColor: '#F9F9F9',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14.5,
    color: '#1C1B1B',
  },
  modalActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: SPACING.sm,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  modalCancelBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#5E5E5E',
  },
  modalSaveBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#E8B400',
    borderWidth: 1,
    borderColor: '#1C1B1B',
  },
  modalSaveBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#1C1B1B',
  },
});
