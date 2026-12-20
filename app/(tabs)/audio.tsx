import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  Alert,
  RefreshControl,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import {
  Headphones,
  Volume2,
  Zap,
  Flame,
  Trophy,
  Play,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Sparkles,
  ArrowRight,
  X,
  Clock,
  Repeat,
  Type,
  FileText,
  Gauge,
  ChevronDown,
} from 'lucide-react-native';
import * as Speech from 'expo-speech';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, SPACING, SHADOWS } from '../../src/constants/theme';
import { formatPace } from '../../src/constants/labels';
import { Header } from '../../src/components/common/Header';
import { NoLivesModal } from '../../src/components/modal/NoLivesModal';
import { useAudioLabStore } from '../../src/store/useAudioLabStore';
import { useUserStore } from '../../src/store/useUserStore';
import { useFlashcardStore } from '../../src/store/useFlashcardStore';
import { AdaptiveDictationInput } from '../../src/components/audio/AdaptiveDictationInput';
import {
  AudioSourceModal,
  AudioSourceSelection,
} from '../../src/components/audio/AudioSourceModal';
import { DictationDirection, Flashcard } from '../../src/types';
import { INITIAL_FLASHCARDS } from '../../src/data/mockData';
import { AudioService, VoiceGender } from '../../src/services/audioService';
import { flashcardApiService } from '../../src/services/api/flashcardApiService';

