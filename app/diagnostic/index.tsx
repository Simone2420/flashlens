import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  X,
  Sparkles,
  ArrowRight,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { COLORS, SPACING, SHADOWS, BORDER_RADIUS } from '../../src/constants/theme';
import { MOCK_DIAGNOSTIC_QUESTIONS } from '../../src/data/mockData';
import { DiagnosticQuestion } from '../../src/types';
import { evaluateLanguageInput } from '../../src/services/languageEvaluation';
import { diagnosticApiService } from '../../src/services/api';
import { useUserStore } from '../../src/store/useUserStore';
import { useRoadmapStore } from '../../src/store/useRoadmapStore';

// Componentes interactivos especializados por tipo de pregunta
import { MatchPairsQuestion } from '../../src/components/roadmap/questions/MatchPairsQuestion';
import { FillInBlankQuestion } from '../../src/components/roadmap/questions/FillInBlankQuestion';
import { MultipleChoiceIcfesQuestion } from '../../src/components/roadmap/questions/MultipleChoiceIcfesQuestion';
import { SentenceWritingQuestion } from '../../src/components/roadmap/questions/SentenceWritingQuestion';
import { WordBankQuestion } from '../../src/components/roadmap/questions/WordBankQuestion';
import { SpeakingPronunciationQuestion } from '../../src/components/roadmap/questions/SpeakingPronunciationQuestion';
import { ImageWordMatchQuestion } from '../../src/components/roadmap/questions/ImageWordMatchQuestion';

