import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  AppState,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { X, Trophy, Volume2, VolumeX, Layers, Pause, Play, Zap } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, SPACING, SHADOWS } from '../../src/constants/theme';
import { FlipCard3D } from '../../src/components/srs/FlipCard3D';
import { isCardArchived, useFlashcardStore } from '../../src/store/useFlashcardStore';
import { useUserStore } from '../../src/store/useUserStore';
import { ReviewRating, Flashcard } from '../../src/types';
import { Button } from '../../src/components/common/Button';
import { Badge } from '../../src/components/common/Badge';
import { ProgressBar } from '../../src/components/common/ProgressBar';
import { flashcardApiService } from '../../src/services/api/flashcardApiService';
import { TRACK_SUBCAT_MAP } from '../../src/widgets/widgetHelpers';

type ReviewRouteMode =
  | 'DUE'
  | 'CAREER'
  | 'PHRASES'
  | 'HARD'
  | 'FAVORITES'
  | 'ALL'
  | 'CUSTOM'
  | 'SPRINT_3M'
  | 'SPRINT_5M';

const SPRINT_DURATION_SECONDS = 180;
const isSprintMode = (m?: string) => m === 'SPRINT_3M' || m === 'SPRINT_5M';

function shuffleIds(list: string[]): string[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function formatSprintTimer(totalSec: number): string {
  const safe = Math.max(0, totalSec);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function SRSReviewScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    mode = 'DUE',
    ids,
    title,
    remaining,
  } = useLocalSearchParams<{
    mode?: ReviewRouteMode;
    ids?: string;
    title?: string;
    remaining?: string;
    source?: string;
  }>();

  const { cards, reviewCard, getDueCards } = useFlashcardStore();
  const { profile, isLoggedIn, isOnboarded, addXP, registerDailyActivity } = useUserStore();

  const [activeMode, setActiveMode] = useState<ReviewRouteMode>(mode);
  const [remainingCount, setRemainingCount] = useState<number>(() => {
    const parsed = Number(remaining || 0);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  });
  const [loadingNextBatch, setLoadingNextBatch] = useState(false);

  const resolveDeckIdsFromParams = (
    targetMode: ReviewRouteMode,
    targetIds?: string
  ): string[] => {
    const activeCards = cards.filter((c) => !isCardArchived(c));
    if (targetIds && typeof targetIds === 'string') {
      const requested = targetIds
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const validIds = new Set(cards.map((c) => c.id));
      const matched = requested.filter((id) => validIds.has(id));
      if (matched.length > 0) return matched;
    }

    if (isSprintMode(targetMode)) {
      const withImg = activeCards.filter((c) =>
        Boolean((c.customLocalImageUrl || c.imageUrl || '').trim())
      );
      const priority = withImg
        .filter((c) => c.cardType === 'VOCABULARY' || c.createdVia === 'CAMERA')
        .map((c) => c.id);
      const rest = withImg
        .filter((c) => !(c.cardType === 'VOCABULARY' || c.createdVia === 'CAMERA'))
        .map((c) => c.id);
      return [...shuffleIds(priority), ...shuffleIds(rest)];
    }

    let initialDeck: Flashcard[] = [];
    if (targetMode === 'CAREER') {
      const expectedSubCat = profile.careerTrack
        ? TRACK_SUBCAT_MAP[profile.careerTrack]
        : undefined;
      const careerMatches = expectedSubCat
        ? activeCards.filter((c) => c.subCategory === expectedSubCat)
        : [];
      initialDeck = careerMatches.length > 0 ? careerMatches : activeCards;
    } else if (targetMode === 'PHRASES') {
      initialDeck = activeCards.filter(
        (c) =>
          c.cardType === 'PHRASE' ||
          c.conceptCategory === 'IDIOM_EXPRESSION' ||
          c.conceptCategory === 'PHRASAL_VERB'
      );
    } else if (targetMode === 'FAVORITES') {
      initialDeck = activeCards.filter((c) => c.isFavorite);
    } else if (targetMode === 'HARD') {
      initialDeck = activeCards.filter(
        (c) => c.lastRating === 'HARD' || c.lastRating === 'AGAIN'
      );
    } else if (targetMode === 'ALL') {
      initialDeck = activeCards;
    } else if (targetMode === 'CUSTOM') {
      initialDeck = [];
    } else {
      const due = getDueCards();
      initialDeck = due.length > 0 ? due : [];
    }
    return initialDeck.map((c) => c.id);
  };

  // Estabilizar los IDs de la sesión para que alternar favoritos o calificar
  // tarjetas no desplace ni expulse la tarjeta actual durante el repaso activo
  const [sessionDeckIds, setSessionDeckIds] = useState<string[]>(() =>
    resolveDeckIdsFromParams(mode, ids)
  );

  // Mapear a tarjetas vivas del store preservando los IDs estables de la sesión
  const reviewDeck = sessionDeckIds
    .map((id) => cards.find((c) => c.id === id))
    .filter((c): c is Flashcard => c !== undefined);

  let modeTitle = 'REPASO ESPACIADO SM-2';
  let emptyStateMsg = 'No hay tarjetas pendientes hoy. ¡Vas al día!';

  if (typeof title === 'string' && title.trim().length > 0) {
    modeTitle = title.trim().toUpperCase();
  } else if (activeMode === 'CAREER') {
    modeTitle = 'VOCABULARIO DE TU ÁREA';
  } else if (activeMode === 'PHRASES') {
    modeTitle = 'FRASES ÚTILES';
  } else if (activeMode === 'FAVORITES') {
    modeTitle = 'FLASHCARDS FAVORITAS';
  } else if (activeMode === 'HARD') {
    modeTitle = 'VOCABULARIO DIFÍCIL';
  } else if (activeMode === 'ALL') {
    modeTitle = 'TODO EL MAZO';
  } else if (isSprintMode(activeMode)) {
    modeTitle = '⚡ SPRINT VISUAL 3 MIN';
  } else if (activeMode === 'CUSTOM') {
    modeTitle = 'SESIÓN PERSONALIZADA';
  } else {
    modeTitle = 'REPASO ESPACIADO SM-2';
  }

  if (activeMode === 'CAREER') {
    emptyStateMsg = 'Aún no tienes tarjetas activas de tu área profesional.';
  } else if (activeMode === 'PHRASES') {
    emptyStateMsg = 'Aún no tienes frases útiles ni expresiones activas para repasar.';
  } else if (activeMode === 'FAVORITES') {
    emptyStateMsg =
      'No tienes flashcards marcadas como favoritas todavía. ¡Marca algunas con la estrella para repasarlas aquí!';
  } else if (activeMode === 'HARD') {
    emptyStateMsg = 'No tienes palabras marcadas como difíciles actualmente.';
  } else if (activeMode === 'ALL') {
    emptyStateMsg = 'Tu mazo de flashcards está vacío actualmente.';
  } else if (isSprintMode(activeMode)) {
    modeTitle = '⚡ SPRINT VISUAL 3 MIN';
  } else if (activeMode === 'CUSTOM') {
    emptyStateMsg = 'No se encontraron tarjetas para esta selección.';
  } else {
    emptyStateMsg = 'No hay tarjetas pendientes hoy. ¡Vas al día!';
  }

  const [currentIndex, setCurrentIndex] = useState(0);
  const [sessionCompleted, setSessionCompleted] = useState(false);
  const [ratedCount, setRatedCount] = useState(0);
  const [userHydrated, setUserHydrated] = useState<boolean>(
    () => (useUserStore as any).persist?.hasHydrated?.() ?? true
  );
  const [hasHydrated, setHasHydrated] = useState<boolean>(
    () => (useFlashcardStore as any).persist?.hasHydrated?.() ?? true
  );

  useEffect(() => {
    const userPersist = (useUserStore as any).persist;
    if (!userPersist?.onFinishHydration) {
      setUserHydrated(true);
      return;
    }
    if (userPersist.hasHydrated?.()) {
      setUserHydrated(true);
    }
    const unsub = userPersist.onFinishHydration(() => {
      setUserHydrated(true);
    });
    return () => {
      unsub?.();
    };
  }, []);

  useEffect(() => {
    if (!userHydrated) return;
    if (!isLoggedIn || !isOnboarded) {
      router.replace('/(auth)/login' as any);
    }
  }, [userHydrated, isLoggedIn, isOnboarded, router]);

  useEffect(() => {
    const persistApi = (useFlashcardStore as any).persist;
    if (!persistApi?.onFinishHydration) {
      setHasHydrated(true);
      return;
    }
    if (persistApi.hasHydrated?.()) {
      setHasHydrated(true);
    }
    const unsub = persistApi.onFinishHydration(() => {
      setHasHydrated(true);
    });
    return () => {
      unsub?.();
    };
  }, []);

  // Reconstruir mazo inicial cuando Zustand termine de hidratar o cambien `mode`/`ids`
  // Preserva siempre la selección explícita (`ids`) para no sobrescribir mazos temáticos
  useEffect(() => {
    if (!hasHydrated || ratedCount > 0 || sessionCompleted) return;
    setActiveMode(mode);
    if (ids && typeof ids === 'string') {
      const requested = ids
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const validIds = new Set(cards.map((c) => c.id));
      const matched = requested.filter((id) => validIds.has(id));
      if (matched.length > 0) {
        setSessionDeckIds(matched);
        setCurrentIndex(0);
        return;
      }
    }
    if (isSprintMode(mode)) {
      const withImg = cards.filter((c) => Boolean((c.customLocalImageUrl || c.imageUrl || '').trim()));
      const priority = withImg.filter((c) => c.cardType === 'VOCABULARY' || c.createdVia === 'CAMERA').map((c) => c.id);
      const rest = withImg.filter((c) => !(c.cardType === 'VOCABULARY' || c.createdVia === 'CAMERA')).map((c) => c.id);
      setSessionDeckIds([...shuffleIds(priority), ...shuffleIds(rest)]);
      setCurrentIndex(0);
      return;
    }
    let nextDeck: Flashcard[] = [];
    if (mode === 'FAVORITES') {
      nextDeck = cards.filter((c) => c.isFavorite);
    } else if (mode === 'HARD') {
      nextDeck = cards.filter((c) => c.lastRating === 'HARD' || c.lastRating === 'AGAIN');
    } else if (mode === 'ALL') {
      nextDeck = cards;
    } else if (mode === 'CUSTOM') {
      nextDeck = [];
    } else {
      const due = getDueCards();
      nextDeck = due.length > 0 ? due : [];
    }
    setSessionDeckIds(nextDeck.map((c) => c.id));
    setCurrentIndex(0);
  }, [hasHydrated, mode, ids, cards, ratedCount, sessionCompleted]);

  const [retryCounts, setRetryCounts] = useState<Record<string, number>>({});
  const [requeueBanner, setRequeueBanner] = useState<string | null>(null);
  const [autoPlayEnabled, setAutoPlayEnabled] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState(SPRINT_DURATION_SECONDS);
  const [sprintPaused, setSprintPaused] = useState(false);
  const [sprintStats, setSprintStats] = useState({ reviewed: 0, goodOrEasy: 0, streak: 0, maxStreak: 0 });

  useEffect(() => {
    if (!isSprintMode(activeMode)) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') setSprintPaused(true);
    });
    return () => sub.remove();
  }, [activeMode]);

  useEffect(() => {
    if (!isSprintMode(activeMode) || sessionCompleted || sprintPaused || reviewDeck.length === 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          registerDailyActivity('FLASHCARD_DECK');
          setSessionCompleted(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [activeMode, sessionCompleted, sprintPaused, reviewDeck.length, registerDailyActivity]);

  const handleRestartSprint = () => {
    setSessionDeckIds(resolveDeckIdsFromParams('SPRINT_3M'));
    setCurrentIndex(0);
    setRatedCount(0);
    setSessionCompleted(false);
    setSecondsLeft(SPRINT_DURATION_SECONDS);
    setSprintPaused(false);
    setSprintStats({ reviewed: 0, goodOrEasy: 0, streak: 0, maxStreak: 0 });
  };

  const topPadding = Math.max(insets.top, Platform.OS === 'android' ? 24 : 0);
  const bottomPadding = Math.max(insets.bottom, 16);

  const currentCard = reviewDeck[currentIndex];

  const handleRate = (rating: ReviewRating) => {
    if (!currentCard) return;

    reviewCard(currentCard.id, rating);
    setRatedCount((prev) => prev + 1);
    addXP(15); // +15 XP por cada tarjeta repasada

    if (isSprintMode(activeMode)) {
      const isGood = rating === 'GOOD' || rating === 'EASY';
      setSprintStats((prev) => {
        const nextStreak = isGood ? prev.streak + 1 : 0;
        return {
          reviewed: prev.reviewed + 1,
          goodOrEasy: prev.goodOrEasy + (isGood ? 1 : 0),
          streak: nextStreak,
          maxStreak: Math.max(prev.maxStreak, nextStreak),
        };
      });
      if (currentIndex + 1 < reviewDeck.length) {
        setCurrentIndex((prev) => prev + 1);
      } else {
        setSessionDeckIds((prev) => shuffleIds(prev));
        setCurrentIndex(0);
      }
      return;
    }

    let nextDeckLength = reviewDeck.length;
    if (rating === 'AGAIN') {
      const priorRetries = retryCounts[currentCard.id] || 0;
      if (priorRetries < 1) {
        setRetryCounts((prev) => ({ ...prev, [currentCard.id]: priorRetries + 1 }));
        setSessionDeckIds((prev) => [...prev, currentCard.id]);
        nextDeckLength = reviewDeck.length + 1;
        setRequeueBanner(`"${currentCard.targetWord}" se repetirá al final de la sesión.`);
        setTimeout(() => setRequeueBanner(null), 2600);
      }
    }

    if (currentIndex + 1 < nextDeckLength) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      registerDailyActivity('FLASHCARD_DECK');
      setSessionCompleted(true);
    }
  };

  const handleLoadNextBatch = async () => {
    setLoadingNextBatch(true);
    try {
      const res = await flashcardApiService.getPaginatedDue({ onlyDue: true });
      if (res.cards.length > 0) {
        setSessionDeckIds(res.cards.map((c) => c.id));
        setRemainingCount(Math.max(0, (res.total_due ?? 0) - res.cards.length));
        setRetryCounts({});
        setCurrentIndex(0);
        setRatedCount(0);
        setSessionCompleted(false);
        return;
      }
    } catch {
      const fallbackDue = getDueCards();
      if (fallbackDue.length > 0) {
        setSessionDeckIds(fallbackDue.map((c) => c.id));
        setRemainingCount(0);
        setRetryCounts({});
        setCurrentIndex(0);
        setRatedCount(0);
        setSessionCompleted(false);
        return;
      }
    } finally {
      setLoadingNextBatch(false);
    }
    setRemainingCount(0);
  };

  const handleFinish = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)' as any);
    }
  };

  const handleReviewAllCards = () => {
    setActiveMode('ALL');
    setSessionDeckIds(cards.map((c) => c.id));
    setRemainingCount(0);
    setCurrentIndex(0);
    setRatedCount(0);
    setSessionCompleted(false);
  };

  return (
    <View style={[styles.safeArea, { paddingTop: topPadding }]}>
      {/* Header de la Sesión SRS */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={handleFinish}
          style={styles.closeBtn}
          accessibilityRole="button"
          accessibilityLabel="Cerrar sesión de repaso"
        >
          <X size={20} color={COLORS.onSurface} />
        </TouchableOpacity>

        <Text style={styles.headerTitle} numberOfLines={1}>
          {modeTitle}
        </Text>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <TouchableOpacity
            onPress={() => setAutoPlayEnabled((prev) => !prev)}
            style={styles.counterBox}
            accessibilityRole="button"
            accessibilityLabel={
              autoPlayEnabled ? 'Silenciar audio automático' : 'Activar audio automático'
            }
          >
            {autoPlayEnabled ? (
              <Volume2 size={15} color="#765A00" />
            ) : (
              <VolumeX size={15} color={COLORS.onSurfaceVariant} />
            )}
          </TouchableOpacity>
          {isSprintMode(activeMode) ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View
                style={[
                  styles.counterBox,
                  {
                    backgroundColor: secondsLeft <= 30 ? '#FECDD3' : '#FFD400',
                    borderColor: '#1C1B1B',
                    borderWidth: 1.5,
                  },
                ]}
              >
                <Text style={[styles.counterText, { color: '#1C1B1B', fontWeight: '900' }]}>
                  {formatSprintTimer(secondsLeft)}
                </Text>
              </View>
              {!sessionCompleted && reviewDeck.length > 0 && (
                <TouchableOpacity
                  onPress={() => setSprintPaused((p) => !p)}
                  style={styles.counterBox}
                >
                  {sprintPaused ? (
                    <Play size={14} color="#1C1B1B" />
                  ) : (
                    <Pause size={14} color="#1C1B1B" />
                  )}
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <View style={styles.counterBox}>
              <Text style={styles.counterText}>
                {reviewDeck.length === 0
                  ? '0/0'
                  : sessionCompleted
                  ? `${reviewDeck.length}/${reviewDeck.length}`
                  : `${currentIndex + 1}/${reviewDeck.length}`}
              </Text>
            </View>
          )}
        </View>
      </View>

      <ProgressBar
        progress={
          isSprintMode(activeMode)
            ? (SPRINT_DURATION_SECONDS - secondsLeft) / SPRINT_DURATION_SECONDS
            : reviewDeck.length === 0 || sessionCompleted
            ? 1
            : currentIndex / reviewDeck.length
        }
        height={3}
      />

      {requeueBanner && (
        <View style={styles.requeueBanner}>
          <Text style={styles.requeueBannerText}>🔁 {requeueBanner}</Text>
        </View>
      )}

      {reviewDeck.length === 0 ? (
        <View style={[styles.completedContainer, { paddingBottom: bottomPadding }]}>
          <View style={styles.emptyIconBox}>
            <Layers size={36} color="#765A00" />
          </View>
          <Text style={styles.completedTitle}>¡Todo al día!</Text>
          <Text style={styles.completedSub}>{emptyStateMsg}</Text>
          {cards.length > 0 && activeMode !== 'ALL' && (
            <Button
              title="REPASAR TODO EL MAZO"
              onPress={handleReviewAllCards}
              variant="primary"
              size="lg"
              style={styles.actionBtn}
            />
          )}
          <Button
            title="VOLVER"
            onPress={handleFinish}
            variant="accent"
            size="lg"
            style={styles.actionBtnSecondary}
          />
        </View>
      ) : sessionCompleted ? (
        /* PANTALLA DE SESIÓN SRS COMPLETADA */
        <View style={[styles.completedContainer, { paddingBottom: bottomPadding }]}>
          <View style={styles.trophyBox}>
            {isSprintMode(activeMode) ? (
              <Zap size={44} color="#1C1B1B" />
            ) : (
              <Trophy size={44} color="#1C1B1B" />
            )}
          </View>

          <Badge
            label={
              isSprintMode(activeMode)
                ? 'SPRINT VISUAL COMPLETADO'
                : activeMode === 'FAVORITES'
                ? 'FAVORITAS AFIANZADAS'
                : activeMode === 'HARD'
                ? 'DIFICULTADES SUPERADAS'
                : activeMode === 'CUSTOM'
                ? 'SELECCIÓN COMPLETADA'
                : 'REPASO FINALIZADO'
            }
            variant="accent"
            style={{ alignSelf: 'center', marginBottom: 10 }}
          />
          <Text style={styles.completedTitle}>
            {isSprintMode(activeMode) ? '¡Sprint Finalizado!' : '¡Bloque Completado!'}
          </Text>
          {isSprintMode(activeMode) && (
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12, width: '100%' }}>
              <View style={{ flex: 1, padding: 8, borderWidth: 1.5, borderColor: '#1C1B1B', borderRadius: 10, alignItems: 'center', backgroundColor: '#FFFFFF' }}>
                <Text style={{ fontSize: 9, fontWeight: '800', color: '#5E5E5E' }}>RITMO</Text>
                <Text style={{ fontSize: 14, fontWeight: '900', color: '#1C1B1B' }}>
                  {(sprintStats.reviewed / 3).toFixed(1)}/min
                </Text>
              </View>
              <View style={{ flex: 1, padding: 8, borderWidth: 1.5, borderColor: '#1C1B1B', borderRadius: 10, alignItems: 'center', backgroundColor: '#FFFFFF' }}>
                <Text style={{ fontSize: 9, fontWeight: '800', color: '#5E5E5E' }}>PRECISIÓN</Text>
                <Text style={{ fontSize: 14, fontWeight: '900', color: '#1C1B1B' }}>
                  {sprintStats.reviewed > 0 ? Math.round((sprintStats.goodOrEasy / sprintStats.reviewed) * 100) : 0}%
                </Text>
              </View>
              <View style={{ flex: 1, padding: 8, borderWidth: 1.5, borderColor: '#1C1B1B', borderRadius: 10, alignItems: 'center', backgroundColor: '#FFFFFF' }}>
                <Text style={{ fontSize: 9, fontWeight: '800', color: '#5E5E5E' }}>RACHA MÁX</Text>
                <Text style={{ fontSize: 14, fontWeight: '900', color: '#1C1B1B' }}>{sprintStats.maxStreak}</Text>
              </View>
            </View>
          )}
          <Text style={styles.completedSub}>
            {activeMode === 'FAVORITES'
              ? `Has repasado y fortalecido ${ratedCount} de tus flashcards favoritas.`
              : activeMode === 'HARD'
              ? `Has repasado y fortalecido ${ratedCount} tarjetas difíciles.`
              : remainingCount > 0
              ? `Completaste ${ratedCount} tarjetas. Aún tienes ${remainingCount} en reserva para cuando quieras seguir.`
              : `Has repasado ${ratedCount} tarjetas. El algoritmo SM-2 programó tus próximas fechas de recuperación.`}
          </Text>

          <View style={styles.xpBox}>
            <Text style={styles.xpLabel}>XP OBTENIDA</Text>
            <Text style={styles.xpValue}>+{ratedCount * 15} XP</Text>
          </View>

          {isSprintMode(activeMode) && (
            <Button
              title="⚡ OTRO SPRINT 3 MIN"
              onPress={handleRestartSprint}
              variant="accent"
              size="lg"
              style={styles.actionBtn}
            />
          )}

          {remainingCount > 0 && (
            <Button
              title={`HACER OTRO LOTE (+${remainingCount} EN RESERVA)`}
              onPress={handleLoadNextBatch}
              loading={loadingNextBatch}
              variant="accent"
              size="lg"
              style={styles.actionBtn}
            />
          )}

          <Button
            title={remainingCount > 0 ? 'TERMINAR POR HOY' : 'VOLVER AL MAZO'}
            onPress={handleFinish}
            variant={remainingCount > 0 ? 'outline' : 'accent'}
            size="lg"
            style={styles.actionBtnSecondary}
          />
        </View>
      ) : (
        /* VISTA DE TARJETA FLIP 3D */
        <ScrollView
          contentContainerStyle={[styles.cardContainer, { paddingBottom: bottomPadding + 24 }]}
          showsVerticalScrollIndicator={false}
        >
          {currentCard && (
            <FlipCard3D
              key={`${currentCard.id}-${currentIndex}`}
              card={currentCard}
              onRate={handleRate}
              autoPlayAudio={isSprintMode(activeMode) ? false : autoPlayEnabled}
              forcedFrontMode={isSprintMode(activeMode) ? 'IMAGE_ONLY' : undefined}
            />
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.surface,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    gap: 8,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceContainerLow,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.8,
    color: COLORS.onSurface,
  },
  counterBox: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.onSurface,
  },
  requeueBanner: {
    marginHorizontal: 16,
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
    backgroundColor: '#FFF1F2',
    borderColor: '#FDA4AF',
    borderWidth: 1,
    borderRadius: 14,
  },
  requeueBannerText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#9F1239',
    textAlign: 'center',
  },
  cardContainer: {
    padding: SPACING.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexGrow: 1,
  },
  completedContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  emptyIconBox: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: '#FFF8E1',
    borderWidth: 1,
    borderColor: '#FFE082',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  trophyBox: {
    width: 84,
    height: 84,
    borderRadius: 24,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
    ...SHADOWS.glow,
  },
  completedTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: COLORS.onSurface,
    textAlign: 'center',
  },
  completedSub: {
    fontSize: 14,
    color: COLORS.onSurfaceVariant,
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 8,
    marginBottom: SPACING.lg,
  },
  xpBox: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.xl,
    alignItems: 'center',
    ...SHADOWS.card,
  },
  xpLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.onSurfaceVariant,
    letterSpacing: 0.6,
  },
  xpValue: {
    fontSize: 26,
    fontWeight: '900',
    color: COLORS.onSurface,
    marginTop: 2,
  },
  actionBtn: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 14,
    marginTop: SPACING.lg,
  },
  actionBtnSecondary: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 14,
    marginTop: SPACING.sm + 4,
  },
});
