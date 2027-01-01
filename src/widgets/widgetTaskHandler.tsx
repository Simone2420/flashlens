"use no memo";
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeModules } from 'react-native';
import {
  requestWidgetUpdate,
  type WidgetTaskHandlerProps,
} from 'react-native-android-widget';
import { buildHardVocabularyWidgetPair, type WidgetDeckMode } from './HardVocabularyWidget';
import { buildStreakMasterWidgetPair } from './StreakMasterWidget';
import { buildQuickLauncherWidgetPair } from './QuickLauncherWidget';
import {
  WIDGET_SHARED_DATA_KEY,
  WIDGET_HARD_INDEX_KEY,
  WIDGET_DECK_MODE_KEY,
  WIDGET_THEME_MODE_KEY,
  WIDGET_FRONT_MODE_KEY,
  WIDGET_MINIMAL_MODE_KEY,
  WIDGET_FLIPPED_KEY,
  WIDGET_FEEDBACK_KEY,
  WIDGET_PENDING_REVIEWS_KEY,
  DEFAULT_WIDGET_CARD,
  type PendingWidgetReview,
  type WidgetThemeMode,
  type WidgetFrontModeSetting,
  type WidgetMinimalModeSetting,
  cycleWidgetThemeMode,
  resolveWidgetDisplayModes,
  cycleWidgetFrontMode,
  toggleWidgetMinimalMode,
  isWidgetCardArchived,
  getCardEffectiveImageUrl,
  isWidgetSessionActive,
  getLocalDateStr,
  getYesterdayDateStr,
  formatLocalClockTime,
  getNextLocalMidnightMs,
  resolveCachedWidgetThumbnail,
  getDeckBuckets,
  cycleDeckMode,
  resolveEffectiveDeck,
} from './widgetHelpers';
import { calculateNextSRSState } from '../services/srsAlgorithm';
import { useFlashcardStore } from '../store/useFlashcardStore';
import { useUserStore } from '../store/useUserStore';
import type { Flashcard, ReviewRating } from '../types';

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  const {
    widgetInfo,
    widgetAction,
    clickAction,
    clickActionData,
    renderWidget,
  } = props;

  if (widgetAction === 'WIDGET_DELETED') {
    return;
  }

  try {
    const now = new Date();
    const todayLocal = getLocalDateStr(now);
    const yesterdayLocal = getYesterdayDateStr(now);

    // 1. Leer tema y almacenamiento compartido/Zustand persistido directamente
    let themeMode: WidgetThemeMode = 'AUTO';
    try {
      const themeRaw = await AsyncStorage.getItem(WIDGET_THEME_MODE_KEY);
      if (themeRaw === 'AUTO' || themeRaw === 'LIGHT' || themeRaw === 'DARK') {
        themeMode = themeRaw;
      }
    } catch {}

    let persistedUserFull: any = null;
    try {
      const userRaw = await AsyncStorage.getItem('flashlens-user-storage');
      if (userRaw) persistedUserFull = JSON.parse(userRaw);
    } catch {}
    const persistedUser = persistedUserFull?.state;

    const authenticated = persistedUser
      ? isWidgetSessionActive(persistedUser)
      : isWidgetSessionActive(useUserStore.getState());

    // 2. Si NO hay sesión activa, bloquear acciones de repaso y mostrar estado "Sin sesión"
    if (!authenticated) {
      let themeChanged = false;
      if (widgetAction === 'WIDGET_CLICK' && clickAction === 'TOGGLE_WIDGET_THEME') {
        themeMode = cycleWidgetThemeMode(themeMode);
        themeChanged = true;
        await AsyncStorage.setItem(WIDGET_THEME_MODE_KEY, themeMode).catch(() => {});
      }

      const syncLoggedOutSiblings = async (current: string) => {
        if (current !== 'HardVocabularyWidget') {
          try {
            await requestWidgetUpdate({
              widgetName: 'HardVocabularyWidget',
              renderWidget: (info) =>
                buildHardVocabularyWidgetPair(
                  {
                    card: DEFAULT_WIDGET_CARD,
                    isAuthenticated: false,
                    hasCards: false,
                    widgetWidth: info.width,
                    widgetHeight: info.height,
                  },
                  themeMode
                ),
            });
          } catch {}
        }
        if (current !== 'StreakMasterWidget') {
          try {
            await requestWidgetUpdate({
              widgetName: 'StreakMasterWidget',
              renderWidget: (info) =>
                buildStreakMasterWidgetPair(
                  {
                    currentStreak: 0,
                    hasPracticedToday: false,
                    livesCount: 5,
                    dailyXp: 0,
                    isAuthenticated: false,
                    widgetWidth: info.width,
                    widgetHeight: info.height,
                  },
                  themeMode
                ),
            });
          } catch {}
        }
        if (current !== 'QuickLauncherWidget') {
          try {
            await requestWidgetUpdate({
              widgetName: 'QuickLauncherWidget',
              renderWidget: (info) =>
                buildQuickLauncherWidgetPair(
                  {
                    dueCardsCount: 0,
                    isAuthenticated: false,
                    widgetWidth: info.width,
                    widgetHeight: info.height,
                  },
                  themeMode
                ),
            });
          } catch {}
        }
      };

      if (widgetInfo.widgetName === 'HardVocabularyWidget') {
        renderWidget(
          buildHardVocabularyWidgetPair(
            {
              card: DEFAULT_WIDGET_CARD,
              isAuthenticated: false,
              hasCards: false,
              widgetWidth: widgetInfo.width,
              widgetHeight: widgetInfo.height,
            },
            themeMode
          )
        );
      } else if (widgetInfo.widgetName === 'StreakMasterWidget') {
        renderWidget(
          buildStreakMasterWidgetPair(
            {
              currentStreak: 0,
              hasPracticedToday: false,
              livesCount: 5,
              dailyXp: 0,
              isAuthenticated: false,
              widgetWidth: widgetInfo.width,
              widgetHeight: widgetInfo.height,
            },
            themeMode
          )
        );
      } else if (widgetInfo.widgetName === 'QuickLauncherWidget') {
        renderWidget(
          buildQuickLauncherWidgetPair(
            {
              dueCardsCount: 0,
              isAuthenticated: false,
              widgetWidth: widgetInfo.width,
              widgetHeight: widgetInfo.height,
            },
            themeMode
          )
        );
      }

      if (themeChanged) {
        await syncLoggedOutSiblings(widgetInfo.widgetName);
      }
      return;
    }

    let shared: any = null;
    try {
      const sharedRaw = await AsyncStorage.getItem(WIDGET_SHARED_DATA_KEY);
      if (sharedRaw) shared = JSON.parse(sharedRaw);
    } catch {}

    let persistedCardsFull: any = null;
    let cardsStorageKey = 'flashlens-flashcards-storage';
    try {
      let cardsRaw = await AsyncStorage.getItem('flashlens-flashcards-storage');
      if (!cardsRaw) {
        cardsRaw = await AsyncStorage.getItem('flashlens-flashcard-storage');
        if (cardsRaw) cardsStorageKey = 'flashlens-flashcard-storage';
      }
      if (cardsRaw) persistedCardsFull = JSON.parse(cardsRaw);
    } catch {}
    const persistedCards: Flashcard[] | null = Array.isArray(persistedCardsFull?.state?.cards)
      ? persistedCardsFull.state.cards
      : null;

    // 3. Resolver estado del usuario autenticado
    const userProfile = persistedUser?.profile || useUserStore.getState()?.profile;
    const livesState = persistedUser?.lives || useUserStore.getState()?.lives;
    const activeUserId: string = userProfile?.id || '';
    const careerTrack: string | undefined = userProfile?.careerTrack || undefined;
    const learningPace: string | undefined = userProfile?.learningPace || undefined;
    const appFrontMode: string | undefined = userProfile?.mazoFrontMode || undefined;
    const appMinimalMode: boolean = Boolean(userProfile?.mazoMinimalMode);

    let streakDays = Number(
      shared?.streakDays ?? userProfile?.currentStreak ?? 0
    );
    let lastStreakDate: string | null =
      shared?.lastStreakDate ?? userProfile?.lastStreakDate ?? null;
    let hasPracticedToday = lastStreakDate === todayLocal;

    if (
      lastStreakDate &&
      lastStreakDate !== todayLocal &&
      lastStreakDate !== yesterdayLocal
    ) {
      streakDays = 0;
      hasPracticedToday = false;
    }

    let currentLives = Number(
      shared?.currentLives ?? livesState?.currentLives ?? 5
    );
    const maxLives = Number(shared?.maxLives ?? livesState?.maxLives ?? 5);
    let nextRegenTimestamp = Number(
      shared?.nextRegenTimestamp ??
        (livesState?.nextRegenerationAt
          ? new Date(livesState.nextRegenerationAt).getTime()
          : 0)
    );
    const dailyGoalXp = Number(shared?.dailyGoalXp ?? 50);

    let dailyXp = 0;
    if (shared?.lastStreakDate === todayLocal || userProfile?.lastDailyXpDate === todayLocal) {
      dailyXp = Number(
        shared?.lastUpdated?.startsWith?.(todayLocal)
          ? shared?.dailyXp ?? userProfile?.dailyXp ?? 0
          : userProfile?.lastDailyXpDate === todayLocal
          ? userProfile?.dailyXp ?? 0
          : 0
      );
    }

    let stateChangedForBoth = false;

    // 4. Regeneración autónoma de vidas si se alcanzó nextRegenTimestamp
    const intervalMs = 15 * 60 * 1000;
    if (currentLives < maxLives) {
      if (nextRegenTimestamp > 0 && Date.now() >= nextRegenTimestamp) {
        const elapsedSinceNext = Date.now() - nextRegenTimestamp;
        const additionalLives = 1 + Math.floor(elapsedSinceNext / intervalMs);
        const newLives = Math.min(maxLives, currentLives + additionalLives);
        const isNowFull = newLives >= maxLives;
        const newNextRegen = isNowFull
          ? 0
          : nextRegenTimestamp + additionalLives * intervalMs;

        currentLives = newLives;
        nextRegenTimestamp = newNextRegen;
        stateChangedForBoth = true;

        if (persistedUserFull?.state?.lives) {
          persistedUserFull.state.lives.currentLives = newLives;
          persistedUserFull.state.lives.nextRegenerationAt = newNextRegen
            ? new Date(newNextRegen).toISOString()
            : null;
          if (isNowFull) persistedUserFull.state.lives.lastLifeLostAt = null;
          try {
            await AsyncStorage.setItem(
              'flashlens-user-storage',
              JSON.stringify(persistedUserFull)
            );
          } catch {}
        }
      } else if (nextRegenTimestamp <= 0) {
        nextRegenTimestamp = Date.now() + intervalMs;
      }
    } else {
      nextRegenTimestamp = 0;
    }

    const nextRegenTimeLabel =
      currentLives < maxLives ? formatLocalClockTime(nextRegenTimestamp) : null;

    // 5. Obtener mazo real (sin mock fallback cuando el usuario está vacío)
    const rawCardsList: Flashcard[] =
      persistedCards !== null
        ? [...persistedCards]
        : [...(useFlashcardStore.getState()?.cards || [])];

    let storedMode: WidgetDeckMode = 'DUE';
    let frontModeSetting: WidgetFrontModeSetting = 'FOLLOW_APP';
    let minimalModeSetting: WidgetMinimalModeSetting = 'FOLLOW_APP';
    let currentIndex = 0;
    let isFlipped = false;
    let lastFeedback: string | null = null;

    try {
      const [modeRaw, idxRaw, flipRaw, fbRaw, frontRaw, minRaw] = await Promise.all([
        AsyncStorage.getItem(WIDGET_DECK_MODE_KEY),
        AsyncStorage.getItem(WIDGET_HARD_INDEX_KEY),
        AsyncStorage.getItem(WIDGET_FLIPPED_KEY),
        AsyncStorage.getItem(WIDGET_FEEDBACK_KEY),
        AsyncStorage.getItem(WIDGET_FRONT_MODE_KEY),
        AsyncStorage.getItem(WIDGET_MINIMAL_MODE_KEY),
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
      if (
        frontRaw === 'FOLLOW_APP' ||
        frontRaw === 'ENGLISH_IMAGE' ||
        frontRaw === 'SPANISH_IMAGE' ||
        frontRaw === 'IMAGE_ONLY'
      ) {
        frontModeSetting = frontRaw;
      }
      if (minRaw === 'FOLLOW_APP' || minRaw === 'ON' || minRaw === 'OFF') {
        minimalModeSetting = minRaw;
      }
      if (idxRaw) currentIndex = parseInt(idxRaw, 10) || 0;
      isFlipped = flipRaw === '1';
      if (fbRaw) {
        lastFeedback = fbRaw;
        AsyncStorage.removeItem(WIDGET_FEEDBACK_KEY).catch(() => {});
      }
    } catch {}

    let { frontMode, minimalMode } = resolveWidgetDisplayModes(
      frontModeSetting,
      minimalModeSetting,
      appFrontMode,
      appMinimalMode
    );

    let buckets = getDeckBuckets(rawCardsList, now, false, careerTrack);

    // 6. Manejar acciones interactivas del widget
    if (widgetAction === 'WIDGET_CLICK') {
      if (clickAction === 'TOGGLE_WIDGET_THEME') {
        themeMode = cycleWidgetThemeMode(themeMode);
        stateChangedForBoth = true;
        await AsyncStorage.setItem(WIDGET_THEME_MODE_KEY, themeMode).catch(() => {});
      } else if (clickAction === 'TOGGLE_WIDGET_FRONT_MODE') {
        frontModeSetting = cycleWidgetFrontMode(frontMode);
        isFlipped = false;
        lastFeedback = null;
        await Promise.all([
          AsyncStorage.setItem(WIDGET_FRONT_MODE_KEY, frontModeSetting).catch(() => {}),
          AsyncStorage.setItem(WIDGET_FLIPPED_KEY, '0').catch(() => {}),
        ]);
        const resolved = resolveWidgetDisplayModes(
          frontModeSetting,
          minimalModeSetting,
          appFrontMode,
          appMinimalMode
        );
        frontMode = resolved.frontMode;
        minimalMode = resolved.minimalMode;
      } else if (clickAction === 'TOGGLE_WIDGET_MINIMAL_MODE') {
        if (frontMode !== 'IMAGE_ONLY') {
          minimalModeSetting = toggleWidgetMinimalMode(minimalMode);
          await AsyncStorage.setItem(WIDGET_MINIMAL_MODE_KEY, minimalModeSetting).catch(() => {});
          const resolved = resolveWidgetDisplayModes(
            frontModeSetting,
            minimalModeSetting,
            appFrontMode,
            appMinimalMode
          );
          frontMode = resolved.frontMode;
          minimalMode = resolved.minimalMode;
        }
      } else if (buckets.allCards.length > 0) {
        if (clickAction === 'TOGGLE_WIDGET_DECK_MODE') {
          storedMode = cycleDeckMode(storedMode, buckets);
          currentIndex = 0;
          isFlipped = false;
          lastFeedback = null;
          await Promise.all([
            AsyncStorage.setItem(WIDGET_DECK_MODE_KEY, storedMode).catch(() => {}),
            AsyncStorage.setItem(WIDGET_HARD_INDEX_KEY, '0').catch(() => {}),
            AsyncStorage.setItem(WIDGET_FLIPPED_KEY, '0').catch(() => {}),
          ]);
        } else if (clickAction === 'FLIP_WIDGET_CARD') {
          isFlipped = !isFlipped;
          lastFeedback = null;
          await AsyncStorage.setItem(
            WIDGET_FLIPPED_KEY,
            isFlipped ? '1' : '0'
          ).catch(() => {});
        } else if (clickAction === 'NEXT_HARD_WORD') {
          const { targetDeck: currentDeck } = resolveEffectiveDeck(storedMode, buckets);
          const len = Math.max(1, currentDeck.length);
          currentIndex = (currentIndex + 1) % len;
          isFlipped = false;
          lastFeedback = null;
          await Promise.all([
            AsyncStorage.setItem(
              WIDGET_HARD_INDEX_KEY,
              currentIndex.toString()
            ).catch(() => {}),
            AsyncStorage.setItem(WIDGET_FLIPPED_KEY, '0').catch(() => {}),
          ]);
        } else if (clickAction === 'SPEAK_WIDGET_WORD') {
          const { targetDeck: currentDeck } = resolveEffectiveDeck(storedMode, buckets);
          const safeIdx =
            currentDeck.length > 0 ? currentIndex % currentDeck.length : 0;
          const activeCard = currentDeck[safeIdx] || rawCardsList[0] || DEFAULT_WIDGET_CARD;
          const wordToSpeak =
            (typeof clickActionData?.word === 'string' && clickActionData.word) ||
            activeCard.targetWord;
          const langToSpeak =
            (typeof clickActionData?.lang === 'string' && clickActionData.lang) ||
            'en-US';
          try {
            NativeModules.FlashLensWidgetHelper?.speakText?.(
              wordToSpeak,
              langToSpeak
            );
          } catch {}
        } else if (clickAction === 'RATE_WIDGET_CARD') {
          const { targetDeck: currentDeck } = resolveEffectiveDeck(storedMode, buckets);
          const safeIdx =
            currentDeck.length > 0 ? currentIndex % currentDeck.length : 0;
          const fallbackCard = currentDeck[safeIdx] || rawCardsList[0] || DEFAULT_WIDGET_CARD;
          const targetCardId =
            (typeof clickActionData?.cardId === 'string' && clickActionData.cardId) ||
            fallbackCard.id;
          const rating: ReviewRating =
            clickActionData?.rating === 'HARD' ||
            clickActionData?.rating === 'AGAIN' ||
            clickActionData?.rating === 'EASY'
              ? (clickActionData.rating as ReviewRating)
              : 'GOOD';

          const cardIdx = rawCardsList.findIndex((c) => c.id === targetCardId);
          const candidateCard = cardIdx !== -1 ? rawCardsList[cardIdx] : null;
          if (candidateCard && isWidgetCardArchived(candidateCard, now)) {
            lastFeedback = 'Tarjeta archivada';
            isFlipped = false;
          } else {
            if (candidateCard && cardIdx !== -1) {
              const srsUpdate = calculateNextSRSState(candidateCard, rating);
              rawCardsList[cardIdx] = {
                ...candidateCard,
                ...srsUpdate,
                lastRating: rating,
              };

              if (persistedCardsFull?.state) {
                persistedCardsFull.state.cards = rawCardsList;
                await AsyncStorage.setItem(
                  cardsStorageKey,
                  JSON.stringify(persistedCardsFull)
                ).catch(() => {});
              }
            }

            const xpDelta = rating === 'GOOD' || rating === 'EASY' ? 10 : 5;
            dailyXp += xpDelta;

            if (lastStreakDate !== todayLocal) {
              if (lastStreakDate === yesterdayLocal) {
                streakDays = (streakDays || 0) + 1;
              } else {
                streakDays = 1;
              }
              lastStreakDate = todayLocal;
            }
            hasPracticedToday = true;
            stateChangedForBoth = true;

            if (persistedUserFull?.state?.profile) {
              const prof = persistedUserFull.state.profile;
              prof.xp = Number(prof.xp || 0) + xpDelta;
              prof.dailyXp = dailyXp;
              prof.lastDailyXpDate = todayLocal;
              prof.currentStreak = streakDays;
              prof.maxStreak = Math.max(Number(prof.maxStreak || 0), streakDays);
              prof.lastStreakDate = todayLocal;
              await AsyncStorage.setItem(
                'flashlens-user-storage',
                JSON.stringify(persistedUserFull)
              ).catch(() => {});
            }

            if (activeUserId) {
              try {
                const prevQueueRaw = await AsyncStorage.getItem(WIDGET_PENDING_REVIEWS_KEY);
                const prevQueue: PendingWidgetReview[] = prevQueueRaw
                  ? JSON.parse(prevQueueRaw)
                  : [];
                const nextQueue: PendingWidgetReview[] = [
                  ...(Array.isArray(prevQueue) ? prevQueue : []),
                  {
                    userId: activeUserId,
                    cardId: targetCardId,
                    rating,
                    xpDelta,
                    practicedDate: todayLocal,
                    timestamp: now.toISOString(),
                  },
                ];
                await AsyncStorage.setItem(
                  WIDGET_PENDING_REVIEWS_KEY,
                  JSON.stringify(nextQueue)
                );
              } catch {}
            }

            buckets = getDeckBuckets(rawCardsList, now, false, careerTrack);
            isFlipped = false;
            lastFeedback =
              rating === 'GOOD' || rating === 'EASY'
                ? '+10 XP · Dominada'
                : 'Refuerzo · +5 XP';

            const { targetDeck: updatedDeck } = resolveEffectiveDeck(storedMode, buckets);
            currentIndex =
              updatedDeck.length > 0 ? (currentIndex + 1) % updatedDeck.length : 0;

            await Promise.all([
              AsyncStorage.setItem(WIDGET_FLIPPED_KEY, '0').catch(() => {}),
              AsyncStorage.setItem(
                WIDGET_HARD_INDEX_KEY,
                currentIndex.toString()
              ).catch(() => {}),
            ]);
          }
        }
      }
    }

    const hasCards = buckets.allCards.length > 0;
    const { effectiveMode, targetDeck } = resolveEffectiveDeck(storedMode, buckets);
    const dueCardsCount = buckets.dueCards.length;
    const safeIdx =
      targetDeck.length > 0 ? currentIndex % targetDeck.length : 0;
    const currentCard = targetDeck[safeIdx] || DEFAULT_WIDGET_CARD;
    const thumbnailUrl = hasCards
      ? await resolveCachedWidgetThumbnail(getCardEffectiveImageUrl(currentCard))
      : null;

    // 7. Persistir snapshot compartido si cambió estado o en refresco general
    if (
      stateChangedForBoth ||
      widgetAction === 'WIDGET_ADDED' ||
      widgetAction === 'WIDGET_UPDATE'
    ) {
      try {
        const updatedShared = {
          ...(shared || {}),
          userId: activeUserId,
          isAuthenticated: true,
          streakDays,
          currentLives,
          maxLives,
          nextRegenMinutes:
            currentLives < maxLives && nextRegenTimestamp > Date.now()
              ? Math.max(1, Math.ceil((nextRegenTimestamp - Date.now()) / 60000))
              : 0,
          nextRegenTimestamp,
          nextRegenTimeLabel,
          dailyXp,
          dailyGoalXp,
          dueCardsCount,
          lastStreakDate,
          hasPracticedToday,
          lastUpdated: now.toISOString(),
        };
        await AsyncStorage.setItem(
          WIDGET_SHARED_DATA_KEY,
          JSON.stringify(updatedShared)
        );
      } catch {}

      try {
        NativeModules.FlashLensWidgetHelper?.scheduleWidgetRefresh?.(
          nextRegenTimestamp,
          getNextLocalMidnightMs()
        );
      } catch {}
    }

    // 8. Renderizar widget objetivo respetando tema elegido y dimensiones reales
    const updateSiblings = async (current: string) => {
      if (current !== 'HardVocabularyWidget') {
        try {
          await requestWidgetUpdate({
            widgetName: 'HardVocabularyWidget',
            renderWidget: (info) =>
              buildHardVocabularyWidgetPair(
                {
                  card: currentCard,
                  currentStreak: streakDays,
                  hasPracticedToday,
                  currentIndex: targetDeck.length > 0 ? safeIdx + 1 : 1,
                  totalCards: Math.max(1, targetDeck.length),
                  isHardMode: effectiveMode === 'HARD',
                  deckMode: effectiveMode,
                  frontMode,
                  minimalMode,
                  careerTrack,
                  livesCount: currentLives,
                  maxLives,
                  nextRegenTimeLabel,
                  isFlipped,
                  thumbnailUrl,
                  isAuthenticated: true,
                  hasCards,
                  widgetWidth: info.width,
                  widgetHeight: info.height,
                  lastFeedback,
                },
                themeMode
              ),
          });
        } catch {}
      }
      if (current !== 'StreakMasterWidget') {
        try {
          await requestWidgetUpdate({
            widgetName: 'StreakMasterWidget',
            renderWidget: (info) =>
              buildStreakMasterWidgetPair(
                {
                  currentStreak: streakDays,
                  hasPracticedToday,
                  livesCount: currentLives,
                  maxLives,
                  nextRegenTimeLabel,
                  dailyXp,
                  dailyGoalXp,
                  dueCardsCount,
                  learningPace,
                  careerTrack,
                  isAuthenticated: true,
                  widgetWidth: info.width,
                  widgetHeight: info.height,
                },
                themeMode
              ),
          });
        } catch {}
      }
      if (current !== 'QuickLauncherWidget') {
        try {
          await requestWidgetUpdate({
            widgetName: 'QuickLauncherWidget',
            renderWidget: (info) =>
              buildQuickLauncherWidgetPair(
                {
                  dueCardsCount,
                  learningPace,
                  careerTrack,
                  currentStreak: streakDays,
                  isAuthenticated: true,
                  widgetWidth: info.width,
                  widgetHeight: info.height,
                },
                themeMode
              ),
          });
        } catch {}
      }
    };

    if (widgetInfo.widgetName === 'HardVocabularyWidget') {
      renderWidget(
        buildHardVocabularyWidgetPair(
          {
            card: currentCard,
            currentStreak: streakDays,
            hasPracticedToday,
            currentIndex: targetDeck.length > 0 ? safeIdx + 1 : 1,
            totalCards: Math.max(1, targetDeck.length),
            isHardMode: effectiveMode === 'HARD',
            deckMode: effectiveMode,
            frontMode,
            minimalMode,
            careerTrack,
            livesCount: currentLives,
            maxLives,
            nextRegenTimeLabel,
            isFlipped,
            thumbnailUrl,
            isAuthenticated: true,
            hasCards,
            widgetWidth: widgetInfo.width,
            widgetHeight: widgetInfo.height,
            lastFeedback,
          },
          themeMode
        )
      );
    } else if (widgetInfo.widgetName === 'StreakMasterWidget') {
      renderWidget(
        buildStreakMasterWidgetPair(
          {
            currentStreak: streakDays,
            hasPracticedToday,
            livesCount: currentLives,
            maxLives,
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
        )
      );
    } else if (widgetInfo.widgetName === 'QuickLauncherWidget') {
      renderWidget(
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
        )
      );
    }

    if (stateChangedForBoth) {
      await updateSiblings(widgetInfo.widgetName);
    }
  } catch (error) {
    console.error('Error en widgetTaskHandler:', error);
  }
}