export default function DiagnosticScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(insets.top, Platform.OS === 'android' ? 24 : 0);
  const bottomPadding = Math.max(insets.bottom, 16);

  const { setDiagnosedLevel, setLearningPace, syncWithBackend, pauseSpeakingFor15Min } = useUserStore();
  const { fetchTreeFromApi } = useRoadmapStore();

  const [hasStarted, setHasStarted] = useState(false);
  const [questions, setQuestions] = useState<DiagnosticQuestion[]>(MOCK_DIAGNOSTIC_QUESTIONS.slice(0, 18));
  const [testId, setTestId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showEarlyBeginnerOffer, setShowEarlyBeginnerOffer] = useState(false);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [writtenInput, setWrittenInput] = useState('');
  const [isPairDone, setIsPairDone] = useState(false);

  useEffect(() => {
    let isMounted = true;
    diagnosticApiService
      .getDiagnosticTest()
      .then(res => {
        if (isMounted && res.questions && res.questions.length > 0) {
          setQuestions(res.questions);
          setTestId(res.testId);
        }
      })
      .catch(err => {
        console.log('Usando cuestionario diagnóstico local (offline):', err);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const currentItem: DiagnosticQuestion | undefined = questions[currentIdx];
  const q = currentItem?.question;

  const SECTION_METADATA: Record<string, { label: string; icon: string }> = {
    PHONETICS: { label: 'FONÉTICA & DISCRIMINACIÓN', icon: '🔊' },
    GRAMMAR: { label: 'ESTRUCTURAS GRAMATICALES', icon: '📐' },
    VOCABULARY: { label: 'VOCABULARIO CLAVE', icon: '📚' },
    READING_ICFES: { label: 'LECTURA & COMPRENSIÓN ICFES', icon: '📖' },
    PRODUCTION: { label: 'PRODUCCIÓN ESCRITA Y ORAL', icon: '✍️' },
  };

  const currentSectionInfo = currentItem
    ? SECTION_METADATA[currentItem.section] || { label: currentItem.section, icon: '✨' }
    : { label: 'EVALUACIÓN DIAGNÓSTICA', icon: '✨' };

  if (!currentItem || questions.length === 0) {
    return (
      <View style={[styles.safeArea, { paddingTop: topPadding, paddingBottom: bottomPadding }]}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 }}>
          <Text style={{ fontSize: 20, fontWeight: '700', color: '#1C1B1B', marginBottom: 12, textAlign: 'center' }}>
            Cargando Cuestionario Diagnóstico...
          </Text>
          <Text style={{ fontSize: 14, color: '#5E5E5E', textAlign: 'center', marginBottom: 24 }}>
            Preparando las 18 preguntas calibradas según el Marco Común Europeo.
          </Text>
          <TouchableOpacity onPress={() => router.back()} style={styles.nextBtn}>
            <Text style={styles.nextBtnText}>Regresar</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const isItemCorrect = (item: DiagnosticQuestion, userAns: string) => {
    const correctAns = item.question.correctAnswer;
    if (item.question.type === 'MATCH_PAIRS') {
      return userAns === 'PAIRS_COMPLETED' || Boolean(userAns && userAns !== '{}');
    }
    if (item.question.type === 'SENTENCE_WRITING' || item.question.type === 'WORD_BANK') {
      return evaluateLanguageInput(userAns, String(correctAns), false).isCorrect;
    }
    if (item.question.type === 'SPEAKING_PRONUNCIATION') {
      return evaluateLanguageInput(userAns, String(correctAns), true).isCorrect;
    }
    const opts = Array.isArray(item.question.options) ? item.question.options : [];
    const hasExactOpt = opts.some((o: any) => String(o).trim() === String(correctAns).trim());
    return hasExactOpt
      ? userAns.trim() === String(correctAns).trim()
      : userAns.toLowerCase().trim() === String(correctAns).toLowerCase().trim();
  };

  const handleSkipAsBeginner = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsSubmitting(true);
    try {
      await diagnosticApiService.skipAsBeginner();
      await syncWithBackend().catch(() => {});
      await fetchTreeFromApi().catch(() => {});
    } catch {
      // Fallback local A0
    } finally {
      setDiagnosedLevel('A0');
      setLearningPace('SLOW');
      setIsSubmitting(false);
      router.replace('/lesson/a1_node_1' as any);
    }
  };

  if (!hasStarted) {
    return (
      <View style={[styles.safeArea, { paddingTop: topPadding, paddingBottom: bottomPadding, paddingHorizontal: 20, justifyContent: 'center' }]}>
        <View style={{ backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#1C1B1B', borderRadius: 16, padding: 20, gap: 14 }}>
          <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFF8E1', borderWidth: 1, borderColor: '#E8B400', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 }}>
            <Sparkles size={13} color="#765A00" />
            <Text style={{ fontSize: 11, fontWeight: '900', color: '#765A00' }}>UBICACIÓN RÁPIDA v1.1</Text>
          </View>
          <Text style={{ fontSize: 22, fontWeight: '900', color: '#1C1B1B' }}>
            ¿Cómo prefieres comenzar?
          </Text>
          <Text style={{ fontSize: 13, color: '#5E5E5E', lineHeight: 19 }}>
            Si estás empezando desde cero no te haremos pasar por fonética técnica. Si ya sabes inglés, puedes exonerar temas automáticamente.
          </Text>

          <TouchableOpacity
            activeOpacity={0.85}
            disabled={isSubmitting}
            onPress={handleSkipAsBeginner}
            style={{ backgroundColor: '#FFF8E1', borderWidth: 2, borderColor: '#1C1B1B', borderRadius: 12, padding: 14 }}
          >
            <Text style={{ fontSize: 14, fontWeight: '900', color: '#1C1B1B' }}>
              🌱 Empiezo desde cero (Ir a Lección 1)
            </Text>
            <Text style={{ fontSize: 12, color: '#5E5E5E', marginTop: 4 }}>
              Omite el examen. Inicia en A0 con ritmo guiado y sin pérdida de vidas al inicio.
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            disabled={isSubmitting}
            onPress={() => setHasStarted(true)}
            style={{ backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#1C1B1B', borderRadius: 12, padding: 14 }}
          >
            <Text style={{ fontSize: 14, fontWeight: '900', color: '#1C1B1B' }}>
              ⚡ Ya sé algo de inglés (Prueba de {questions.length} preguntas)
            </Text>
            <Text style={{ fontSize: 12, color: '#5E5E5E', marginTop: 4 }}>
              Calibra tu nivel y exonera en el mapa los temas que ya dominas.
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const submitDiagnosticAnswers = (updatedAnswers: Record<string, string>) => {
    setIsSubmitting(true);
    let correctCount = 0;
    let evaluatedTotal = 0;
    const secCorrect: Record<string, number> = {
      PHONETICS: 0,
      GRAMMAR: 0,
      VOCABULARY: 0,
      READING_ICFES: 0,
      PRODUCTION: 0,
    };
    const secTotal: Record<string, number> = {
      PHONETICS: 0,
      GRAMMAR: 0,
      VOCABULARY: 0,
      READING_ICFES: 0,
      PRODUCTION: 0,
    };

    questions.forEach(item => {
      const userAns = updatedAnswers[item.id] || '';
      if (item.question.type === 'SPEAKING_PRONUNCIATION' && userAns === 'SKIPPED_SPEAKING') {
        return;
      }
      evaluatedTotal += 1;
      if (secTotal[item.section] !== undefined) secTotal[item.section] += 1;
      if (isItemCorrect(item, userAns)) {
        correctCount++;
        if (secCorrect[item.section] !== undefined) secCorrect[item.section] += 1;
      }
    });

    const percentage = Math.round((correctCount / Math.max(1, evaluatedTotal)) * 100);
    const diagnosedLevel = percentage >= 75 ? 'A2' : percentage >= 40 ? 'A1' : 'A0';
    const recommendedPace = percentage >= 75 ? 'FAST' : percentage >= 40 ? 'MEDIUM' : 'SLOW';

    const navigateToResults = (params: any) => {
      setIsSubmitting(false);
      router.replace({
        pathname: '/diagnostic/result' as any,
        params,
      });
    };

    const fallbackParams = {
      total: String(Math.max(1, evaluatedTotal)),
      correct: String(correctCount),
      percentage: String(percentage),
      level: diagnosedLevel,
      pace: recommendedPace,
      phonetics: String(secCorrect.PHONETICS),
      phoneticsTotal: String(secTotal.PHONETICS),
      grammar: String(secCorrect.GRAMMAR),
      grammarTotal: String(secTotal.GRAMMAR),
      vocab: String(secCorrect.VOCABULARY),
      vocabTotal: String(secTotal.VOCABULARY),
      reading: String(secCorrect.READING_ICFES),
      readingTotal: String(secTotal.READING_ICFES),
      production: String(secCorrect.PRODUCTION),
      productionTotal: String(secTotal.PRODUCTION),
    };

    if (testId) {
      const answersPayload = Object.entries(updatedAnswers).map(([qId, uAns]) => ({
        questionId: qId,
        userAnswer: uAns,
      }));

      diagnosticApiService
        .submitDiagnostic({
          testId,
          answers: answersPayload,
        })
        .then(res => {
          navigateToResults({
            total: String(res.totalQuestions || evaluatedTotal),
            correct: String(res.correctAnswers ?? correctCount),
            percentage: String(res.percentage ?? percentage),
            level: res.diagnosedLevel || diagnosedLevel,
            pace: res.recommendedPace || recommendedPace,
            phonetics: String(res.sectionScores?.phonetics ?? secCorrect.PHONETICS),
            phoneticsTotal: String(res.sectionTotals?.phonetics ?? secTotal.PHONETICS),
            grammar: String(res.sectionScores?.grammar ?? secCorrect.GRAMMAR),
            grammarTotal: String(res.sectionTotals?.grammar ?? secTotal.GRAMMAR),
            vocab: String(res.sectionScores?.vocabulary ?? secCorrect.VOCABULARY),
            vocabTotal: String(res.sectionTotals?.vocabulary ?? secTotal.VOCABULARY),
            reading: String(res.sectionScores?.readingIcfes ?? secCorrect.READING_ICFES),
            readingTotal: String(res.sectionTotals?.readingIcfes ?? secTotal.READING_ICFES),
            production: String(res.sectionScores?.production ?? secCorrect.PRODUCTION),
            productionTotal: String(res.sectionTotals?.production ?? secTotal.PRODUCTION),
            weak: (res.weakAreas || []).join(','),
            unlocked: (res.unlockedNodes || []).join(','),
          });
        })
        .catch(err => {
          console.warn('Error enviando diagnóstico al backend, usando resultado local:', err);
          navigateToResults(fallbackParams);
        });
    } else {
      navigateToResults(fallbackParams);
    }
  };

  const advanceDiagnosticStep = (updatedAnswers: Record<string, string>) => {
    if (currentIdx === 5 && questions.length > 6 && !showEarlyBeginnerOffer) {
      const b1Correct = questions
        .slice(0, 6)
        .filter(it => isItemCorrect(it, updatedAnswers[it.id] || '')).length;
      if (b1Correct <= 2) {
        setShowEarlyBeginnerOffer(true);
      }
    }

    let nextIdx = currentIdx + 1;
    const isVoicePaused = useUserStore.getState().isSpeakingPaused();
    while (
      isVoicePaused &&
      nextIdx < questions.length &&
      questions[nextIdx]?.question?.type === 'SPEAKING_PRONUNCIATION'
    ) {
      updatedAnswers[questions[nextIdx].id] = 'SKIPPED_SPEAKING';
      nextIdx += 1;
    }
    setAnswers({ ...updatedAnswers });

    if (nextIdx < questions.length) {
      setCurrentIdx(nextIdx);
      setSelectedOption(null);
      setWrittenInput('');
      setIsPairDone(false);
    } else {
      submitDiagnosticAnswers(updatedAnswers);
    }
  };

  const handleSkipSpeaking = () => {
    pauseSpeakingFor15Min();
    const updatedAnswers = {
      ...answers,
      [currentItem.id]: 'SKIPPED_SPEAKING',
    };
    advanceDiagnosticStep(updatedAnswers);
  };

  const handleNext = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    let answerGiven = selectedOption || writtenInput;
    if (q?.type === 'MATCH_PAIRS') {
      answerGiven = isPairDone ? 'PAIRS_COMPLETED' : '';
    }

    const updatedAnswers = {
      ...answers,
      [currentItem.id]: answerGiven || '',
    };
    advanceDiagnosticStep(updatedAnswers);
  };

  const progressPercent = ((currentIdx + 1) / questions.length) * 100;

  // Determinar si el botón siguiente está habilitado
  const hasAnswer =
    (q?.type === 'MATCH_PAIRS' && isPairDone) ||
    Boolean(selectedOption && selectedOption.trim().length > 0) ||
    Boolean(writtenInput && writtenInput.trim().length > 0);

  const handleExitDiagnostic = () => {
    if (currentIdx > 0) {
      Alert.alert(
        '¿Salir de la prueba?',
        'Perderás el progreso de las preguntas respondidas hasta ahora.',
        [
          { text: 'Seguir aquí', style: 'cancel' },
          { text: 'Salir', style: 'destructive', onPress: () => router.back() },
        ]
      );
      return;
    }
    router.back();
  };

  return (
    <View style={[styles.safeArea, { paddingTop: topPadding }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={handleExitDiagnostic} style={styles.closeBtn}>
          <X size={20} color="#5E5E5E" />
        </TouchableOpacity>
        <View style={styles.progressBarTrack}>
          <View style={[styles.progressBarFill, { width: `${progressPercent}%` }]} />
        </View>
        <Text style={styles.counterText}>
          {currentIdx + 1}/{questions.length}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {showEarlyBeginnerOffer && (
          <View style={{ backgroundColor: '#FFF8E1', borderWidth: 2, borderColor: '#1C1B1B', borderRadius: 12, padding: 12, marginBottom: 12, gap: 8 }}>
            <Text style={{ fontSize: 12, fontWeight: '900', color: '#1C1B1B' }}>
              🌱 Vemos que estás empezando desde las bases (Nivel A0)
            </Text>
            <Text style={{ fontSize: 11, color: '#5E5E5E' }}>
              Puedes ir directo a la Lección 1 sin responder preguntas avanzadas A2.
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                onPress={handleSkipAsBeginner}
                style={{ backgroundColor: '#1C1B1B', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 }}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '900' }}>Ir a Lección 1 (A0)</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setShowEarlyBeginnerOffer(false)}
                style={{ backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#1C1B1B', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8 }}
              >
                <Text style={{ color: '#1C1B1B', fontSize: 11, fontWeight: '700' }}>Seguir</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <View style={styles.sectionBadge}>
          <Text style={{ fontSize: 14 }}>{currentSectionInfo.icon}</Text>
          <Text style={styles.sectionBadgeText}>
            SECCIÓN: {currentSectionInfo.label} • NIVEL {q?.cefrLevel}
          </Text>
        </View>

        {/* 1. MATCH PAIRS (EMPAREJAR PAREJAS) */}
        {q?.type === 'MATCH_PAIRS' && (
          <MatchPairsQuestion
            key={currentItem.id}
            prompt={q.prompt}
            pairs={typeof q.options === 'object' && !Array.isArray(q.options) ? (q.options as Record<string, string>) : {}}
            onComplete={(isDone) => setIsPairDone(isDone)}
            disabled={false}
          />
        )}

        {/* 2. FILL IN THE BLANK (COMPLETAR ESPACIO) */}
        {q?.type === 'FILL_IN_BLANK' && (
          <FillInBlankQuestion
            key={currentItem.id}
            prompt={q.prompt}
            options={Array.isArray(q.options) ? q.options : []}
            selectedWord={selectedOption}
            onSelectWord={setSelectedOption}
            disabled={false}
          />
        )}

        {/* 3. MULTIPLE CHOICE ICFES */}
        {q?.type === 'MULTIPLE_CHOICE_ICFES' && (
          <MultipleChoiceIcfesQuestion
            key={currentItem.id}
            prompt={q.prompt}
            options={Array.isArray(q.options) ? q.options : []}
            selectedOption={selectedOption}
            onSelectOption={setSelectedOption}
            isAnswered={false}
            correctAnswer={String(q.correctAnswer)}
            disabled={false}
          />
        )}

        {/* 4. IMAGE WORD MATCH (VOCABULARIO VISUAL) */}
        {q?.type === 'IMAGE_WORD_MATCH' && (
          <ImageWordMatchQuestion
            key={currentItem.id}
            prompt={q.prompt}
            options={Array.isArray(q.options) ? q.options : []}
            selectedOption={selectedOption}
            onSelectOption={setSelectedOption}
            isAnswered={false}
            correctAnswer={String(q.correctAnswer)}
            disabled={false}
          />
        )}

        {/* 5. WORD BANK & SENTENCE WRITING */}
        {q?.type === 'WORD_BANK' && (
          <WordBankQuestion
            key={currentItem.id}
            prompt={q.prompt}
            contextText={q.contextText}
            tokens={Array.isArray(q.options?.tokens) ? q.options.tokens : String(q.correctAnswer).split(' ')}
            distractors={Array.isArray(q.options?.distractors) ? q.options.distractors : []}
            value={writtenInput}
            onChangeValue={setWrittenInput}
            disabled={false}
          />
        )}

        {q?.type === 'SENTENCE_WRITING' && (
          <SentenceWritingQuestion
            key={currentItem.id}
            prompt={q.prompt}
            correctAnswer={String(q.correctAnswer)}
            value={writtenInput}
            onChangeValue={setWrittenInput}
            disabled={false}
          />
        )}

        {/* 6. SPEAKING PRONUNCIATION (PRÁCTICA ORAL) */}
        {q?.type === 'SPEAKING_PRONUNCIATION' && (
          <SpeakingPronunciationQuestion
            key={currentItem.id}
            prompt={q.prompt}
            targetSentence={String(q.correctAnswer)}
            recordedText={writtenInput}
            onRecordResult={setWrittenInput}
            onSkipSpeaking={handleSkipSpeaking}
            disabled={false}
          />
        )}
      </ScrollView>

      {/* Footer de Navegación */}
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <TouchableOpacity
          onPress={handleNext}
          disabled={!hasAnswer || isSubmitting}
          style={[styles.nextBtn, (!hasAnswer || isSubmitting) && styles.nextBtnDisabled]}
        >
          <Text style={styles.nextBtnText}>
            {isSubmitting
              ? 'CALIFICANDO EN LA NUBE...'
              : currentIdx + 1 === questions.length
              ? 'FINALIZAR DIAGNÓSTICO'
              : 'SIGUIENTE PREGUNTA'}
          </Text>
          <ArrowRight size={18} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FDF8F8',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: 12,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
    backgroundColor: '#FFFFFF',
  },
  closeBtn: {
    padding: 6,
    borderRadius: 12,
    backgroundColor: '#F1EDEC',
  },
  progressBarTrack: {
    flex: 1,
    height: 8,
    backgroundColor: '#E0E0E0',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#E8B400',
    borderRadius: 4,
  },
  counterText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#765A00',
  },
  content: {
    padding: SPACING.md,
    paddingBottom: 40,
  },
  sectionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: '#FFF9E6',
    borderWidth: 1,
    borderColor: '#E8B400',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    marginBottom: SPACING.md,
  },
  sectionBadgeText: {
    color: '#765A00',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  footer: {
    padding: SPACING.md,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0095FF',
    paddingVertical: 16,
    borderRadius: 16,
    ...SHADOWS.card,
  },
  nextBtnDisabled: {
    backgroundColor: '#BDBDBD',
  },
  nextBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
});
