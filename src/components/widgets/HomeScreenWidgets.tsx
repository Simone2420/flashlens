import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  useColorScheme,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import {
  Zap,
  Flame,
  Heart,
  Volume2,
  Eye,
  ArrowRight,
  RotateCcw,
  Check,
  Trophy,
  AlertTriangle,
  BookOpen,
  Sun,
  Moon,
  Monitor,
  RefreshCw,
  Star,
  Camera,
  Briefcase,
  MessageSquare,
  Layers,
  Image as ImageIcon,
} from 'lucide-react-native';
import { SHADOWS } from '../../constants/theme';
import { useUserStore } from '../../store/useUserStore';
import { useFlashcardStore } from '../../store/useFlashcardStore';
import { NoLivesModal } from '../modal/NoLivesModal';
import { WidgetDeckMode } from '../../widgets/HardVocabularyWidget';
import {
  DEFAULT_WIDGET_CARD,
  WidgetThemeMode,
  WidgetFrontModeSetting,
  WidgetMinimalModeSetting,
  TRACK_SHORT_LABEL,
  getBatchLimitForPace,
  getCardEffectiveImageUrl,
  resolveWidgetDisplayModes,
  getLocalDateStr,
  getYesterdayDateStr,
  formatLocalClockTime,
  buildSafeWidgetThumbnail,
  getDeckBuckets,
  cycleDeckMode,
  resolveEffectiveDeck,
} from '../../widgets/widgetHelpers';

function useResolvedWidgetTheme(themeMode: WidgetThemeMode): 'light' | 'dark' {
  const sys = useColorScheme();
  if (themeMode === 'LIGHT') return 'light';
  if (themeMode === 'DARK') return 'dark';
  return sys === 'dark' ? 'dark' : 'light';
}

const PREVIEW_PALETTES = {
  light: {
    bg: '#FFFFFF',
    border: '#E2E8F0',
    brand: '#B45309',
    textPrimary: '#18181B',
    textSecondary: '#3F3F46',
    textMuted: '#64748B',
    translationText: '#92400E',
    posBg: '#FFFBEB',
    posBorder: '#FDE68A',
    posText: '#B45309',
    btnBg: '#F8FAFC',
    btnBorder: '#CBD5E1',
    btnText: '#18181B',
    streakOkBg: '#ECFDF5',
    streakOkBorder: '#A7F3D0',
    streakOkText: '#047857',
    streakWarnBg: '#FEF2F2',
    streakWarnBorder: '#FECACA',
    streakWarnText: '#DC2626',
    livesBg: '#FFF1F2',
    livesBorder: '#FECDD3',
    livesText: '#E11D48',
    progressTrack: '#E2E8F0',
    dueBg: '#EFF6FF',
    dueBorder: '#BFDBFE',
    dueText: '#1D4ED8',
    repeatBg: '#FEF2F2',
    repeatBorder: '#FECACA',
    repeatText: '#B91C1C',
    goodBg: '#ECFDF5',
    goodBorder: '#A7F3D0',
    goodText: '#047857',
    themeBtnBg: '#F1F5F9',
    themeBtnBorder: '#CBD5E1',
    themeIcon: '#475569',
  },
  dark: {
    bg: '#14161A',
    border: '#2B303A',
    brand: '#FBBF24',
    textPrimary: '#F8FAFC',
    textSecondary: '#CBD5E1',
    textMuted: '#94A3B8',
    translationText: '#FCD34D',
    posBg: '#272012',
    posBorder: '#78350F',
    posText: '#FBBF24',
    btnBg: '#1F242D',
    btnBorder: '#334155',
    btnText: '#F8FAFC',
    streakOkBg: '#0F291A',
    streakOkBorder: '#166534',
    streakOkText: '#4ADE80',
    streakWarnBg: '#2D1418',
    streakWarnBorder: '#7F1D1D',
    streakWarnText: '#FCA5A5',
    livesBg: '#2D1418',
    livesBorder: '#7F1D1D',
    livesText: '#FDA4AF',
    progressTrack: '#2B303A',
    dueBg: '#152238',
    dueBorder: '#1E40AF',
    dueText: '#93C5FD',
    repeatBg: '#2D1418',
    repeatBorder: '#7F1D1D',
    repeatText: '#FCA5A5',
    goodBg: '#0F291A',
    goodBorder: '#166534',
    goodText: '#4ADE80',
    themeBtnBg: '#1F242D',
    themeBtnBorder: '#334155',
    themeIcon: '#CBD5E1',
  },
};