export default function AudioLabScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    source?: string;
    subCategories?: string;
    customDeckId?: string;
    label?: string;
  }>();
  const { profile, addXP, loseLife, registerDailyActivity, lives } = useUserStore();
  const { cards } = useFlashcardStore();
  const [showNoLivesModal, setShowNoLivesModal] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Mismas cantidades de lote que Mazo 3D (SLOW: 10, MEDIUM: 15, FAST: 20)
  const batchLimit =
    profile.learningPace === 'SLOW' ? 10 : profile.learningPace === 'FAST' ? 20 : 15;

  const [sourceSelection, setSourceSelection] = useState<AudioSourceSelection>({
    kind: 'SMART_DUE',
    label: 'Lote inteligente hoy',
  });
  const [showSourceModal, setShowSourceModal] = useState(false);
  const [loadingBatch, setLoadingBatch] = useState(false);
  const [remainingCount, setRemainingCount] = useState(0);
  const practicedIdsRef = useRef<string[]>([]);

  useEffect(() => {
    if (params.source === 'CUSTOM_DECK' && params.customDeckId) {
      setSourceSelection({
        kind: 'CUSTOM_DECK',
        customDeckId: String(params.customDeckId),
        label: params.label ? String(params.label) : 'Mazo personalizado',
      });
      practicedIdsRef.current = [];
    } else if (params.source === 'TOPICS' && params.subCategories) {
      const subs = String(params.subCategories)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (subs.length > 0) {
        setSourceSelection({
          kind: 'TOPICS',
          subCategories: subs,
          cefrLevel: 'ALL',
          label: params.label ? String(params.label) : subs.length === 1 ? subs[0] : `${subs.length} temas`,
        });
        practicedIdsRef.current = [];
      }
    }
  }, [params.source, params.subCategories, params.customDeckId, params.label]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.allSettled([
        useUserStore.getState().syncWithBackend(),
        useFlashcardStore.getState().fetchCardsFromApi(),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, []);
  const [selectedSpeed, setSelectedSpeed] = useState<number>(profile.learningPace === 'SLOW' ? 0.75 : 1.0);
  const FREE_SPEEDS = [0.75, 1.0, 1.25];
  const {
    currentCardIndex,
    sessionCards,
    comboCount,
    maxCombo,
    totalScore,
    xpEarned,
    lastResult,
    dictationMode,
    dictationDirection,
    startSession,
    evaluateInput,
    nextCard,
    setDictationMode,
    setDictationDirection,
    resetSession,
  } = useAudioLabStore();

  const [isPlaying, setIsPlaying] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [currentTextValue, setCurrentTextValue] = useState('');
  const currentTextValueRef = useRef('');
  useEffect(() => {
    currentTextValueRef.current = currentTextValue;
  }, [currentTextValue]);
  const [isSpeakingAudio, setIsSpeakingAudio] = useState(false);
  const [burstTimeLeft, setBurstTimeLeft] = useState(15);
  const [selectedBurstOption, setSelectedBurstOption] = useState<string | null>(null);
  const burstAdvanceTimerRef = useRef<any>(null);
  const nextAudioTimerRef = useRef<any>(null);

  const clearPendingAudioTimers = () => {
    if (burstAdvanceTimerRef.current) {
      clearTimeout(burstAdvanceTimerRef.current);
      burstAdvanceTimerRef.current = null;
    }
    if (nextAudioTimerRef.current) {
      clearTimeout(nextAudioTimerRef.current);
      nextAudioTimerRef.current = null;
    }
  };

  const activeCard = sessionCards[currentCardIndex] || cards[0] || INITIAL_FLASHCARDS[0];

  // 4 opciones para modo Ráfaga con Selección Múltiple (Ritmo Lento y Medio)
  const burstOptions = useMemo(() => {
    if (!activeCard || dictationMode !== 'BURST') return [];

    const isNativeInverse = dictationDirection === 'NATIVE_INVERSE';
    const correctAnswer = isNativeInverse
      ? (activeCard.primaryTranslation || activeCard.nativeTranslation)
      : activeCard.targetWord;
    const otherCards = cards.filter(c => c.id !== activeCard.id);
    const shuffledOthers = [...otherCards].sort(() => 0.5 - Math.random());
    const distractors = shuffledOthers
      .slice(0, 3)
      .map(c => (isNativeInverse ? (c.primaryTranslation || c.nativeTranslation) : c.targetWord));

    // Fallbacks si hay pocas tarjetas
    const fallbackDistractors = isNativeInverse
      ? ['Explorar', 'Viaje', 'Desafío', 'Descubrir', 'Perspicacia']
      : ['explore', 'journey', 'challenge', 'discover', 'insight'];

    while (distractors.length < 3) {
      const fb = fallbackDistractors.find(w => w !== correctAnswer && !distractors.includes(w));
      if (fb) distractors.push(fb);
      else distractors.push(isNativeInverse ? `opción-${distractors.length}` : `word-${distractors.length}`);
    }

    return [correctAnswer, ...distractors].sort(() => 0.5 - Math.random());
  }, [activeCard?.id, dictationMode, dictationDirection, currentCardIndex]);

  // Temporizador para el modo Ráfaga (BURST)
  useEffect(() => {
    let timer: any = null;
    if (isPlaying && dictationMode === 'BURST' && !lastResult) {
      setBurstTimeLeft(15);
      timer = setInterval(() => {
        setBurstTimeLeft(prev => {
          if (prev <= 1) {
            clearInterval(timer);
            // Tiempo agotado en modo ráfaga: evaluar lo que el usuario haya alcanzado a escribir
            handleSubmitEvaluation(currentTextValueRef.current || 'timeout');
            // En ritmos Lento y Medio de selección múltiple, auto-avanzar tras 1.2s para no quedar atrapado
            if (profile.learningPace === 'SLOW' || profile.learningPace === 'MEDIUM') {
              if (burstAdvanceTimerRef.current) clearTimeout(burstAdvanceTimerRef.current);
              burstAdvanceTimerRef.current = setTimeout(() => {
                handleNextWord();
              }, 1200);
            }
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isPlaying, dictationMode, currentCardIndex, lastResult, profile.learningPace]);

  const filterDeckForMode = (sourceDeck: Flashcard[], selectedMode: 'WORD' | 'SENTENCE' | 'BURST') => {
    if (selectedMode === 'WORD') {
      const wordsOnly = sourceDeck.filter(
        (c) =>
          c.cardType !== 'PHRASE' &&
          c.conceptCategory !== 'COLLOCATION_PHRASE' &&
          c.targetWord.trim().split(/\s+/).length <= 3
      );
      return wordsOnly.length > 0 ? wordsOnly : sourceDeck;
    }
    if (selectedMode === 'SENTENCE') {
      const withSentence = sourceDeck.filter(
        (c) => Boolean(c.contextSentence && c.contextSentence.trim().length > 0)
      );
      const sorted = [...(withSentence.length > 0 ? withSentence : sourceDeck)].sort(
        (a, b) => (b.cardType === 'PHRASE' ? 1 : 0) - (a.cardType === 'PHRASE' ? 1 : 0)
      );
      return sorted;
    }
    return sourceDeck;
  };

  const handleStartSession = async (
    selectedMode: 'WORD' | 'SENTENCE' | 'BURST' = dictationMode,
    selectedDirection: DictationDirection = dictationDirection,
    options?: { appendExclude?: boolean }
  ) => {
    if (lives.currentLives <= 0) {
      setShowNoLivesModal(true);
      return;
    }
    if (loadingBatch) return;
    clearPendingAudioTimers();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const excludeIds = options?.appendExclude ? practicedIdsRef.current : [];
    if (!options?.appendExclude) {
      practicedIdsRef.current = [];
    }

    const excludeSet = new Set(excludeIds);
    const cardTypeFilter =
      selectedMode === 'WORD' ? 'WORDS' : selectedMode === 'SENTENCE' ? 'ALL' : 'ALL';

    setLoadingBatch(true);
    let targetDeck: Flashcard[] = [];
    let nextRemaining = 0;

    try {
      if (
        sourceSelection.kind === 'SMART_DUE' ||
        sourceSelection.kind === 'TOPICS' ||
        sourceSelection.kind === 'CUSTOM_DECK'
      ) {
        try {
          const res = await flashcardApiService.getPaginatedDue({
            limit: batchLimit,
            cardTypeFilter,
            subCategories:
              sourceSelection.kind === 'TOPICS' ? sourceSelection.subCategories : undefined,
            customDeckId:
              sourceSelection.kind === 'CUSTOM_DECK' ? sourceSelection.customDeckId : undefined,
            onlyDue: sourceSelection.kind === 'SMART_DUE',
            excludeIds,
          });
          let fetched = res.cards || [];
          // Si no hay pendientes hoy en SMART_DUE en el primer bloque, permitir práctica general paginada
          if (fetched.length === 0 && sourceSelection.kind === 'SMART_DUE' && excludeIds.length === 0) {
            const fallbackRes = await flashcardApiService.getPaginatedDue({
              limit: batchLimit,
              cardTypeFilter,
              onlyDue: false,
            });
            fetched = fallbackRes.cards || [];
            nextRemaining =
              fallbackRes.remaining_after_session ??
              Math.max(0, (fallbackRes.total_due ?? 0) - fetched.length);
          } else {
            nextRemaining =
              res.remaining_after_session ?? Math.max(0, (res.total_due ?? 0) - fetched.length);
          }
          targetDeck = filterDeckForMode(fetched, selectedMode);
        } catch {
          // Offline fallback
          let localPool = cards.filter((c) => !excludeSet.has(c.id));
          if (sourceSelection.kind === 'TOPICS') {
            const subs = new Set(sourceSelection.subCategories);
            localPool = localPool.filter((c) => subs.has(c.subCategory || 'General'));
          }
          localPool = filterDeckForMode(localPool, selectedMode);
          targetDeck = localPool.slice(0, batchLimit);
          nextRemaining = Math.max(0, localPool.length - targetDeck.length);
        }
      } else {
        // Modos locales rápidos: HARD | FAVORITES | LENS
        let localPool = cards.filter((c) => !excludeSet.has(c.id));
        if (sourceSelection.kind === 'HARD') {
          localPool = localPool.filter(
            (c) =>
              (c.easeFactor !== undefined && c.easeFactor < 2.1) ||
              c.lastRating === 'AGAIN' ||
              c.lastRating === 'HARD'
          );
        } else if (sourceSelection.kind === 'FAVORITES') {
          localPool = localPool.filter((c) => Boolean(c.isFavorite));
        } else if (sourceSelection.kind === 'LENS') {
          localPool = localPool.filter((c) => c.createdVia === 'CAMERA');
        }
        localPool = filterDeckForMode(localPool, selectedMode);
        targetDeck = localPool.slice(0, batchLimit);
        nextRemaining = Math.max(0, localPool.length - targetDeck.length);
      }

      if (targetDeck.length === 0) {
        const fallbackLocal = filterDeckForMode(
          cards.filter((c) => !excludeSet.has(c.id)),
          selectedMode
        );
        targetDeck = fallbackLocal.slice(0, batchLimit);
        nextRemaining = Math.max(0, fallbackLocal.length - targetDeck.length);
      }

      practicedIdsRef.current = Array.from(
        new Set([...practicedIdsRef.current, ...targetDeck.map((c) => c.id)])
      );
      setRemainingCount(nextRemaining);

      startSession(targetDeck, selectedMode, selectedDirection);
      setIsPlaying(true);
      setIsCompleted(false);
      setCurrentTextValue('');
      setSelectedBurstOption(null);

      if (targetDeck.length > 0) {
        nextAudioTimerRef.current = setTimeout(() => {
          playTargetAudio(targetDeck[0], selectedMode, selectedDirection);
        }, 400);
      }
    } finally {
      setLoadingBatch(false);
    }
  };

  const handleExitSession = () => {
    clearPendingAudioTimers();
    Speech.stop();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    practicedIdsRef.current = [];
    setRemainingCount(0);
    resetSession();
    setIsPlaying(false);
    setIsCompleted(false);
    setSelectedBurstOption(null);
  };

  useEffect(() => {
    return () => {
      clearPendingAudioTimers();
      Speech.stop();
    };
  }, []);

  const playTargetAudio = (
    card = activeCard,
    mode = dictationMode,
    direction = dictationDirection,
    genderOverride?: VoiceGender
  ) => {
    if (!card) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setIsSpeakingAudio(true);

    let textToSpeak = '';
    let language = 'en-US';

    if (direction === 'NORMAL') {
      // Dictado Normal: Audio en Inglés
      textToSpeak = mode === 'SENTENCE' ? card.contextSentence : card.targetWord;
      language = 'en-US';
    } else if (direction === 'INVERSE') {
      // Dictado Inverso Clásico: Audio en Español
      if (mode === 'SENTENCE') {
        textToSpeak = card.contextTranslation || card.nativeTranslation;
      } else {
        textToSpeak = card.nativeTranslation;
      }
      language = 'es-ES';
    } else {
      // Dictado Inverso Nativo: Audio en INGLÉS (para validar traducción en Español)
      textToSpeak = mode === 'SENTENCE' ? card.contextSentence : card.targetWord;
      language = 'en-US';
    }

    // Usar la velocidad elegida por el usuario (0.75x / 1.0x / 1.25x)
    const rate = selectedSpeed;

    Speech.stop();
    Speech.speak(textToSpeak, {
      language,
      rate,
      pitch: 1.0,
      onDone: () => setIsSpeakingAudio(false),
      onError: () => setIsSpeakingAudio(false),
    });
  };

  const handleSubmitEvaluation = (text: string): boolean => {
    if (!text.trim() && dictationMode !== 'BURST') return false;

    const result = evaluateInput(text);
    if (result.isCorrect) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      addXP(dictationMode === 'BURST' ? 25 : dictationMode === 'SENTENCE' ? 20 : 15);
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      // En modo Lento (SLOW) protegemos al principiante sin quitar vidas
      if (profile.learningPace !== 'SLOW') {
        const hasLivesRemaining = loseLife();
        if (!hasLivesRemaining) {
          setShowNoLivesModal(true);
        }
      }
    }
    return result.isCorrect;
  };

  const handleSelectBurstOption = (option: string) => {
    if (lastResult) return;
    setSelectedBurstOption(option);
    const wasCorrect = handleSubmitEvaluation(option);

    // En Modo Ráfaga: 800ms si acierta, 1800ms si falla para que alcance a leer la corrección
    if (burstAdvanceTimerRef.current) clearTimeout(burstAdvanceTimerRef.current);
    burstAdvanceTimerRef.current = setTimeout(() => {
      handleNextWord();
    }, wasCorrect ? 800 : 1800);
  };

  const handleNextWord = () => {
    clearPendingAudioTimers();
    if (lives.currentLives <= 0) {
      setShowNoLivesModal(true);
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCurrentTextValue('');
    setSelectedBurstOption(null);

    const hasMore = nextCard();
    if (hasMore) {
      nextAudioTimerRef.current = setTimeout(() => {
        const latestState = useAudioLabStore.getState();
        const nextCardObj = latestState.sessionCards[latestState.currentCardIndex];
        if (nextCardObj) {
          playTargetAudio(nextCardObj);
        }
      }, 300);
    } else {
      // Completó la sesión completa de AudioLab: registrar actividad diaria para la racha
      registerDailyActivity('AUDIO_SECTION');
      setIsCompleted(true);
    }
  };

  // ¿El modo Ráfaga usa selección múltiple? Sí para SLOW y MEDIUM; No para FAST
  const isBurstMultipleChoice =
    dictationMode === 'BURST' &&
    (profile.learningPace === 'SLOW' || profile.learningPace === 'MEDIUM');

  // ¿Modo Ráfaga rápido con escritura manual?
  const isBurstFast =
    dictationMode === 'BURST' && profile.learningPace === 'FAST';

  return (
    <View style={styles.container}>
      <Header />

      {!isPlaying && !isCompleted ? (
        // 1. PANTALLA DE BIENVENIDA Y SELECCIÓN DE MODALIDAD
        <ScrollView
          contentContainerStyle={[
            styles.introContent,
            { paddingBottom: Math.max(insets.bottom + 60, 80) },
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor="#E8B400"
              colors={['#E8B400', '#1C1B1B']}
            />
          }
        >
          <View style={styles.heroCard}>
            <View style={styles.headphonesCircle}>
              <Headphones size={36} color="#765A00" />
            </View>
            <Text style={styles.heroTitle}>Laboratorio de Audio</Text>
            <Text style={styles.heroSubtitle}>
              Elige tu objetivo de entrenamiento y practica con dictado real.
            </Text>

            <View style={styles.paceIndicator}>
              <Text style={styles.paceIndicatorLabel}>
                Ritmo activo: <Text style={styles.paceIndicatorValue}>{formatPace(profile.learningPace)}</Text>
              </Text>
              <Text style={styles.paceDescText}>
                {profile.learningPace === 'SLOW'
                  ? '🐢 Suave: Más guía visual y selección múltiple en Ráfaga.'
                  : profile.learningPace === 'MEDIUM'
                  ? '⚖️ Equilibrado: Pistas exactas y selección múltiple en Ráfaga.'
                  : '⚡ Intensivo: Dictado abierto y reto rápido en Ráfaga.'}
              </Text>
            </View>
          </View>

          {/* 3 Modos Claros Orientados al Objetivo */}
          <View style={styles.modeSelectorCard}>
            <Text style={styles.modeSelectorTitle}>¿QUÉ QUIERES ENTRENAR HOY?</Text>

            <View style={styles.goalCardsList}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  Haptics.selectionAsync();
                  setDictationDirection('NORMAL');
                  if (dictationMode === 'BURST') setDictationMode('WORD');
                }}
                style={[
                  styles.goalCard,
                  dictationMode !== 'BURST' && dictationDirection === 'NORMAL' && styles.goalCardActive,
                ]}
              >
                <Headphones size={18} color="#765A00" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.goalCardTitle}>Oído en Inglés</Text>
                  <Text style={styles.goalCardDesc}>Escuchas en inglés y escribes lo que oyes</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  Haptics.selectionAsync();
                  setDictationDirection('INVERSE');
                  if (dictationMode === 'BURST') setDictationMode('WORD');
                }}
                style={[
                  styles.goalCard,
                  dictationMode !== 'BURST' && dictationDirection === 'INVERSE' && styles.goalCardActive,
                ]}
              >
                <Repeat size={18} color="#765A00" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.goalCardTitle}>Piensa en Inglés</Text>
                  <Text style={styles.goalCardDesc}>Escuchas en español y respondes en inglés</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  Haptics.selectionAsync();
                  setDictationDirection('NATIVE_INVERSE');
                  if (dictationMode === 'BURST') setDictationMode('WORD');
                }}
                style={[
                  styles.goalCard,
                  dictationMode !== 'BURST' && dictationDirection === 'NATIVE_INVERSE' && styles.goalCardActive,
                ]}
              >
                <Sparkles size={18} color="#765A00" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.goalCardTitle}>Dictado Inverso Nativo</Text>
                  <Text style={styles.goalCardDesc}>Escuchas en inglés y escribes en español</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  Haptics.selectionAsync();
                  setDictationMode('BURST');
                }}
                style={[
                  styles.goalCard,
                  dictationMode === 'BURST' && styles.goalCardActive,
                ]}
              >
                <Zap size={18} color="#765A00" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.goalCardTitle}>Desafío Ráfaga (15s)</Text>
                  <Text style={styles.goalCardDesc}>Responde rápido a contrarreloj y suma combos</Text>
                </View>
              </TouchableOpacity>
            </View>

            {dictationMode !== 'BURST' && (
              <View style={[styles.modeTabs, { marginTop: 12 }]}>
                <TouchableOpacity
                  accessibilityRole="tab"
                  accessibilityState={{ selected: dictationMode === 'WORD' }}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setDictationMode('WORD');
                  }}
                  style={[styles.modeTab, dictationMode === 'WORD' && styles.modeTabActive]}
                >
                  <Type size={14} color={dictationMode === 'WORD' ? '#1C1B1B' : '#5E5E5E'} />
                  <Text style={[styles.modeTabText, dictationMode === 'WORD' && styles.modeTabTextActive]}>
                    Palabras
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  accessibilityRole="tab"
                  accessibilityState={{ selected: dictationMode === 'SENTENCE' }}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setDictationMode('SENTENCE');
                  }}
                  style={[styles.modeTab, dictationMode === 'SENTENCE' && styles.modeTabActive]}
                >
                  <FileText size={14} color={dictationMode === 'SENTENCE' ? '#1C1B1B' : '#5E5E5E'} />
                  <Text style={[styles.modeTabText, dictationMode === 'SENTENCE' && styles.modeTabTextActive]}>
                    Oraciones
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Pill compacto y opcional de origen de tarjetas */}
          <TouchableOpacity
            activeOpacity={0.82}
            onPress={() => {
              Haptics.selectionAsync();
              setShowSourceModal(true);
            }}
            style={styles.originPillBtn}
            accessibilityRole="button"
            accessibilityLabel="Cambiar origen de tarjetas para Audio Lab"
          >
            <Text style={styles.originPillLabel} numberOfLines={1}>
              Origen:{' '}
              <Text style={styles.originPillValue}>
                {sourceSelection.label} ({batchLimit})
              </Text>
            </Text>
            <View style={styles.originPillAction}>
              <Text style={styles.originPillActionText}>Cambiar</Text>
              <ChevronDown size={13} color="#765A00" />
            </View>
          </TouchableOpacity>

          {/* Botón Iniciar Sesión de Alto Impacto */}
          <TouchableOpacity
            activeOpacity={0.85}
            disabled={loadingBatch}
            onPress={() => handleStartSession(dictationMode, dictationDirection)}
            style={[styles.startSessionBtn, loadingBatch && { opacity: 0.7 }]}
          >
            <View style={styles.startIconCircle}>
              <Play size={18} color="#1C1B1B" fill="#1C1B1B" />
            </View>
            <View style={styles.startBtnTextBox}>
              <Text style={styles.startSessionBtnTitle}>
                {loadingBatch ? 'PREPARANDO BLOQUE...' : 'COMENZAR ENTRENAMIENTO'}
              </Text>
              <Text style={styles.startSessionBtnSubtitle}>
                {dictationMode === 'BURST'
                  ? `⚡ Ráfaga 15s • Hasta ${batchLimit} tarjetas`
                  : dictationDirection === 'INVERSE'
                  ? `Piensa en Inglés • ${dictationMode === 'WORD' ? 'Palabras' : 'Oraciones'}`
                  : dictationDirection === 'NATIVE_INVERSE'
                  ? `Inverso Nativo • ${dictationMode === 'WORD' ? 'Palabras' : 'Oraciones'}`
                  : `Oído en Inglés • ${dictationMode === 'WORD' ? 'Palabras' : 'Oraciones'}`}
              </Text>
            </View>
          </TouchableOpacity>

          <Text style={styles.sm2WeightNote}>
            Refuerza SM-2 con peso suave (50%) • Bloques de {batchLimit} según tu ritmo
          </Text>
        </ScrollView>
      ) : isPlaying && !isCompleted ? (
        // 2. PANTALLA DE SESIÓN ACTIVA
        <ScrollView
          contentContainerStyle={[
            styles.sessionContent,
            {
              paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 24 : 12) + SPACING.sm,
              paddingBottom: Math.max(insets.bottom + 40, 60),
            },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Header de la Sesión */}
          <View style={styles.sessionHeader}>
            <TouchableOpacity
              onPress={handleExitSession}
              style={styles.exitBtn}
              accessibilityRole="button"
              accessibilityLabel="Salir de la sesión de audio"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <X size={20} color="#5E5E5E" />
            </TouchableOpacity>

            <View style={styles.progressCounter}>
              <Text style={styles.progressCounterText}>
                {currentCardIndex + 1} / {sessionCards.length || 1}
              </Text>
            </View>

            <View style={styles.comboBadge}>
              <Flame size={16} color="#E8B400" fill={comboCount > 0 ? '#E8B400' : 'transparent'} />
              <Text style={styles.comboBadgeText}>{comboCount}x</Text>
            </View>
          </View>

          {/* Badge Indicador de Modalidad y Dirección */}
          <View style={styles.sessionTypePillRow}>
            <View style={styles.directionBadge}>
              <Text style={styles.directionBadgeText}>
                {dictationDirection === 'NORMAL'
                  ? '🎧 DIRECTO (EN➔EN)'
                  : dictationDirection === 'INVERSE'
                  ? '🔄 INVERSO (ES➔EN)'
                  : '✨ INV. NATIVO (EN➔ES)'}
              </Text>
            </View>
            <View style={styles.modeBadge}>
              <Text style={styles.modeBadgeText}>
                {dictationMode === 'WORD' ? 'PALABRAS' : dictationMode === 'SENTENCE' ? 'ORACIONES' : 'RÁFAGA'}
              </Text>
            </View>
          </View>
          <Text style={styles.sessionOriginCaption} numberOfLines={1}>
            {sourceSelection.label} • SM-2 peso suave (50%)
          </Text>

          {/* Temporizador para Modo Ráfaga (BURST) */}
          {dictationMode === 'BURST' && (
            <View style={styles.burstTimerBar}>
              <Clock size={16} color={burstTimeLeft <= 5 ? '#EF4444' : '#E8B400'} />
              <Text style={[styles.burstTimerText, burstTimeLeft <= 5 && styles.burstTimerTextDanger]}>
                Tiempo restante: {burstTimeLeft}s
              </Text>
            </View>
          )}

          {/* Botón Reproducir Audio */}
          <View style={styles.audioPlayCard}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => playTargetAudio()}
              style={[styles.audioSpeakerBtn, isSpeakingAudio && styles.audioSpeakerBtnActive]}
              accessibilityRole="button"
              accessibilityLabel="Reproducir audio nativo"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Volume2 size={36} color="#1C1B1B" />
            </TouchableOpacity>

            <Text style={styles.audioPromptText}>
              {isSpeakingAudio
                ? dictationDirection === 'INVERSE'
                  ? 'Escuchando audio en español...'
                  : 'Escuchando audio nativo en inglés...'
                : 'Toca para volver a escuchar'}
            </Text>

            {/* Selector de Velocidad Gratuita */}
            <View style={styles.speedSelectorContainer}>
              <View style={styles.speedHeaderRow}>
                <Gauge size={13} color="#765A00" />
                <Text style={styles.speedSelectorTitle}>VELOCIDAD</Text>
              </View>
              <View style={styles.speedChipsRow}>
                {FREE_SPEEDS.map((spd) => {
                  const isSelected = selectedSpeed === spd;
                  return (
                    <TouchableOpacity
                      key={spd}
                      activeOpacity={0.75}
                      onPress={() => {
                        Haptics.selectionAsync();
                        setSelectedSpeed(spd);
                      }}
                      style={[styles.speedChip, isSelected && styles.speedChipSelected]}
                      accessibilityLabel={`Velocidad ${spd}x`}
                    >
                      <Text style={[styles.speedChipText, isSelected && styles.speedChipTextSelected]}>
                        {spd}x
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* En modo inverso clásico, mostrar la pista contextual en español */}
            {dictationDirection === 'INVERSE' && activeCard && (
              <View style={styles.inversePromptCard}>
                <Text style={styles.inversePromptLabel}>Pista en Español:</Text>
                <Text style={styles.inversePromptText}>
                  {dictationMode === 'SENTENCE'
                    ? activeCard.contextTranslation || activeCard.nativeTranslation
                    : activeCard.nativeTranslation}
                </Text>
              </View>
            )}

            {/* En modo inverso nativo, indicar la consigna */}
            {dictationDirection === 'NATIVE_INVERSE' && activeCard && (
              <View style={styles.inversePromptCard}>
                <Text style={styles.inversePromptLabel}>Consigna:</Text>
                <Text style={styles.inversePromptText}>
                  Escucha la pronunciación en inglés y escribe la traducción en español.
                </Text>
              </View>
            )}
          </View>

          {/* CASO A: MODO RÁFAGA CON SELECCIÓN MÚLTIPLE (LENTO Y MEDIO) */}
          {isBurstMultipleChoice ? (
            <View style={styles.multipleChoiceContainer}>
              <Text style={styles.multipleChoiceTitle}>
                {dictationDirection === 'NORMAL'
                  ? 'Selecciona la palabra en inglés que escuchaste:'
                  : dictationDirection === 'INVERSE'
                  ? 'Selecciona la traducción en inglés correcta:'
                  : 'Selecciona la traducción en español correcta:'}
              </Text>

              {(() => {
                const hasLongOption = burstOptions.some(opt => opt.length > 15);
                return (
                  <View style={[styles.multipleChoiceGrid, hasLongOption && { flexDirection: 'column' }]}>
                    {burstOptions.map((opt, idx) => {
                      const isSelected = selectedBurstOption === opt;
                      const isCorrect =
                        dictationDirection === 'NATIVE_INVERSE'
                          ? opt === (activeCard.primaryTranslation || activeCard.nativeTranslation)
                          : opt === activeCard.targetWord;

                      let btnStyle: any = [styles.mcOptionBtn, hasLongOption && styles.mcOptionBtnFull];
                      let textStyle: any = [styles.mcOptionText, hasLongOption && styles.mcOptionTextFull];

                      if (lastResult) {
                        if (isCorrect) {
                          btnStyle.push(styles.mcOptionCorrect);
                          textStyle.push(styles.mcOptionTextCorrect);
                        } else if (isSelected) {
                          btnStyle.push(styles.mcOptionWrong);
                          textStyle.push(styles.mcOptionTextWrong);
                        }
                      }

                      return (
                        <TouchableOpacity
                          key={idx}
                          activeOpacity={0.8}
                          disabled={!!lastResult}
                          onPress={() => handleSelectBurstOption(opt)}
                          style={btnStyle}
                        >
                          <Text style={textStyle}>{opt}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                );
              })()}
            </View>
          ) : (
            /* CASO B: ENTRADA ADAPTATIVA DE DICTADO (PALABRAS, ORACIONES Y RÁFAGA RÁPIDO) */
            activeCard && (
              <AdaptiveDictationInput
                learningPace={profile.learningPace}
                targetText={
                  dictationDirection === 'NATIVE_INVERSE'
                    ? dictationMode === 'SENTENCE'
                      ? (activeCard.contextTranslation || activeCard.nativeTranslation)
                      : (activeCard.primaryTranslation || activeCard.nativeTranslation)
                    : dictationMode === 'SENTENCE'
                    ? activeCard.contextSentence
                    : activeCard.targetWord
                }
                acceptedTranslations={dictationDirection === 'NATIVE_INVERSE' ? activeCard.acceptedTranslations : undefined}
                minInputLength={dictationDirection === 'NATIVE_INVERSE' ? activeCard.minInputLength : undefined}
                isSentenceMode={dictationMode === 'SENTENCE'}
                onInputChange={setCurrentTextValue}
                onSubmit={handleSubmitEvaluation}
                diffs={lastResult?.diffs}
                disabled={!!lastResult}
              />
            )
          )}

          {/* Feedback de la Evaluación */}
          {lastResult && (
            <TouchableOpacity
              activeOpacity={isBurstMultipleChoice ? 0.88 : 1}
              onPress={isBurstMultipleChoice ? handleNextWord : undefined}
              style={[
                styles.feedbackBox,
                lastResult.isCorrect ? styles.feedbackBoxCorrect : styles.feedbackBoxWrong,
              ]}
            >
              <View style={styles.feedbackTitleRow}>
                {lastResult.isCorrect ? (
                  <CheckCircle2 size={20} color="#16A34A" />
                ) : (
                  <XCircle size={20} color="#EF4444" />
                )}
                <Text
                  style={[
                    styles.feedbackTitle,
                    lastResult.isCorrect ? styles.feedbackTitleCorrect : styles.feedbackTitleWrong,
                  ]}
                >
                  {lastResult.isCorrect ? '¡Excelente Precisión!' : 'Sigue Practicando'}
                </Text>
              </View>

              <Text style={styles.feedbackSubtitle}>{lastResult.feedback}</Text>

              {!lastResult.isCorrect && activeCard && (
                <View style={styles.correctionBox}>
                  <Text style={styles.correctionLabel}>
                    {dictationDirection === 'NATIVE_INVERSE'
                      ? 'Traducción Correcta en Español:'
                      : 'Respuesta Correcta en Inglés:'}
                  </Text>
                  <Text style={styles.correctionText}>
                    {dictationDirection === 'NATIVE_INVERSE'
                      ? dictationMode === 'SENTENCE'
                        ? (activeCard.contextTranslation || activeCard.nativeTranslation)
                        : activeCard.nativeTranslation
                      : dictationMode === 'SENTENCE'
                      ? activeCard.contextSentence
                      : activeCard.targetWord}
                  </Text>
                  <Text style={styles.correctionTranslation}>
                    {dictationDirection === 'NATIVE_INVERSE'
                      ? `Audio en inglés: "${dictationMode === 'SENTENCE' ? activeCard.contextSentence : activeCard.targetWord}"`
                      : activeCard.nativeTranslation}
                  </Text>
                </View>
              )}

              {isBurstMultipleChoice && (
                <Text style={{ textAlign: 'center', marginTop: 8, fontSize: 12, fontWeight: '700', color: '#765A00' }}>
                  Avanzando automáticamente... (o toca aquí para continuar ➔)
                </Text>
              )}
            </TouchableOpacity>
          )}

          {/* Botones de Acción */}
          {!lastResult ? (
            !isBurstMultipleChoice && (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => handleSubmitEvaluation(currentTextValue)}
                style={[styles.verifyBtn, isBurstFast && styles.thumbZoneBtn]}
                accessibilityRole="button"
                accessibilityLabel="Verificar respuesta ingresada"
              >
                <Text style={styles.verifyBtnText}>VERIFICAR RESPUESTA</Text>
              </TouchableOpacity>
            )
          ) : (
            !isBurstMultipleChoice && (
              <TouchableOpacity
                onPress={handleNextWord}
                style={[styles.nextWordBtn, isBurstFast && styles.thumbZoneBtn]}
                accessibilityRole="button"
                accessibilityLabel="Continuar a la siguiente palabra"
              >
                <Text style={styles.nextWordBtnText}>CONTINUAR</Text>
                <ArrowRight size={18} color="#1C1B1B" />
              </TouchableOpacity>
            )
          )}
        </ScrollView>
      ) : (
        // 3. PANTALLA DE RESULTADOS
        <ScrollView
          contentContainerStyle={[
            styles.resultContent,
            {
              paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 24 : 12) + SPACING.sm,
              paddingBottom: Math.max(insets.bottom + 40, 60),
            },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.resultCard}>
            <Trophy size={56} color="#E8B400" />
            <Text style={styles.resultTitle}>¡Sesión Completada!</Text>
            <Text style={styles.resultSubtitle}>
              Excelente entrenamiento en{' '}
              {dictationDirection === 'NORMAL'
                ? 'Oído en Inglés'
                : dictationDirection === 'NATIVE_INVERSE'
                ? 'Dictado Inverso Nativo'
                : 'Piensa en Inglés'}{' '}
              ({dictationMode}).
            </Text>

            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Zap size={22} color="#E8B400" />
                <Text style={styles.statValue}>+{xpEarned} XP</Text>
                <Text style={styles.statLabel}>Ganados</Text>
              </View>

              <View style={styles.statBox}>
                <Flame size={22} color="#E8B400" fill="#E8B400" />
                <Text style={styles.statValue}>{maxCombo}x</Text>
                <Text style={styles.statLabel}>Max Combo</Text>
              </View>

              <View style={styles.statBox}>
                <Sparkles size={22} color="#16A34A" />
                <Text style={styles.statValue}>{totalScore}</Text>
                <Text style={styles.statLabel}>Puntaje</Text>
              </View>
            </View>

            {remainingCount > 0 ? (
              <TouchableOpacity
                activeOpacity={0.85}
                disabled={loadingBatch}
                onPress={() =>
                  handleStartSession(dictationMode, dictationDirection, { appendExclude: true })
                }
                style={[styles.retrySessionBtn, loadingBatch && { opacity: 0.7 }]}
              >
                <Play size={16} color="#1C1B1B" fill="#1C1B1B" />
                <Text style={styles.retrySessionBtnText}>
                  {loadingBatch
                    ? 'CARGANDO BLOQUE...'
                    : `SIGUIENTE BLOQUE (+${remainingCount} EN RESERVA)`}
                </Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.allDoneBadge}>
                <CheckCircle2 size={16} color="#166534" />
                <Text style={styles.allDoneBadgeText}>Completaste todas las tarjetas de este origen</Text>
              </View>
            )}

            <TouchableOpacity
              onPress={handleExitSession}
              style={styles.exitMenuBtn}
              activeOpacity={0.8}
            >
              <RotateCcw size={16} color="#5E5E5E" />
              <Text style={styles.exitMenuBtnText}>SALIR / CAMBIAR MODO</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      )}

      {/* Modal selector de origen de tarjetas */}
      <AudioSourceModal
        visible={showSourceModal}
        currentSelection={sourceSelection}
        batchLimit={batchLimit}
        allCards={cards}
        dictationMode={dictationMode}
        onClose={() => setShowSourceModal(false)}
        onSelect={(selection) => {
          practicedIdsRef.current = [];
          setRemainingCount(0);
          setSourceSelection(selection);
        }}
      />

      {/* Modal de Vidas Agotadas */}
      <NoLivesModal
        visible={showNoLivesModal}
        onClose={() => setShowNoLivesModal(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FDF8F8',
  },
  introContent: {
    padding: SPACING.lg,
    paddingBottom: 100,
  },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: SPACING.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    marginBottom: SPACING.lg,
    ...SHADOWS.card,
  },
  headphonesCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#FFF8E1',
    borderWidth: 2,
    borderColor: '#E8B400',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  heroTitle: {
    color: '#1C1B1B',
    fontSize: 20,
    fontWeight: '900',
  },
  heroSubtitle: {
    color: '#5E5E5E',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  directionControlCard: {
    width: '100%',
    backgroundColor: '#FDF8F8',
    borderRadius: 18,
    padding: 12,
    marginTop: SPACING.md,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  directionControlTitle: {
    color: '#1C1B1B',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 8,
    textAlign: 'center',
  },
  directionTabs: {
    flexDirection: 'row',
    backgroundColor: '#EAE5E5',
    borderRadius: 12,
    padding: 3,
    gap: 4,
  },
  directionTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingVertical: 9,
    paddingHorizontal: 4,
    borderRadius: 9,
    gap: 4,
  },
  directionTabActive: {
    backgroundColor: '#E8B400',
  },
  directionTabText: {
    color: '#5E5E5E',
    fontSize: 11,
    fontWeight: '700',
  },
  directionTabTextActive: {
    color: '#1C1B1B',
    fontWeight: '900',
  },
  directionExplanation: {
    color: '#765A00',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 15,
  },
  paceIndicator: {
    backgroundColor: '#FFF8E1',
    borderRadius: 16,
    padding: 12,
    marginTop: SPACING.md,
    width: '100%',
    borderLeftWidth: 3,
    borderLeftColor: '#E8B400',
  },
  paceIndicatorLabel: {
    color: '#1C1B1B',
    fontSize: 13,
    fontWeight: '800',
  },
  paceIndicatorValue: {
    color: '#765A00',
  },
  paceDescText: {
    color: '#5E5E5E',
    fontSize: 11,
    marginTop: 4,
    lineHeight: 15,
  },
  modeSelectorCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    marginBottom: SPACING.lg,
    ...SHADOWS.card,
  },
  modeSelectorTitle: {
    color: '#1C1B1B',
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 10,
    letterSpacing: 0.5,
  },
  goalCardsList: {
    gap: 8,
  },
  goalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E0E0E0',
    backgroundColor: '#FDF8F8',
  },
  goalCardActive: {
    borderColor: '#1C1B1B',
    backgroundColor: '#FFF8E1',
  },
  goalCardTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#1C1B1B',
  },
  goalCardDesc: {
    fontSize: 11.5,
    color: '#5E5E5E',
    marginTop: 1,
  },
  modeTabs: {
    flexDirection: 'row',
    backgroundColor: '#F1EDEC',
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  modeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    paddingVertical: 10,
    borderRadius: 10,
  },
  modeTabActive: {
    backgroundColor: '#E8B400',
  },
  modeTabText: {
    color: '#5E5E5E',
    fontSize: 12,
    fontWeight: '700',
  },
  modeTabTextActive: {
    color: '#1C1B1B',
    fontWeight: '800',
  },
  startSessionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E8B400',
    borderRadius: 20,
    minHeight: 56,
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 12,
    ...SHADOWS.card,
  },
  startIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFF9E6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  startBtnTextBox: {
    alignItems: 'flex-start',
  },
  startSessionBtnTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#1C1B1B',
    letterSpacing: 0.5,
  },
  startSessionBtnSubtitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#503C00',
    marginTop: 2,
  },
  sessionContent: {
    padding: SPACING.lg,
    paddingBottom: 90,
  },
  sessionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  exitBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#F1EDEC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressCounter: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  progressCounterText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1C1B1B',
  },
  comboBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF8E1',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8B400',
    gap: 4,
  },
  comboBadgeText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#765A00',
  },
  sessionTypePillRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 8,
  },
  directionBadge: {
    backgroundColor: '#FFF8E1',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E8B400',
  },
  directionBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#765A00',
  },
  modeBadge: {
    backgroundColor: '#F1EDEC',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  modeBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#5E5E5E',
  },
  burstTimerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF8E1',
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8B400',
    marginBottom: SPACING.sm,
    gap: 6,
  },
  burstTimerText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#765A00',
  },
  burstTimerTextDanger: {
    color: '#EF4444',
  },
  audioPlayCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: SPACING.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    marginBottom: SPACING.md,
    ...SHADOWS.card,
  },
  audioSpeakerBtn: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#E8B400',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    ...SHADOWS.card,
  },
  audioSpeakerBtnActive: {
    backgroundColor: '#D4A400',
  },
  audioPromptText: {
    fontSize: 12,
    color: '#747878',
    fontWeight: '700',
  },
  voiceGenderContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 10,
    marginBottom: 4,
  },
  voiceGenderLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#765A00',
    letterSpacing: 0.6,
  },
  voiceGenderRow: {
    flexDirection: 'row',
    gap: 6,
  },
  voiceGenderChip: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  voiceGenderChipActive: {
    backgroundColor: '#FFF9E6',
    borderColor: '#E8B400',
  },
  voiceGenderText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#5E5E5E',
  },
  voiceGenderTextActive: {
    color: '#765A00',
    fontWeight: '800',
  },
  speedSelectorContainer: {
    marginTop: 14,
    width: '100%',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F0EAE1',
    alignItems: 'center',
  },
  speedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 8,
  },
  speedSelectorTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#765A00',
    letterSpacing: 0.6,
  },
  speedChipsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  speedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  speedChipSelected: {
    backgroundColor: '#FFF9E6',
    borderColor: '#E8B400',
  },
  speedChipLocked: {
    backgroundColor: '#F0F0F0',
    borderColor: '#D4D4D4',
    opacity: 0.75,
  },
  speedChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4A4A4A',
  },
  speedChipTextSelected: {
    color: '#765A00',
    fontWeight: '800',
  },
  speedChipTextLocked: {
    color: '#8A8A8A',
  },
  inversePromptCard: {
    backgroundColor: '#FFF8E1',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#E8B400',
    alignItems: 'center',
  },
  inversePromptLabel: {
    color: '#765A00',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  inversePromptText: {
    color: '#1C1B1B',
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
    textAlign: 'center',
  },
  multipleChoiceContainer: {
    marginVertical: SPACING.md,
  },
  multipleChoiceTitle: {
    color: '#1C1B1B',
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 12,
    textAlign: 'center',
  },
  multipleChoiceGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
  },
  mcOptionBtn: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E0E0E0',
    borderRadius: 16,
    minHeight: 56,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.card,
  },
  mcOptionBtnFull: {
    width: '100%',
    minHeight: 52,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  mcOptionText: {
    color: '#1C1B1B',
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
  },
  mcOptionTextFull: {
    fontSize: 14.5,
  },
  mcOptionCorrect: {
    backgroundColor: '#DCFCE7',
    borderColor: '#16A34A',
  },
  mcOptionTextCorrect: {
    color: '#16A34A',
  },
  mcOptionWrong: {
    backgroundColor: '#FEE2E2',
    borderColor: '#EF4444',
  },
  mcOptionTextWrong: {
    color: '#EF4444',
  },
  feedbackBox: {
    borderRadius: 16,
    padding: SPACING.md,
    marginVertical: SPACING.sm,
    borderWidth: 1.5,
  },
  feedbackBoxCorrect: {
    backgroundColor: '#DCFCE7',
    borderColor: '#16A34A',
  },
  feedbackBoxWrong: {
    backgroundColor: '#FEE2E2',
    borderColor: '#EF4444',
  },
  feedbackTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  feedbackTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  feedbackTitleCorrect: {
    color: '#16A34A',
  },
  feedbackTitleWrong: {
    color: '#EF4444',
  },
  feedbackSubtitle: {
    fontSize: 12,
    color: '#5E5E5E',
    marginTop: 4,
  },
  correctionBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 10,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  correctionLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#747878',
  },
  correctionText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1C1B1B',
    marginTop: 2,
  },
  correctionTranslation: {
    fontSize: 12,
    color: '#765A00',
    marginTop: 2,
  },
  verifyBtn: {
    backgroundColor: '#E8B400',
    borderRadius: 16,
    minHeight: 48,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.md,
    ...SHADOWS.card,
  },
  verifyBtnText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#1C1B1B',
    letterSpacing: 0.5,
  },
  nextWordBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E8B400',
    borderRadius: 16,
    minHeight: 48,
    paddingVertical: 14,
    marginTop: SPACING.md,
    gap: 6,
    ...SHADOWS.card,
  },
  nextWordBtnText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#1C1B1B',
    letterSpacing: 0.5,
  },
  thumbZoneBtn: {
    paddingVertical: 18,
    marginTop: SPACING.lg,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#C69200',
    backgroundColor: '#F5C518',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  resultContent: {
    padding: SPACING.lg,
    alignItems: 'center',
    justifyContent: 'center',
    flexGrow: 1,
  },
  resultCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: SPACING.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    ...SHADOWS.card,
  },
  resultTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#1C1B1B',
    marginTop: SPACING.md,
  },
  resultSubtitle: {
    fontSize: 13,
    color: '#5E5E5E',
    textAlign: 'center',
    marginTop: 6,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginVertical: SPACING.xl,
    gap: 10,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#FDF8F8',
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  statValue: {
    fontSize: 15,
    fontWeight: '900',
    color: '#1C1B1B',
    marginTop: 4,
  },
  statLabel: {
    fontSize: 10,
    color: '#747878',
    fontWeight: '700',
    marginTop: 2,
  },
  retrySessionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E8B400',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 20,
    width: '100%',
    gap: 8,
  },
  retrySessionBtnText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#1C1B1B',
  },
  originPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFDF5',
    borderWidth: 1,
    borderColor: '#FFE082',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 12,
    gap: 8,
  },
  originPillLabel: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#5E5E5E',
  },
  originPillValue: {
    fontWeight: '800',
    color: '#1C1B1B',
  },
  originPillAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#FFF8E1',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  originPillActionText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#765A00',
  },
  sm2WeightNote: {
    textAlign: 'center',
    fontSize: 11,
    color: '#747878',
    fontWeight: '600',
    marginTop: 10,
  },
  sessionOriginCaption: {
    textAlign: 'center',
    fontSize: 11,
    color: '#747878',
    fontWeight: '600',
    marginTop: -6,
    marginBottom: 10,
  },
  allDoneBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    width: '100%',
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#86EFAC',
    marginBottom: 10,
  },
  allDoneBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#166534',
  },
  exitMenuBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
    marginTop: 10,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: '#F1EDEC',
  },
  exitMenuBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#5E5E5E',
  },
});
