import { create } from 'zustand';
import { DictationResult, Flashcard, DictationDirection, ReviewRating } from '../types';
import { DictationAlgorithm } from '../services/dictationAlgorithm';
import { useUserStore } from './useUserStore';
import { useFlashcardStore } from './useFlashcardStore';
import { audioApiService, flashcardApiService } from '../services/api';

interface AudioLabState {
  currentCardIndex: number;
  sessionCards: Flashcard[];
  comboCount: number;
  maxCombo: number;
  totalScore: number;
  xpEarned: number;
  lastResult: DictationResult | null;
  isPlayingAudio: boolean;
  dictationMode: 'WORD' | 'SENTENCE' | 'BURST';
  dictationDirection: DictationDirection;

  // Actions
  startSession: (
    cards: Flashcard[],
    mode?: 'WORD' | 'SENTENCE' | 'BURST',
    direction?: DictationDirection
  ) => void;
  evaluateInput: (userInput: string) => DictationResult;
  nextCard: () => boolean; // returns true if session still has cards
  setDictationMode: (mode: 'WORD' | 'SENTENCE' | 'BURST') => void;
  setDictationDirection: (direction: DictationDirection) => void;
  resetSession: () => void;
}

export const useAudioLabStore = create<AudioLabState>((set, get) => ({
  currentCardIndex: 0,
  sessionCards: [],
  comboCount: 0,
  maxCombo: 0,
  totalScore: 0,
  xpEarned: 0,
  lastResult: null,
  isPlayingAudio: false,
  dictationMode: 'WORD',
  dictationDirection: 'NORMAL',

  startSession: (cards, mode = 'WORD', direction = 'NORMAL') => {
    set({
      sessionCards: cards,
      currentCardIndex: 0,
      comboCount: 0,
      maxCombo: 0,
      totalScore: 0,
      xpEarned: 0,
      lastResult: null,
      dictationMode: mode,
      dictationDirection: direction,
    });
  },

  evaluateInput: (userInput: string) => {
    const {
      sessionCards,
      currentCardIndex,
      dictationMode,
      dictationDirection,
      comboCount,
      maxCombo,
      totalScore,
      xpEarned,
    } = get();
    const currentCard = sessionCards[currentCardIndex];

    if (!currentCard) {
      return {
        isCorrect: false,
        accuracyPercentage: 0,
        diffs: [],
        feedback: 'No hay tarjeta activa en la sesión.',
      };
    }

    const isNativeInverse = dictationDirection === 'NATIVE_INVERSE';

    // Si es Dictado Inverso Nativo, la respuesta esperada es en ESPAÑOL
    let targetText = '';
    if (isNativeInverse) {
      targetText =
        dictationMode === 'SENTENCE'
          ? (currentCard.contextTranslation || currentCard.nativeTranslation)
          : (currentCard.primaryTranslation || currentCard.nativeTranslation);
    } else {
      // Dictado Normal o Inverso Tradicional: la respuesta esperada es en INGLÉS
      targetText =
        dictationMode === 'SENTENCE'
          ? currentCard.contextSentence
          : currentCard.targetWord;
    }

    // DictationAlgorithm.evaluate con soporte para español, lista de traducciones aceptadas y ritmo pedagógico
    const learningPace = useUserStore.getState()?.profile?.learningPace || 'MEDIUM';
    const result = DictationAlgorithm.evaluate(
      userInput,
      targetText,
      isNativeInverse,
      currentCard.acceptedTranslations,
      learningPace
    );

    // Registro asíncrono en backend para trazabilidad y analítica de errores fonéticos
    const isPersistedCard =
      Boolean(currentCard.id) &&
      !currentCard.id.startsWith('fc-') &&
      !currentCard.id.startsWith('card-');

    audioApiService
      .verifyDictation({
        userInput,
        expectedText: targetText,
        acceptedTranslations: currentCard.acceptedTranslations,
        mode: dictationMode,
        direction: isNativeInverse ? 'NATIVE_INVERSE' : 'NORMAL',
        cardId: isPersistedCard ? currentCard.id : undefined,
      })
      .catch(() => {
        // En modo offline no interrumpe el flujo local
      });

    // Sincronización SM-2 de peso reducido (50%) en backend v1.2
    if (isPersistedCard) {
      const sm2Rating: ReviewRating = result.isCorrect
        ? dictationMode === 'BURST' || comboCount >= 2
          ? 'EASY'
          : 'GOOD'
        : 'AGAIN';

      flashcardApiService
        .rateCard(currentCard.id, sm2Rating, 'AUDIO_LAB')
        .then((updated) => {
          if (updated && updated.id) {
            useFlashcardStore.setState((state) => ({
              cards: state.cards.map((c) =>
                c.id === updated.id
                  ? {
                      ...c,
                      repetitionNumber: updated.repetitionNumber,
                      easeFactor: updated.easeFactor,
                      intervalDays: updated.intervalDays,
                      nextReviewAt: updated.nextReviewAt,
                      lastRating: updated.lastRating ?? sm2Rating,
                    }
                  : c
              ),
            }));
          }
        })
        .catch(() => {
          // Offline fallback silencioso
        });
    }

    if (result.isCorrect) {
      const newCombo = comboCount + 1;
      const basePoints =
        dictationMode === 'BURST' ? 150 : dictationMode === 'SENTENCE' ? 120 : 100;
      const points = basePoints * (1 + newCombo * 0.1);
      const newMaxCombo = Math.max(maxCombo, newCombo);

      set({
        comboCount: newCombo,
        maxCombo: newMaxCombo,
        totalScore: Math.round(totalScore + points),
        xpEarned:
          xpEarned +
          (dictationMode === 'BURST' ? 25 : dictationMode === 'SENTENCE' ? 20 : 15),
        lastResult: result,
      });
    } else {
      set({
        comboCount: 0,
        lastResult: result,
      });
    }

    return result;
  },

  nextCard: () => {
    const { sessionCards, currentCardIndex } = get();
    if (currentCardIndex + 1 < sessionCards.length) {
      set({
        currentCardIndex: currentCardIndex + 1,
        lastResult: null,
      });
      return true;
    }
    return false;
  },

  setDictationMode: (mode) => {
    set({ dictationMode: mode });
  },

  setDictationDirection: (direction) => {
    set({ dictationDirection: direction });
  },

  resetSession: () => {
    set({
      currentCardIndex: 0,
      sessionCards: [],
      comboCount: 0,
      maxCombo: 0,
      totalScore: 0,
      xpEarned: 0,
      lastResult: null,
    });
  },
}));