// =========================================================================
// 1. WIDGET COMPACTO (2x2) - PARIDAD 1:1 CON StreakMasterWidget DE ANDROID
// =========================================================================
export const CompactStreakWidget: React.FC<{
  onPress?: () => void;
  themeMode?: WidgetThemeMode;
  onToggleThemeMode?: () => void;
}> = ({ onPress, themeMode = 'AUTO', onToggleThemeMode }) => {
  const router = useRouter();
  const { profile, lives } = useUserStore();
  const { cards } = useFlashcardStore();
  const [showNoLivesModal, setShowNoLivesModal] = useState(false);

  const resolvedTheme = useResolvedWidgetTheme(themeMode);
  const palette = PREVIEW_PALETTES[resolvedTheme];

  const now = new Date();
  const todayLocal = getLocalDateStr(now);
  const yesterdayLocal = getYesterdayDateStr(now);

  const hasPracticedToday = profile.lastStreakDate === todayLocal;
  const isStreakBroken =
    profile.lastStreakDate !== todayLocal &&
    profile.lastStreakDate !== yesterdayLocal;
  const displayStreak = isStreakBroken ? 0 : profile.currentStreak;
  const safeLives = Math.max(0, Math.min(lives.maxLives, lives.currentLives));

  const dailyXp =
    profile.lastDailyXpDate === todayLocal ? profile.dailyXp || 0 : 0;
  const dailyGoalXp = 50;
  const progressPct = Math.min(100, Math.round((dailyXp / dailyGoalXp) * 100));

  const nextRegenMs = lives.nextRegenerationAt
    ? new Date(lives.nextRegenerationAt).getTime()
    : 0;
  const nextRegenTimeLabel =
    safeLives < lives.maxLives ? formatLocalClockTime(nextRegenMs) : null;

  const { dueCards } = getDeckBuckets(cards, now, false, profile.careerTrack);
  const dueCardsCount = dueCards.length;
  const batchLimit = getBatchLimitForPace(profile.learningPace);
  const isAntiAvalanche = dueCardsCount > 50;
  const trackBadge = profile.careerTrack
    ? TRACK_SHORT_LABEL[profile.careerTrack] || null
    : null;

  let statusText = 'Empieza hoy';
  let statusBg = resolvedTheme === 'dark' ? '#2B200D' : '#FEF3C7';
  let statusBorder = resolvedTheme === 'dark' ? '#92400E' : '#FCD34D';
  let statusColor = resolvedTheme === 'dark' ? '#FCD34D' : '#B45309';
  let heroMode: 'goal' | 'flame' | 'alert' | 'start' = 'start';

  if (hasPracticedToday && dailyXp >= dailyGoalXp) {
    heroMode = 'goal';
    statusText = 'Meta cumplida';
    statusBg = resolvedTheme === 'dark' ? '#063726' : '#D1FAE5';
    statusBorder = resolvedTheme === 'dark' ? '#059669' : '#6EE7B7';
    statusColor = resolvedTheme === 'dark' ? '#34D399' : '#047857';
  } else if (hasPracticedToday) {
    heroMode = 'flame';
    statusText = 'Racha activa';
    statusBg = palette.streakOkBg;
    statusBorder = palette.streakOkBorder;
    statusColor = palette.streakOkText;
  } else if (displayStreak > 0) {
    heroMode = 'alert';
    statusText = 'Salva tu racha';
    statusBg = palette.streakWarnBg;
    statusBorder = palette.streakWarnBorder;
    statusColor = palette.streakWarnText;
  }

  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (onPress) {
      onPress();
      return;
    }
    if (safeLives === 0) {
      setShowNoLivesModal(true);
    } else if (dueCardsCount > 0) {
      router.push('/srs/review?mode=DUE' as any);
    } else {
      router.push('/srs/review?mode=SPRINT_3M' as any);
    }
  };

  const ThemeIcon =
    themeMode === 'LIGHT' ? Sun : themeMode === 'DARK' ? Moon : Monitor;

  return (
    <>
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={handlePress}
        style={[
          styles.compactCard,
          { backgroundColor: palette.bg, borderColor: palette.border },
        ]}
      >
        {/* Encabezado */}
        <View style={styles.compactHeaderRow}>
          <View style={styles.rowCenterGap4}>
            <Zap size={12} color={palette.brand} fill={palette.brand} />
            {onToggleThemeMode ? (
              <TouchableOpacity
                onPress={(e) => {
                  e.stopPropagation();
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  onToggleThemeMode();
                }}
                style={[
                  styles.themeMiniBtn,
                  {
                    backgroundColor: palette.themeBtnBg,
                    borderColor: palette.themeBtnBorder,
                  },
                ]}
              >
                <ThemeIcon size={10.5} color={palette.themeIcon} />
              </TouchableOpacity>
            ) : null}
          </View>
          <View
            style={[
              styles.compactLivesBadge,
              {
                backgroundColor:
                  safeLives <= 1 ? palette.streakWarnBg : palette.livesBg,
                borderColor:
                  safeLives <= 1 ? palette.streakWarnBorder : palette.livesBorder,
              },
            ]}
          >
            <Heart
              size={9.5}
              color={palette.livesText}
              fill={palette.livesText}
            />
            <Text style={[styles.compactLivesText, { color: palette.livesText }]}>
              {nextRegenTimeLabel
                ? `${safeLives}/${lives.maxLives} · ${nextRegenTimeLabel}`
                : `${safeLives}/${lives.maxLives}`}
            </Text>
          </View>
        </View>

        {/* Centro Hero */}
        <View style={styles.compactHeroCol}>
          {heroMode === 'goal' ? (
            <Trophy size={24} color={statusColor} />
          ) : heroMode === 'flame' ? (
            <Flame size={24} color="#EA580C" fill="#EA580C" />
          ) : heroMode === 'alert' ? (
            <AlertTriangle size={24} color={statusColor} />
          ) : (
            <Zap size={24} color={palette.brand} fill={palette.brand} />
          )}
          <Text style={[styles.compactStreakText, { color: palette.textPrimary }]}>
            {displayStreak} {displayStreak === 1 ? 'DÍA' : 'DÍAS'}
          </Text>
          <Text
            style={[
              styles.compactXpText,
              { color: isAntiAvalanche ? '#DC2626' : palette.textMuted },
            ]}
          >
            {dailyXp} / {dailyGoalXp} XP · Lote {batchLimit}
          </Text>
          {trackBadge ? (
            <View
              style={[
                styles.compactTrackChip,
                {
                  backgroundColor: palette.themeBtnBg,
                  borderColor: palette.themeBtnBorder,
                },
              ]}
            >
              <Text style={[styles.compactTrackChipText, { color: palette.brand }]}>
                {trackBadge}
              </Text>
            </View>
          ) : null}
          <View
            style={[
              styles.compactProgressTrack,
              { backgroundColor: palette.progressTrack },
            ]}
          >
            <View
              style={[
                styles.compactProgressFill,
                {
                  width: `${progressPct}%`,
                  backgroundColor: dailyXp >= dailyGoalXp ? '#10B981' : '#E8B400',
                },
              ]}
            />
          </View>
        </View>

        {/* Pie */}
        <View style={{ alignItems: 'center', width: '100%' }}>
          {dueCardsCount > 0 ? (
            <View
              style={[
                styles.compactDuePill,
                {
                  backgroundColor: isAntiAvalanche
                    ? palette.streakWarnBg
                    : palette.dueBg,
                  borderColor: isAntiAvalanche
                    ? palette.streakWarnBorder
                    : palette.dueBorder,
                },
              ]}
            >
              {isAntiAvalanche ? (
                <AlertTriangle size={9.5} color={palette.streakWarnText} />
              ) : (
                <BookOpen size={9.5} color={palette.dueText} />
              )}
              <Text
                style={[
                  styles.compactDueText,
                  {
                    color: isAntiAvalanche
                      ? palette.streakWarnText
                      : palette.dueText,
                  },
                ]}
              >
                {isAntiAvalanche
                  ? `50+ hoy · Lote ${batchLimit}`
                  : `${dueCardsCount} por repasar`}
              </Text>
            </View>
          ) : (
            <View
              style={[
                styles.compactDuePill,
                {
                  backgroundColor: resolvedTheme === 'dark' ? '#2B200D' : '#FEF3C7',
                  borderColor: resolvedTheme === 'dark' ? '#92400E' : '#FCD34D',
                },
              ]}
            >
              <Zap
                size={9.5}
                color={resolvedTheme === 'dark' ? '#FCD34D' : '#B45309'}
                fill={resolvedTheme === 'dark' ? '#FCD34D' : '#B45309'}
              />
              <Text
                style={[
                  styles.compactDueText,
                  { color: resolvedTheme === 'dark' ? '#FCD34D' : '#B45309' },
                ]}
              >
                Sprint 3 min
              </Text>
            </View>
          )}
          <View
            style={[
              styles.compactStatusBanner,
              { backgroundColor: statusBg, borderColor: statusBorder },
            ]}
          >
            {heroMode === 'goal' || heroMode === 'flame' ? (
              <Check size={10} color={statusColor} strokeWidth={2.8} />
            ) : heroMode === 'alert' ? (
              <AlertTriangle size={10} color={statusColor} />
            ) : (
              <Zap size={10} color={statusColor} fill={statusColor} />
            )}
            <Text style={[styles.compactStatusText, { color: statusColor }]}>
              {statusText}
            </Text>
          </View>
        </View>
      </TouchableOpacity>

      <NoLivesModal
        visible={showNoLivesModal}
        onClose={() => setShowNoLivesModal(false)}
      />
    </>
  );
};

