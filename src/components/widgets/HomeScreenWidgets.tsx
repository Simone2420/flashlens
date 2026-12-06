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
} from 'lucide-react-native';
import { SHADOWS } from '../../constants/theme';
import { useUserStore } from '../../store/useUserStore';
import { useFlashcardStore } from '../../store/useFlashcardStore';
import { NoLivesModal } from '../modal/NoLivesModal';
import { WidgetDeckMode } from '../../widgets/HardVocabularyWidget';
import {
  DEFAULT_WIDGET_CARD,
  WidgetThemeMode,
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

  const { dueCards } = getDeckBuckets(cards, now);
  const dueCardsCount = dueCards.length;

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
      router.push('/(tabs)/audio');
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
          <Text style={[styles.compactXpText, { color: palette.textMuted }]}>
            {dailyXp} / {dailyGoalXp} XP
          </Text>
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
                { backgroundColor: palette.dueBg, borderColor: palette.dueBorder },
              ]}
            >
              <BookOpen size={9.5} color={palette.dueText} />
              <Text style={[styles.compactDueText, { color: palette.dueText }]}>
                {`${dueCardsCount} por repasar`}
              </Text>
            </View>
          ) : null}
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
}> = ({ onPress, themeMode = 'AUTO', onToggleThemeMode }) => {
  const router = useRouter();
  const { profile, lives, addXP, registerDailyActivity } = useUserStore();
  const { cards, reviewCard } = useFlashcardStore();
  const [localIndex, setLocalIndex] = useState(0);
  const [deckMode, setDeckMode] = useState<WidgetDeckMode>('DUE');
  const [isFlipped, setIsFlipped] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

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

  const nextRegenMs = lives.nextRegenerationAt
    ? new Date(lives.nextRegenerationAt).getTime()
    : 0;
  const nextRegenTimeLabel =
    safeLives < lives.maxLives ? formatLocalClockTime(nextRegenMs) : null;

  const buckets = getDeckBuckets(cards, now);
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
  const partOfSpeech =
    currentCard?.partOfSpeech ||
    (currentCard?.conceptCategory === 'IDIOM_EXPRESSION' ? 'IDIOM' : 'VOCAB');
  const thumbnailUrl = buildSafeWidgetThumbnail(currentCard?.imageUrl);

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

  const modeLabel =
    effectiveMode === 'DUE'
      ? `HOY ${safeIndex + 1}/${targetDeck.length}`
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
            ) : null}
            <Text style={[styles.modeBadgeText, { color: modeColor }]}>
              {modeLabel}
            </Text>
            <RefreshCw size={8.5} color={modeColor} />
          </TouchableOpacity>
        </View>

        <View style={styles.rowCenterGap4}>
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
              {`${displayStreak}d ·`}
            </Text>
            <Heart
              size={9.5}
              color={palette.livesText}
              fill={palette.livesText}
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
              {livesText}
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
        <View style={styles.cardBodyRow}>
          <View style={styles.cardBodyLeft}>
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
            <Text
              style={[styles.targetWordText, { color: palette.textPrimary }]}
              numberOfLines={1}
            >
              {targetWord}
            </Text>
            {phonetics ? (
              <Text
                style={[styles.phoneticText, { color: palette.translationText }]}
                numberOfLines={1}
              >
                {phonetics}
              </Text>
            ) : null}
            {sentence ? (
              <Text
                style={[styles.sentenceText, { color: palette.textMuted }]}
                numberOfLines={2}
              >
                {sentence}
              </Text>
            ) : null}
          </View>

          {thumbnailUrl ? (
            <Image
              source={{ uri: thumbnailUrl }}
              style={styles.widgetThumbnail}
              resizeMode="cover"
            />
          ) : null}
        </View>
      ) : (
        <View style={styles.cardContentBody}>
          <Text
            style={[styles.flippedSubtitle, { color: palette.textMuted }]}
            numberOfLines={1}
          >
            {targetWord}
          </Text>
          <Text
            style={[styles.translationText, { color: palette.translationText }]}
            numberOfLines={2}
          >
            {translation}
          </Text>
          {sentence ? (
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

const styles = StyleSheet.create({
  rowCenterGap4: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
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