// =========================================================================
// 2. WIDGET EXPANDIDO (4x2) - PARIDAD 1:1 CON HardVocabularyWidget DE ANDROID
// =========================================================================
export const ExpandedMasteryWidget: React.FC<{
  onPress?: () => void;
  themeMode?: WidgetThemeMode;
  onToggleThemeMode?: () => void;
  frontModeSetting?: WidgetFrontModeSetting;
  minimalModeSetting?: WidgetMinimalModeSetting;
  onCycleFrontMode?: () => void;
  onToggleMinimalMode?: () => void;
}> = ({
  onPress,
  themeMode = 'AUTO',
  onToggleThemeMode,
  frontModeSetting = 'FOLLOW_APP',
  minimalModeSetting = 'FOLLOW_APP',
  onCycleFrontMode,
  onToggleMinimalMode,
}) => {
  const router = useRouter();
  const { profile, lives, addXP, registerDailyActivity } = useUserStore();
  const { cards, reviewCard } = useFlashcardStore();
  const [localIndex, setLocalIndex] = useState(0);
  const [deckMode, setDeckMode] = useState<WidgetDeckMode>('DUE');
  const [isFlipped, setIsFlipped] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [localFrontOverride, setLocalFrontOverride] =
    useState<WidgetFrontModeSetting | null>(null);
  const [localMinimalOverride, setLocalMinimalOverride] =
    useState<WidgetMinimalModeSetting | null>(null);

  const resolvedTheme = useResolvedWidgetTheme(themeMode);
  const palette = PREVIEW_PALETTES[resolvedTheme];

  const effectiveFrontSetting = onCycleFrontMode
    ? frontModeSetting
    : localFrontOverride ?? frontModeSetting;
  const effectiveMinimalSetting = onToggleMinimalMode
    ? minimalModeSetting
    : localMinimalOverride ?? minimalModeSetting;

  const { frontMode, minimalMode } = resolveWidgetDisplayModes(
    effectiveFrontSetting,
    effectiveMinimalSetting,
    profile.mazoFrontMode,
    profile.mazoMinimalMode
  );
  const safeMinimal = frontMode === 'IMAGE_ONLY' ? false : minimalMode;

  const now = new Date();
  const todayLocal = getLocalDateStr(now);
  const yesterdayLocal = getYesterdayDateStr(now);

  const hasPracticedToday = profile.lastStreakDate === todayLocal;
  const isStreakBroken =
    profile.lastStreakDate !== todayLocal &&
    profile.lastStreakDate !== yesterdayLocal;
  const displayStreak = isStreakBroken ? 0 : profile.currentStreak;
  const safeLives = Math.max(0, Math.min(lives.maxLives, lives.currentLives));

  const nextRegenMs = lives.nextRegenerationAt
    ? new Date(lives.nextRegenerationAt).getTime()
    : 0;
  const nextRegenTimeLabel =
    safeLives < lives.maxLives ? formatLocalClockTime(nextRegenMs) : null;

  const buckets = getDeckBuckets(cards, now, true, profile.careerTrack);
  const { effectiveMode, targetDeck } = resolveEffectiveDeck(deckMode, buckets);

  const safeIndex =
    targetDeck.length > 0 ? localIndex % targetDeck.length : 0;
  const currentCard =
    targetDeck[safeIndex] || targetDeck[0] || DEFAULT_WIDGET_CARD;

  const targetWord = currentCard?.targetWord || 'Piece of cake';
  const translation =
    currentCard?.nativeTranslation ||
    currentCard?.primaryTranslation ||
    'Pan comido / Muy fácil';
  const phonetics =
    currentCard?.facilitatedPhonetics || currentCard?.phoneticScript || null;
  const sentence = currentCard?.contextSentence
    ? `"${currentCard.contextSentence}"`
    : null;
  const sentenceTranslation = currentCard?.contextTranslation
    ? `"${currentCard.contextTranslation}"`
    : null;
  const partOfSpeech =
    currentCard?.partOfSpeech ||
    (currentCard?.conceptCategory === 'IDIOM_EXPRESSION' ? 'IDIOM' : 'VOCAB');
  const levelAreaLabel = [currentCard?.cefrLevel, currentCard?.subCategory]
    .filter(Boolean)
    .join(' · ');
  const verbLine = currentCard?.verbForms?.past
    ? `${currentCard.verbForms.base || targetWord} → ${currentCard.verbForms.past}${
        currentCard.verbForms.participle
          ? ` → ${currentCard.verbForms.participle}`
          : ''
      }`
    : null;
  const thumbnailUrl = buildSafeWidgetThumbnail(
    getCardEffectiveImageUrl(currentCard)
  );

  const handleReview = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (onPress) {
      onPress();
      return;
    }
    router.push(`/srs/review?mode=${effectiveMode}` as any);
  };

  const handleSpeak = (e: any) => {
    e?.stopPropagation?.();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      Speech.stop();
      Speech.speak(targetWord, { language: 'en-US', rate: 0.92 });
    } catch {}
  };

  const handleFlip = (e: any) => {
    e?.stopPropagation?.();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setFeedbackBanner(null);
    setIsFlipped((prev) => !prev);
  };

  const handleNextWord = (e: any) => {
    e?.stopPropagation?.();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setIsFlipped(false);
    setFeedbackBanner(null);
    setLocalIndex((prev) => (prev + 1) % Math.max(1, targetDeck.length));
  };

  const handleToggleMode = (e: any) => {
    e?.stopPropagation?.();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setLocalIndex(0);
    setIsFlipped(false);
    setFeedbackBanner(null);
    setDeckMode(cycleDeckMode(effectiveMode, buckets));
  };

  const handleFrontModeTap = (e: any) => {
    e?.stopPropagation?.();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setIsFlipped(false);
    if (onCycleFrontMode) {
      onCycleFrontMode();
      return;
    }
    const next: WidgetFrontModeSetting =
      frontMode === 'ENGLISH_IMAGE'
        ? 'SPANISH_IMAGE'
        : frontMode === 'SPANISH_IMAGE'
        ? 'IMAGE_ONLY'
        : 'ENGLISH_IMAGE';
    setLocalFrontOverride(next);
  };

  const handleMinimalTap = (e: any) => {
    e?.stopPropagation?.();
    if (frontMode === 'IMAGE_ONLY') return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (onToggleMinimalMode) {
      onToggleMinimalMode();
      return;
    }
    setLocalMinimalOverride(safeMinimal ? 'OFF' : 'ON');
  };

  const handleQuickRate = (rating: 'HARD' | 'GOOD') => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (currentCard?.id) {
      reviewCard(currentCard.id, rating);
    }
    const xpDelta = rating === 'GOOD' ? 10 : 5;
    addXP(xpDelta);
    registerDailyActivity('FLASHCARD_DECK');
    setIsFlipped(false);
    setFeedbackBanner(
      rating === 'GOOD' ? '+10 XP · Dominada' : 'Refuerzo · +5 XP'
    );
    setLocalIndex((prev) => (prev + 1) % Math.max(1, targetDeck.length));
  };

  const careerLabel =
    (profile.careerTrack && TRACK_SHORT_LABEL[profile.careerTrack]) || 'ÁREA';

  const modeLabel =
    effectiveMode === 'DUE'
      ? `HOY ${safeIndex + 1}/${targetDeck.length}`
      : effectiveMode === 'CAREER'
      ? `${careerLabel} ${safeIndex + 1}/${targetDeck.length}`
      : effectiveMode === 'PHRASES'
      ? `FRASES ${safeIndex + 1}/${targetDeck.length}`
      : effectiveMode === 'FAVORITES'
      ? `FAV ${safeIndex + 1}/${targetDeck.length}`
      : effectiveMode === 'HARD'
      ? `DIFÍCIL ${safeIndex + 1}/${targetDeck.length}`
      : `TODO ${safeIndex + 1}/${targetDeck.length}`;

  const modeBg =
    effectiveMode === 'DUE'
      ? resolvedTheme === 'dark'
        ? '#14291D'
        : '#ECFDF5'
      : effectiveMode === 'CAREER'
      ? resolvedTheme === 'dark'
        ? '#1F213B'
        : '#EEF2FF'
      : effectiveMode === 'PHRASES'
      ? resolvedTheme === 'dark'
        ? '#26183A'
        : '#F5F3FF'
      : effectiveMode === 'FAVORITES'
      ? resolvedTheme === 'dark'
        ? '#2B200D'
        : '#FEF3C7'
      : effectiveMode === 'HARD'
      ? resolvedTheme === 'dark'
        ? '#2D1418'
        : '#FEE2E2'
      : resolvedTheme === 'dark'
      ? '#152238'
      : '#EFF6FF';

  const modeBorder =
    effectiveMode === 'DUE'
      ? resolvedTheme === 'dark'
        ? '#166534'
        : '#A7F3D0'
      : effectiveMode === 'CAREER'
      ? resolvedTheme === 'dark'
        ? '#4338CA'
        : '#C7D2FE'
      : effectiveMode === 'PHRASES'
      ? resolvedTheme === 'dark'
        ? '#6D28D9'
        : '#DDD6FE'
      : effectiveMode === 'FAVORITES'
      ? resolvedTheme === 'dark'
        ? '#92400E'
        : '#FDE68A'
      : effectiveMode === 'HARD'
      ? resolvedTheme === 'dark'
        ? '#7F1D1D'
        : '#FECDD3'
      : resolvedTheme === 'dark'
      ? '#1E40AF'
      : '#DBEAFE';

  const modeColor =
    effectiveMode === 'DUE'
      ? resolvedTheme === 'dark'
        ? '#4ADE80'
        : '#047857'
      : effectiveMode === 'CAREER'
      ? resolvedTheme === 'dark'
        ? '#A5B4FC'
        : '#4338CA'
      : effectiveMode === 'PHRASES'
      ? resolvedTheme === 'dark'
        ? '#C4B5FD'
        : '#6D28D9'
      : effectiveMode === 'FAVORITES'
      ? resolvedTheme === 'dark'
        ? '#FBBF24'
        : '#D97706'
      : effectiveMode === 'HARD'
      ? resolvedTheme === 'dark'
        ? '#FCA5A5'
        : '#DC2626'
      : resolvedTheme === 'dark'
      ? '#93C5FD'
      : '#2563EB';

  const frontChipLabel =
    frontMode === 'SPANISH_IMAGE'
      ? 'ES'
      : frontMode === 'IMAGE_ONLY'
      ? 'FOTO'
      : 'EN';

  const livesText = nextRegenTimeLabel
    ? `${safeLives}/${lives.maxLives} · ${nextRegenTimeLabel}`
    : `${safeLives}/${lives.maxLives}`;

  const ThemeIcon =
    themeMode === 'LIGHT' ? Sun : themeMode === 'DARK' ? Moon : Monitor;

  return (
    <View
      style={[
        styles.expandedCard,
        { backgroundColor: palette.bg, borderColor: palette.border },
      ]}
    >
      {/* Barra Superior */}
      <View style={styles.expandedHeaderRow}>
        <View style={styles.brandAndModeRow}>
          <Zap size={12} color={palette.brand} fill={palette.brand} />
          <Text style={[styles.expandedBrandText, { color: palette.brand }]}>
            FLASHLENS
          </Text>
          <TouchableOpacity
            onPress={handleToggleMode}
            activeOpacity={0.7}
            style={[
              styles.modeBadge,
              { backgroundColor: modeBg, borderColor: modeBorder },
            ]}
          >
            {effectiveMode === 'FAVORITES' ? (
              <Star size={9} color={modeColor} fill={modeColor} />
            ) : effectiveMode === 'CAREER' ? (
              <Briefcase size={9} color={modeColor} />
            ) : effectiveMode === 'PHRASES' ? (
              <MessageSquare size={9} color={modeColor} />
            ) : null}
            <Text style={[styles.modeBadgeText, { color: modeColor }]}>
              {modeLabel}
            </Text>
            <RefreshCw size={8.5} color={modeColor} />
          </TouchableOpacity>
        </View>

        <View style={styles.rowCenterGap4}>
          <TouchableOpacity
            onPress={handleFrontModeTap}
            activeOpacity={0.75}
            style={[
              styles.quickChipBtn,
              {
                backgroundColor: palette.themeBtnBg,
                borderColor: palette.themeBtnBorder,
              },
            ]}
          >
            {frontMode === 'IMAGE_ONLY' ? (
              <ImageIcon size={9} color={palette.brand} />
            ) : null}
            <Text
              style={[
                styles.quickChipText,
                {
                  color:
                    frontMode === 'IMAGE_ONLY'
                      ? palette.brand
                      : palette.textSecondary,
                },
              ]}
            >
              {frontChipLabel}
            </Text>
          </TouchableOpacity>

          {frontMode !== 'IMAGE_ONLY' ? (
            <TouchableOpacity
              onPress={handleMinimalTap}
              activeOpacity={0.75}
              style={[
                styles.quickChipBtn,
                {
                  backgroundColor: safeMinimal ? '#E8B400' : palette.themeBtnBg,
                  borderColor: safeMinimal ? '#B45309' : palette.themeBtnBorder,
                },
              ]}
            >
              <Text
                style={[
                  styles.quickChipText,
                  { color: safeMinimal ? '#1C1B1B' : palette.textMuted },
                ]}
              >
                MIN
              </Text>
            </TouchableOpacity>
          ) : null}

          <View
            style={[
              styles.expandedStreakPill,
              {
                backgroundColor: hasPracticedToday
                  ? palette.streakOkBg
                  : palette.streakWarnBg,
                borderColor: hasPracticedToday
                  ? palette.streakOkBorder
                  : palette.streakWarnBorder,
              },
            ]}
          >
            <Flame
              size={9.5}
              color={hasPracticedToday ? '#EA580C' : '#DC2626'}
              fill={hasPracticedToday ? '#EA580C' : '#DC2626'}
            />
            <Text
              style={[
                styles.expandedStreakPillText,
                {
                  color: hasPracticedToday
                    ? palette.streakOkText
                    : palette.streakWarnText,
                },
              ]}
            >
              {`${displayStreak}d`}
            </Text>
          </View>

          {onToggleThemeMode ? (
            <TouchableOpacity
              onPress={onToggleThemeMode}
              activeOpacity={0.75}
              style={[
                styles.themeMiniBtn,
                {
                  backgroundColor: palette.themeBtnBg,
                  borderColor: palette.themeBtnBorder,
                },
              ]}
            >
              <ThemeIcon size={11.5} color={palette.themeIcon} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Cuerpo de la Tarjeta */}
      {!isFlipped ? (
        frontMode === 'IMAGE_ONLY' ? (
          <View style={styles.cardBodyRow}>
            <View style={styles.cardBodyLeft}>
              <View style={styles.posAndFeedbackRow}>
                <View
                  style={[
                    styles.partOfSpeechBadge,
                    { backgroundColor: palette.posBg, borderColor: palette.posBorder },
                  ]}
                >
                  <Text
                    style={[styles.partOfSpeechText, { color: palette.posText }]}
                    numberOfLines={1}
                  >
                    {levelAreaLabel || 'SOLO FOTO'}
                  </Text>
                </View>
                {feedbackBanner ? (
                  <View
                    style={[
                      styles.feedbackPill,
                      {
                        backgroundColor: palette.streakOkBg,
                        borderColor: palette.streakOkBorder,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.feedbackPillText,
                        { color: palette.streakOkText },
                      ]}
                    >
                      {feedbackBanner}
                    </Text>
                  </View>
                ) : null}
              </View>
              {thumbnailUrl ? (
                <>
                  <Text
                    style={[styles.targetWordText, { color: palette.textPrimary, fontSize: 15 }]}
                    numberOfLines={2}
                  >
                    ¿Cómo se dice en inglés?
                  </Text>
                  <Text
                    style={[styles.sentenceText, { color: palette.textMuted }]}
                    numberOfLines={1}
                  >
                    Toca «Ver respuesta» para comprobar
                  </Text>
                </>
              ) : (
                <>
                  <Text
                    style={{ fontSize: 9, fontWeight: '800', color: palette.textMuted }}
                  >
                    Sin foto · Español
                  </Text>
                  <Text
                    style={[styles.targetWordText, { color: palette.textPrimary }]}
                    numberOfLines={2}
                  >
                    {translation}
                  </Text>
                </>
              )}
            </View>
            {thumbnailUrl ? (
              <Image
                source={{ uri: thumbnailUrl }}
                style={styles.widgetThumbnailLarge}
                resizeMode="cover"
              />
            ) : null}
          </View>
        ) : (
          <View style={styles.cardBodyRow}>
            <View style={styles.cardBodyLeft}>
              {!safeMinimal ? (
                <View style={styles.posAndFeedbackRow}>
                  <View
                    style={[
                      styles.partOfSpeechBadge,
                      { backgroundColor: palette.posBg, borderColor: palette.posBorder },
                    ]}
                  >
                    <Text style={[styles.partOfSpeechText, { color: palette.posText }]}>
                      {partOfSpeech.toUpperCase()}
                    </Text>
                  </View>
                  {levelAreaLabel ? (
                    <View
                      style={[
                        styles.partOfSpeechBadge,
                        {
                          backgroundColor: palette.themeBtnBg,
                          borderColor: palette.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.partOfSpeechText,
                          { color: palette.textSecondary },
                        ]}
                        numberOfLines={1}
                      >
                        {levelAreaLabel}
                      </Text>
                    </View>
                  ) : null}
                  {feedbackBanner ? (
                    <View
                      style={[
                        styles.feedbackPill,
                        {
                          backgroundColor: palette.streakOkBg,
                          borderColor: palette.streakOkBorder,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.feedbackPillText,
                          { color: palette.streakOkText },
                        ]}
                      >
                        {feedbackBanner}
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : null}
              <Text
                style={[
                  styles.targetWordText,
                  { color: palette.textPrimary, fontSize: safeMinimal ? 20 : 18 },
                ]}
                numberOfLines={safeMinimal ? 2 : 1}
              >
                {frontMode === 'SPANISH_IMAGE' ? translation : targetWord}
              </Text>
              {!safeMinimal && frontMode === 'ENGLISH_IMAGE' && phonetics ? (
                <Text
                  style={[styles.phoneticText, { color: palette.translationText }]}
                  numberOfLines={1}
                >
                  {phonetics}
                </Text>
              ) : null}
              {!safeMinimal
                ? frontMode === 'SPANISH_IMAGE'
                  ? sentenceTranslation
                    ? (
                      <Text
                        style={[styles.sentenceText, { color: palette.textMuted }]}
                        numberOfLines={2}
                      >
                        {sentenceTranslation}
                      </Text>
                    )
                    : null
                  : sentence
                  ? (
                    <Text
                      style={[styles.sentenceText, { color: palette.textMuted }]}
                      numberOfLines={2}
                    >
                      {sentence}
                    </Text>
                  )
                  : null
                : null}
            </View>

            {!safeMinimal && thumbnailUrl ? (
              <Image
                source={{ uri: thumbnailUrl }}
                style={styles.widgetThumbnail}
                resizeMode="cover"
              />
            ) : null}
          </View>
        )
      ) : (
        <View style={styles.cardContentBody}>
          <Text
            style={[styles.flippedSubtitle, { color: palette.textMuted }]}
            numberOfLines={1}
          >
            {!safeMinimal && phonetics ? `${targetWord} · ${phonetics}` : targetWord}
          </Text>
          <Text
            style={[styles.translationText, { color: palette.translationText }]}
            numberOfLines={2}
          >
            {translation}
          </Text>
          {verbLine ? (
            <View
              style={[
                styles.verbChip,
                { backgroundColor: palette.posBg, borderColor: palette.posBorder },
              ]}
            >
              <Text
                style={[styles.verbChipText, { color: palette.posText }]}
                numberOfLines={1}
              >
                {verbLine}
              </Text>
            </View>
          ) : null}
          {!safeMinimal && sentence ? (
            <Text
              style={[styles.sentenceText, { color: palette.textSecondary }]}
              numberOfLines={2}
            >
              {sentence}
            </Text>
          ) : null}
        </View>
      )}

      {/* Barra de Acciones */}
      {!isFlipped ? (
        <View style={styles.expandedActionsRow}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleSpeak}
            style={[
              styles.iconSquareBtn,
              { backgroundColor: palette.btnBg, borderColor: palette.btnBorder },
            ]}
          >
            <Volume2 size={15} color={palette.btnText} />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleFlip}
            style={styles.reviewBtn}
          >
            <Eye size={14} color="#1C1B1B" />
            <Text style={styles.reviewBtnText}>Ver respuesta</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleNextWord}
            style={[
              styles.iconSquareBtn,
              { backgroundColor: palette.btnBg, borderColor: palette.btnBorder },
            ]}
          >
            <ArrowRight size={15} color={palette.btnText} />
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.expandedActionsRow}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleSpeak}
            style={[
              styles.iconSquareBtn,
              { backgroundColor: palette.btnBg, borderColor: palette.btnBorder },
            ]}
          >
            <Volume2 size={14} color={palette.btnText} />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => handleQuickRate('HARD')}
            style={[
              styles.rateBtn,
              {
                backgroundColor: palette.repeatBg,
                borderColor: palette.repeatBorder,
              },
            ]}
          >
            <RotateCcw size={12.5} color={palette.repeatText} />
            <Text style={[styles.rateBtnText, { color: palette.repeatText }]}>
              Repetir
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => handleQuickRate('GOOD')}
            style={[
              styles.rateBtn,
              { backgroundColor: palette.goodBg, borderColor: palette.goodBorder },
            ]}
          >
            <Check size={13} color={palette.goodText} strokeWidth={2.8} />
            <Text style={[styles.rateBtnText, { color: palette.goodText }]}>
              La sé +10
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleReview}
            style={[
              styles.iconSquareBtn,
              { backgroundColor: palette.btnBg, borderColor: palette.btnBorder },
            ]}
          >
            <BookOpen size={14} color={palette.btnText} />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

// =========================================================================
// 3. WIDGET LANZADOR (4x1) - PARIDAD 1:1 CON QuickLauncherWidget DE ANDROID
// =========================================================================
export const QuickLauncherWidgetPreview: React.FC<{
  themeMode?: WidgetThemeMode;
  onToggleThemeMode?: () => void;
}> = ({ themeMode = 'AUTO', onToggleThemeMode }) => {
  const router = useRouter();
  const { profile } = useUserStore();
  const { cards } = useFlashcardStore();
  const resolvedTheme = useResolvedWidgetTheme(themeMode);
  const palette = PREVIEW_PALETTES[resolvedTheme];

  const now = new Date();
  const { dueCards } = getDeckBuckets(cards, now, false, profile.careerTrack);
  const dueCardsCount = dueCards.length;
  const batchLimit = getBatchLimitForPace(profile.learningPace);
  const trackLabel = profile.careerTrack
    ? TRACK_SHORT_LABEL[profile.careerTrack] || null
    : null;
  const dueLabel =
    dueCardsCount > 50
      ? '50+ hoy'
      : dueCardsCount > 0
      ? `${dueCardsCount} hoy`
      : 'Al día';
  const sm2Text =
    dueCardsCount > 0
      ? `SM-2 · ${dueCardsCount > 50 ? '50+' : dueCardsCount}`
      : `Lote ${batchLimit}`;
  const ThemeIcon =
    themeMode === 'LIGHT' ? Sun : themeMode === 'DARK' ? Moon : Monitor;

  return (
    <View
      style={[
        styles.launcherCard,
        { backgroundColor: palette.bg, borderColor: palette.border },
      ]}
    >
      <View style={styles.launcherHeaderRow}>
        <View style={styles.brandAndModeRow}>
          <Zap size={11} color={palette.brand} fill={palette.brand} />
          <Text style={[styles.expandedBrandText, { color: palette.brand, fontSize: 9 }]}>
            FLASHLENS
          </Text>
          {trackLabel ? (
            <View
              style={[
                styles.compactTrackChip,
                { backgroundColor: palette.posBg, borderColor: palette.posBorder, marginTop: 0 },
              ]}
            >
              <Text style={[styles.compactTrackChipText, { color: palette.posText }]}>
                {trackLabel}
              </Text>
            </View>
          ) : null}
        </View>
        <View style={styles.rowCenterGap4}>
          <Text style={[styles.launcherMetaText, { color: palette.textMuted }]}>
            {`${profile.currentStreak}d · ${dueLabel}`}
          </Text>
          {onToggleThemeMode ? (
            <TouchableOpacity
              onPress={onToggleThemeMode}
              activeOpacity={0.75}
              style={[
                styles.themeMiniBtn,
                {
                  backgroundColor: palette.themeBtnBg,
                  borderColor: palette.themeBtnBorder,
                },
              ]}
            >
              <ThemeIcon size={10.5} color={palette.themeIcon} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      <View style={styles.launcherButtonsRow}>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            router.push('/srs/review?mode=SPRINT_3M' as any);
          }}
          style={[styles.launcherBtn, { backgroundColor: '#E8B400' }]}
        >
          <Zap size={13} color="#1C1B1B" fill="#1C1B1B" />
          <Text style={[styles.launcherBtnText, { color: '#1C1B1B' }]} numberOfLines={1}>
            Sprint 3m
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            router.push('/(tabs)/lens' as any);
          }}
          style={[
            styles.launcherBtn,
            {
              backgroundColor: resolvedTheme === 'dark' ? '#232833' : '#1C1B1B',
              borderWidth: 1,
              borderColor: resolvedTheme === 'dark' ? '#3B4252' : '#1C1B1B',
            },
          ]}
        >
          <Camera size={13} color="#FFFFFF" />
          <Text style={[styles.launcherBtnText, { color: '#FFFFFF' }]} numberOfLines={1}>
            Lens
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            router.push('/srs/review?mode=DUE' as any);
          }}
          style={[
            styles.launcherBtn,
            {
              backgroundColor: palette.goodBg,
              borderWidth: 1,
              borderColor: palette.goodBorder,
            },
          ]}
        >
          <Layers size={13} color={palette.goodText} />
          <Text
            style={[styles.launcherBtnText, { color: palette.goodText }]}
            numberOfLines={1}
          >
            {sm2Text}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  rowCenterGap4: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  quickChipBtn: {
    height: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 5,
    borderRadius: 6,
    borderWidth: 1,
  },
  quickChipText: {
    fontSize: 7.5,
    fontWeight: '900',
  },
  compactTrackChip: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: 1,
    marginTop: 2,
  },
  compactTrackChipText: {
    fontSize: 7,
    fontWeight: '900',
  },
  widgetThumbnailLarge: {
    width: 68,
    height: 68,
    borderRadius: 12,
    backgroundColor: '#E2E8F0',
  },
  verbChip: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginTop: 3,
  },
  verbChipText: {
    fontSize: 8.5,
    fontWeight: '800',
  },
  launcherCard: {
    width: '100%',
    borderRadius: 18,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderWidth: 1,
    ...SHADOWS.card,
  },
  launcherHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  launcherMetaText: {
    fontSize: 8.5,
    fontWeight: '800',
  },
  launcherButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  launcherBtn: {
    flex: 1,
    height: 38,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 6,
  },
  launcherBtnText: {
    fontSize: 10.5,
    fontWeight: '900',
  },
  themeMiniBtn: {
    width: 22,
    height: 20,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // ESTILOS WIDGET 2x2
  compactCard: {
    width: 168,
    height: 172,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 12,
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    ...SHADOWS.card,
  },
  compactHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
  },
  compactLivesBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  compactLivesText: {
    fontSize: 8.5,
    fontWeight: '800',
  },
  compactHeroCol: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    gap: 2,
  },
  compactStreakText: {
    fontSize: 15,
    fontWeight: '900',
    marginTop: 2,
  },
  compactXpText: {
    fontSize: 9,
    fontWeight: '700',
  },
  compactProgressTrack: {
    width: '90%',
    height: 6,
    borderRadius: 4,
    marginTop: 4,
    overflow: 'hidden',
  },
  compactProgressFill: {
    height: '100%',
    borderRadius: 4,
  },
  compactDuePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginBottom: 4,
  },
  compactDueText: {
    fontSize: 8,
    fontWeight: '800',
  },
  compactStatusBanner: {
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactStatusText: {
    fontSize: 8.5,
    fontWeight: '800',
    textAlign: 'center',
  },

  // ESTILOS WIDGET 4x2
  expandedCard: {
    width: '100%',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    ...SHADOWS.card,
  },
  expandedHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  brandAndModeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  expandedBrandText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  modeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    marginLeft: 2,
  },
  modeBadgeText: {
    fontSize: 8,
    fontWeight: '800',
  },
  expandedStreakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  expandedStreakPillText: {
    fontSize: 8,
    fontWeight: '800',
  },
  cardBodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 4,
    gap: 12,
  },
  cardBodyLeft: {
    flex: 1,
  },
  posAndFeedbackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3,
  },
  partOfSpeechBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
    borderWidth: 1,
  },
  partOfSpeechText: {
    fontSize: 8,
    fontWeight: '800',
  },
  feedbackPill: {
    borderWidth: 1,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  feedbackPillText: {
    fontSize: 8,
    fontWeight: '800',
  },
  widgetThumbnail: {
    width: 58,
    height: 58,
    borderRadius: 12,
    backgroundColor: '#E2E8F0',
  },
  cardContentBody: {
    marginVertical: 4,
  },
  flippedSubtitle: {
    fontSize: 11,
    fontWeight: '700',
  },
  targetWordText: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0.2,
  },
  phoneticText: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 1,
  },
  translationText: {
    fontSize: 16,
    fontWeight: '900',
    marginTop: 2,
  },
  sentenceText: {
    fontSize: 10,
    marginTop: 3,
    lineHeight: 14,
  },
  expandedActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    gap: 8,
  },
  iconSquareBtn: {
    width: 36,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewBtn: {
    flex: 1,
    height: 34,
    flexDirection: 'row',
    gap: 6,
    backgroundColor: '#E8B400',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewBtnText: {
    color: '#1C1B1B',
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.2,
  },
  rateBtn: {
    flex: 1,
    height: 34,
    flexDirection: 'row',
    gap: 4,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rateBtnText: {
    fontSize: 10,
    fontWeight: '900',
  },
});
