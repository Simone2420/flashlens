import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  X,
  Heart,
  CheckCircle2,
  XCircle,
  ArrowRight,
  Sparkles,
  Play,
  ShieldCheck,
  Zap,
  Lightbulb,
  RotateCcw,
  Smartphone,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { COLORS, SPACING, SHADOWS, BORDER_RADIUS } from '../../src/constants/theme';
import { useRoadmapStore } from '../../src/store/useRoadmapStore';
import { useUserStore } from '../../src/store/useUserStore';
import { roadmapApiService, MistakeReviewSubmitResponse } from '../../src/services/api';
import { Sublesson, SublessonQuestionItem, SublessonExplanation } from '../../src/types';

// Componentes especializados
import { TheoryExplanationCard } from '../../src/components/roadmap/TheoryExplanationCard';
import { MatchPairsQuestion } from '../../src/components/roadmap/questions/MatchPairsQuestion';
import { FillInBlankQuestion } from '../../src/components/roadmap/questions/FillInBlankQuestion';
import { MultipleChoiceIcfesQuestion } from '../../src/components/roadmap/questions/MultipleChoiceIcfesQuestion';
import { SentenceWritingQuestion } from '../../src/components/roadmap/questions/SentenceWritingQuestion';
import { WordBankQuestion } from '../../src/components/roadmap/questions/WordBankQuestion';
import { SpeakingPronunciationQuestion } from '../../src/components/roadmap/questions/SpeakingPronunciationQuestion';
import { ImageWordMatchQuestion } from '../../src/components/roadmap/questions/ImageWordMatchQuestion';
import { evaluateLanguageInput } from '../../src/services/languageEvaluation';
import { NoLivesModal } from '../../src/components/modal/NoLivesModal';
import { formatPace } from '../../src/constants/labels';
import { widgetService } from '../../src/services/widgetService';
import { adsService } from '../../src/services/adsService';

type LessonPhase = 'SUBLESSON_PICKER' | 'THEORY' | 'QUESTION' | 'CHECKPOINT' | 'SUMMARY' | 'COMPLETE';

export default function LessonScreen() {
  const { id, testout, review } = useLocalSearchParams<{ id: string; testout?: string; review?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const { getNodeById, getVisibleSublessons, completeSublesson, passNodeTestOut, fetchNodeSublessons } = useRoadmapStore();
  const { profile, lives, loseLife, addXP, registerDailyActivity } = useUserStore();
  const node = id === 'mistakes' ? undefined : getNodeById(id || '');
  const visibleSublessons = id && id !== 'mistakes' ? getVisibleSublessons(id, profile.learningPace) : [];
  const hasCachedSublessons = visibleSublessons.length > 0;
  const topPadding = Math.max(insets.top, Platform.OS === 'android' ? 24 : 12);
  const bottomPadding = Math.max(insets.bottom, 16);
  const isProtectedZone = id === 'a1_node_1' || id === 'a1_node_2';
  const isFastPace = profile.learningPace === 'FAST';

  const [loadingSublessons, setLoadingSublessons] = useState(id !== 'mistakes' && !hasCachedSublessons);

  useEffect(() => {
    let active = true;
    if (id && id !== 'mistakes') {
      if (!hasCachedSublessons) {
        setLoadingSublessons(true);
      }
      fetchNodeSublessons(id)
        .catch(() => {})
        .finally(() => {
          if (active) setLoadingSublessons(false);
        });
    } else {
      setLoadingSublessons(false);
    }
    return () => {
      active = false;
    };
  }, [id, fetchNodeSublessons]);

  const [activeSublesson, setActiveSublesson] = useState<Sublesson | null>(null);
  const [lessonPhase, setLessonPhase] = useState<LessonPhase>('SUBLESSON_PICKER');
  const [currentExplanation, setCurrentExplanation] = useState<SublessonExplanation | null>(null);
  const [questionIdx, setQuestionIdx] = useState(0);
  const [sessionQuestions, setSessionQuestions] = useState<SublessonQuestionItem[]>([]);
  const [baseQuestionCount, setBaseQuestionCount] = useState(0);
  const [wrongFirstTryIds, setWrongFirstTryIds] = useState<string[]>([]);
  const [requeuedIds, setRequeuedIds] = useState<string[]>([]);
  const [matchPairHadMistake, setMatchPairHadMistake] = useState(false);
  const [finalScore, setFinalScore] = useState(100);
  const [showQuickRule, setShowQuickRule] = useState(false);
  const [isTestOutMode, setIsTestOutMode] = useState(false);
  const [testOutAnswers, setTestOutAnswers] = useState<{ questionId: string; userAnswer: any }[]>([]);
  const [testOutPassed, setTestOutPassed] = useState<boolean | null>(null);

  const [isReviewMode, setIsReviewMode] = useState(false);
  const [reviewAnswers, setReviewAnswers] = useState<{ questionId: string; userAnswer?: any; isCorrect?: boolean }[]>([]);
  const [reviewResult, setReviewResult] = useState<MistakeReviewSubmitResponse | null>(null);
  const [reviewEmpty, setReviewEmpty] = useState(false);
  const [loadingReview, setLoadingReview] = useState(false);

  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [writtenInput, setWrittenInput] = useState('');
  const [isAnswered, setIsAnswered] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [showNoLivesModal, setShowNoLivesModal] = useState(false);
  const [continuingAfterLesson, setContinuingAfterLesson] = useState(false);

  const startMistakeReviewFlow = async (targetNodeId?: string) => {
    setLoadingReview(true);
    try {
      let picked: SublessonQuestionItem[] = [];
      try {
        const res = await roadmapApiService.getMistakeReview(targetNodeId, 8);
        picked = res.questions || [];
      } catch {
        picked = [];
      }
      setIsTestOutMode(false);
      setIsReviewMode(true);
      setReviewAnswers([]);
      setReviewResult(null);
      setActiveSublesson({
        id: `review-${targetNodeId || 'all'}`,
        nodeId: targetNodeId || 'mistakes',
        title: node ? `Repaso: ${node.title}` : 'Repaso Inteligente Global',
        orderIndex: 0,
        paceTier: 'ALL',
        xpReward: 20,
        isCompleted: false,
        score: 0,
        questions: picked,
      });
      if (picked.length === 0) {
        setReviewEmpty(true);
        setSessionQuestions([]);
        setBaseQuestionCount(0);
        setLessonPhase('COMPLETE');
        return;
      }
      setReviewEmpty(false);
      setSessionQuestions(picked);
      setBaseQuestionCount(picked.length);
      setWrongFirstTryIds([]);
      setRequeuedIds([]);
      setMatchPairHadMistake(false);
      setQuestionIdx(0);
      setIsAnswered(false);
      setSelectedOption(null);
      setWrittenInput('');
      setShowQuickRule(false);
      setLessonPhase('QUESTION');
    } finally {
      setLoadingReview(false);
    }
  };

  const startTestOutFlow = async () => {
    if (!node) return;
    let picked: SublessonQuestionItem[] = [];
    try {
      const res = await roadmapApiService.getNodeTestOut(node.id);
      picked = res.questions || [];
    } catch {
      picked = (node.sublessons || [])
        .map(s => (s.questions || []).find(q => q.type !== 'SPEAKING_PRONUNCIATION') || (s.questions || [])[0])
        .filter((q): q is SublessonQuestionItem => Boolean(q))
        .slice(0, 5);
    }
    if (picked.length === 0) return;

    setIsTestOutMode(true);
    setTestOutAnswers([]);
    setTestOutPassed(null);
    setActiveSublesson({
      id: `testout-${node.id}`,
      nodeId: node.id,
      title: `Test-Out: ${node.title}`,
      orderIndex: 0,
      paceTier: 'ALL',
      xpReward: 40,
      isCompleted: false,
      score: 0,
      questions: picked,
    });
    setSessionQuestions(picked);
    setBaseQuestionCount(picked.length);
    setWrongFirstTryIds([]);
    setRequeuedIds([]);
    setMatchPairHadMistake(false);
    setQuestionIdx(0);
    setIsAnswered(false);
    setSelectedOption(null);
    setWrittenInput('');
    setShowQuickRule(false);
    setLessonPhase('QUESTION');
  };

  useEffect(() => {
    if (id === 'mistakes' || review === '1') {
      if (lessonPhase === 'SUBLESSON_PICKER' && !isReviewMode) {
        startMistakeReviewFlow(id === 'mistakes' ? undefined : id);
      }
      return;
    }
    if (testout === '1' && node && lessonPhase === 'SUBLESSON_PICKER' && !isTestOutMode) {
      startTestOutFlow();
    }
  }, [testout, review, node?.id, id]);

  if (loadingSublessons || loadingReview) {
    return (
      <View style={[styles.safeArea, { paddingTop: topPadding, paddingBottom: bottomPadding }]}>
        <View style={styles.emptyContainer}>
          <ActivityIndicator size="large" color="#E8B400" />
          <Text style={[styles.completedSubMeta, { marginTop: 12 }]}>
            {loadingReview ? 'Preparando Repaso Inteligente...' : 'Sincronizando lecciones desde la nube...'}
          </Text>
        </View>
      </View>
    );
  }

  if (!node && !isReviewMode && id !== 'mistakes') {
    return (
      <View style={[styles.safeArea, { paddingTop: topPadding, paddingBottom: bottomPadding }]}>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyTitle}>Nodo no encontrado</Text>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Text style={styles.backBtnText}>Volver al Roadmap</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // 1. SELECCIÓN DE SUBLECCIONES DEL NODO
  if (lessonPhase === 'SUBLESSON_PICKER' || !activeSublesson) {
    if (!node) return null;
    const pendingMistakes = node.pendingMistakesCount || 0;
    return (
      <View style={[styles.safeArea, { paddingTop: topPadding }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.headerCloseBtn}>
            <X size={20} color="#5E5E5E" />
          </TouchableOpacity>
          <View style={styles.headerTitleBox}>
            <Text style={styles.nodeCategoryTag}>
              {node.category === 'CAREER_PREAMBLE'
                ? 'PREÁMBULO DE CARRERA'
                : node.category === 'CAREER_POSTAMBLE'
                ? 'POSTÁMBULO A2 → B1 (OBLIGATORIO)'
                : node.category}{' '}
              • {node.cefrLevel}
            </Text>
            <Text style={styles.nodeMainTitle} numberOfLines={1}>{node.title}</Text>
          </View>
          <TouchableOpacity
            style={styles.livesBadge}
            onPress={() => setShowNoLivesModal(true)}
            activeOpacity={0.7}
          >
            <Heart size={16} color="#EF4444" fill={lives.currentLives > 0 ? "#EF4444" : "transparent"} />
            <Text style={styles.livesText}>{lives.currentLives}</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={[styles.sublessonsList, { paddingBottom: bottomPadding + 20 }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.nodeIntroCard}>
            <Text style={styles.nodeIntroDesc}>{node.description}</Text>
            <View style={styles.paceTag}>
              <Text style={styles.paceTagText}>
                {visibleSublessons.length} sublecciones completas • Ritmo: {formatPace(profile.learningPace)}
              </Text>
            </View>
            {isProtectedZone && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8, backgroundColor: '#DCFCE7', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, alignSelf: 'flex-start' }}>
                <ShieldCheck size={13} color="#166534" />
                <Text style={{ fontSize: 10, fontWeight: '900', color: '#166534' }}>ZONA PROTEGIDA (SIN PERDER VIDAS)</Text>
              </View>
            )}
          </View>

          {pendingMistakes > 0 && (
            <TouchableOpacity
              activeOpacity={0.88}
              onPress={() => startMistakeReviewFlow(node.id)}
              style={{
                backgroundColor: '#FEF2F2',
                borderWidth: 2,
                borderColor: '#EF4444',
                borderRadius: 12,
                padding: 12,
                marginBottom: 12,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <RotateCcw size={18} color="#991B1B" />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 12, fontWeight: '900', color: '#7F1D1D' }}>
                    Repasar errores de este tema ({pendingMistakes})
                  </Text>
                  <Text style={{ fontSize: 11, color: '#991B1B' }}>
                    Práctica adaptativa sin perder vidas para reforzar lo que fallaste.
                  </Text>
                </View>
              </View>
              <ArrowRight size={16} color="#991B1B" />
            </TouchableOpacity>
          )}

          {node.status !== 'COMPLETED' && (
            <TouchableOpacity
              activeOpacity={0.88}
              onPress={startTestOutFlow}
              style={{
                backgroundColor: '#FFFFFF',
                borderWidth: 2,
                borderColor: '#1C1B1B',
                borderRadius: 12,
                padding: 12,
                marginBottom: 14,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <Zap size={18} color="#E8B400" fill="#E8B400" />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 12, fontWeight: '900', color: '#1C1B1B' }}>
                    ¿Ya dominas este tema? Saltar nodo (Test-Out)
                  </Text>
                  <Text style={{ fontSize: 11, color: '#5E5E5E' }}>
                    5 preguntas rápidas (≥80%) para desbloquear el siguiente nivel.
                  </Text>
                </View>
              </View>
              <ArrowRight size={16} color="#1C1B1B" />
            </TouchableOpacity>
          )}

          <Text style={styles.sublessonsHeading}>SUBLECCIONES DEL NODO</Text>

          {visibleSublessons.map((sub, idx) => {
            const isDone = sub.isCompleted;
            const hasTheory = (sub.explanations || []).length > 0;

            return (
              <TouchableOpacity
                key={sub.id}
                activeOpacity={0.88}
                onPress={() => {
                  if (!isProtectedZone && lives.currentLives <= 0) {
                    setShowNoLivesModal(true);
                    return;
                  }
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  const rawQs = sub.questions || [];
                  const nonSpeakingQs = rawQs.filter(qItem => qItem.type !== 'SPEAKING_PRONUNCIATION');
                  const coreQs =
                    useUserStore.getState().isSpeakingPaused() && nonSpeakingQs.length > 0
                      ? nonSpeakingQs
                      : rawQs;
                  const warmup = sub.warmupQuestion;
                  const subQs =
                    warmup && !coreQs.some(qItem => qItem.id === warmup.id)
                      ? [
                          {
                            ...warmup,
                            nodeTitle: warmup.nodeTitle || sub.bridgeFromPrevious?.title,
                          },
                          ...coreQs,
                        ]
                      : coreQs;
                  setIsTestOutMode(false);
                  setTestOutPassed(null);
                  setActiveSublesson(sub);
                  setSessionQuestions(subQs);
                  setBaseQuestionCount(subQs.length);
                  setWrongFirstTryIds([]);
                  setRequeuedIds([]);
                  setMatchPairHadMistake(false);
                  setShowQuickRule(false);
                  setQuestionIdx(0);
                  setIsAnswered(false);
                  setSelectedOption(null);
                  setWrittenInput('');

                  // Todos los ritmos ven explicación inicial; en FAST se fusiona INTRO + MID_CHECKPOINT con errores comunes
                  const exps = sub.explanations || [];
                  const introExp = exps.find(e => e.placement === 'INTRO');
                  const midExp = exps.find(e => e.placement === 'MID_CHECKPOINT');
                  const initialExp: SublessonExplanation | undefined = !isFastPace
                    ? introExp
                    : introExp
                    ? {
                        ...introExp,
                        commonPitfalls: [
                          ...(introExp.commonPitfalls || []),
                          ...(midExp?.commonPitfalls || []),
                        ],
                        contrastExamples:
                          (introExp.contrastExamples || []).length > 0
                            ? introExp.contrastExamples
                            : midExp?.contrastExamples || [],
                        deepDiveNotes: midExp?.deepDiveNotes || introExp.deepDiveNotes,
                        keyTakeaways: [
                          ...(introExp.keyTakeaways || []),
                          ...(midExp?.keyTakeaways || []),
                        ],
                      }
                    : midExp;
                  if (initialExp) {
                    setCurrentExplanation(initialExp);
                    setLessonPhase('THEORY');
                  } else {
                    setLessonPhase('QUESTION');
                  }
                }}
                style={[styles.sublessonCard, isDone && styles.sublessonCardDone]}
              >
                <View style={styles.sublessonOrderCircle}>
                  <Text style={styles.sublessonOrderText}>{idx + 1}</Text>
                </View>

                <View style={styles.sublessonInfo}>
                  <Text style={styles.sublessonTitle}>{sub.title}</Text>
                  <Text style={styles.sublessonMeta}>
                    +{sub.xpReward || 20} XP • {sub.questions?.length || 5} Ejercicios {hasTheory ? '• 💡 Con Teoría' : ''}
                  </Text>
                </View>

                {isDone ? (
                  <CheckCircle2 size={22} color="#16A34A" />
                ) : (
                  <View style={styles.startSublessonBtn}>
                    <Play size={14} color="#1C1B1B" fill="#1C1B1B" />
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <NoLivesModal
          visible={showNoLivesModal}
          onClose={() => setShowNoLivesModal(false)}
        />
      </View>
    );
  }

  // 2. FASES DE TEORÍA SOLOLEARN (INTRO, CHECKPOINT, SUMMARY)
  if (
    (lessonPhase === 'THEORY' || lessonPhase === 'CHECKPOINT' || lessonPhase === 'SUMMARY') &&
    currentExplanation
  ) {
    return (
      <View style={[styles.safeArea, { paddingTop: topPadding }]}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => {
              setLessonPhase('SUBLESSON_PICKER');
              setActiveSublesson(null);
            }}
            style={styles.headerCloseBtn}
          >
            <X size={20} color="#5E5E5E" />
          </TouchableOpacity>
          <View style={styles.headerTitleBox}>
            <Text style={styles.nodeCategoryTag}>{activeSublesson.title}</Text>
            <Text style={styles.nodeMainTitle} numberOfLines={1}>{currentExplanation.title}</Text>
          </View>
          <TouchableOpacity
            style={styles.livesBadge}
            onPress={() => setShowNoLivesModal(true)}
            activeOpacity={0.7}
          >
            <Heart size={16} color="#EF4444" fill={lives.currentLives > 0 ? "#EF4444" : "transparent"} />
            <Text style={styles.livesText}>{lives.currentLives}</Text>
          </TouchableOpacity>
        </View>

        <TheoryExplanationCard
          explanation={currentExplanation}
          learningPace={profile.learningPace}
          bridgeFromPrevious={activeSublesson.bridgeFromPrevious}
          nextNodePreview={activeSublesson.nextNodePreview}
          personalizationTip={activeSublesson.personalizationTip}
          onContinue={() => {
            if (lessonPhase === 'THEORY' || lessonPhase === 'CHECKPOINT') {
              setLessonPhase('QUESTION');
            } else if (lessonPhase === 'SUMMARY' && node) {
              const computedScore = baseQuestionCount > 0
                ? Math.max(0, Math.round(((baseQuestionCount - wrongFirstTryIds.length) / baseQuestionCount) * 100))
                : 100;
              setFinalScore(computedScore);
              const { xpEarned } = completeSublesson(node.id, activeSublesson.id, computedScore, wrongFirstTryIds, baseQuestionCount);
              if (xpEarned > 0) addXP(xpEarned);
              registerDailyActivity('LESSON');
              setLessonPhase('COMPLETE');
            }
          }}
        />

        <NoLivesModal
          visible={showNoLivesModal}
          onClose={() => setShowNoLivesModal(false)}
        />
      </View>
    );
  }

  // 3. FASE DE FINALIZACIÓN Y RECOMPENSA DE XP
  if (lessonPhase === 'COMPLETE') {
    if (isReviewMode) {
      const revCorrect = reviewResult?.correctCount ?? Math.max(0, baseQuestionCount - wrongFirstTryIds.length);
      const revTotal = reviewResult?.reviewedCount ?? baseQuestionCount;
      const revMastered = reviewResult?.masteredCount ?? revCorrect;
      const revXp = reviewResult?.xpEarned ?? Math.max(5, revCorrect * 5);
      return (
        <View style={[styles.safeArea, { paddingTop: topPadding }]}>
          <View style={[styles.completedSublessonBox, { paddingBottom: bottomPadding + 20 }]}>
            <RotateCcw size={60} color="#16A34A" />
            <Text style={styles.completedSubTitle}>
              {reviewEmpty ? '¡Sin errores pendientes!' : '¡Repaso Completado!'}
            </Text>
            <Text style={styles.completedSubMeta}>
              {reviewEmpty
                ? 'Tus puntos débiles están al día. Sigue avanzando en el roadmap.'
                : `Acertaste ${revCorrect} de ${revTotal} preguntas y dominaste ${revMastered}.`}
            </Text>
            {!reviewEmpty && (
              <View style={styles.xpRewardPill}>
                <Text style={styles.xpRewardText}>
                  +{revXp} XP{reviewResult?.lifeRestored ? ' • ❤️ +1 Vida' : ''}
                </Text>
              </View>
            )}
            <TouchableOpacity
              activeOpacity={0.88}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                if (id === 'mistakes' || !node) {
                  router.back();
                  return;
                }
                setLessonPhase('SUBLESSON_PICKER');
                setIsReviewMode(false);
                setActiveSublesson(null);
              }}
              style={styles.finishSublessonBtn}
            >
              <Text style={styles.finishSublessonBtnText}>
                {id === 'mistakes' || !node ? 'VOLVER AL ROADMAP' : 'CONTINUAR'}
              </Text>
              <ArrowRight size={18} color="#1C1B1B" />
            </TouchableOpacity>
          </View>
        </View>
      );
    }
    const failedTestOut = isTestOutMode && testOutPassed === false;
    return (
      <View style={[styles.safeArea, { paddingTop: topPadding }]}>
        <View style={[styles.completedSublessonBox, { paddingBottom: bottomPadding + 20 }]}>
          <Sparkles size={64} color={failedTestOut ? '#F59E0B' : '#E8B400'} />
          <Text style={styles.completedSubTitle}>
            {failedTestOut ? 'Casi lo logras (Test-Out)' : isTestOutMode ? '¡Nodo Exonerado!' : '¡Sublección Dominada!'}
          </Text>
          <Text style={styles.completedSubMeta}>
            {failedTestOut
              ? `Obtuviste ${finalScore}% (se requiere ≥80% para saltar el nodo). Practica las sublecciones.`
              : `Completaste ${activeSublesson.title} con ${finalScore}% de precisión real.`}
          </Text>
          <View style={styles.xpRewardPill}>
            <Text style={styles.xpRewardText}>
              {failedTestOut ? `Precisión: ${finalScore}%` : `+${activeSublesson.xpReward || 20} XP Ganados`}
            </Text>
          </View>
          <TouchableOpacity
            activeOpacity={0.88}
            disabled={continuingAfterLesson}
            onPress={async () => {
              if (continuingAfterLesson) return;
              setContinuingAfterLesson(true);
              try {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                if (!failedTestOut) {
                  await adsService.maybeShowLessonInterstitial(profile.isPremium).catch(() => {});
                }
                if (isTestOutMode && !failedTestOut) {
                  setLessonPhase('SUBLESSON_PICKER');
                  setIsTestOutMode(false);
                  setActiveSublesson(null);
                  router.back();
                  return;
                }
                setLessonPhase('SUBLESSON_PICKER');
                setIsTestOutMode(false);
                setActiveSublesson(null);
              } finally {
                setContinuingAfterLesson(false);
              }
            }}
            style={[styles.finishSublessonBtn, continuingAfterLesson && { opacity: 0.7 }]}
          >
            <Text style={styles.finishSublessonBtnText}>
              {continuingAfterLesson ? 'CONTINUANDO...' : 'CONTINUAR AL ROADMAP'}
            </Text>
            <ArrowRight size={18} color="#1C1B1B" />
          </TouchableOpacity>
          {Platform.OS === 'android' && !failedTestOut ? (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={async () => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                const pinned = await widgetService.pinWidget('HardVocabularyWidget');
                if (!pinned) {
                  router.push('/(tabs)/profile' as any);
                }
              }}
              style={styles.pinWidgetAfterLessonBtn}
            >
              <Smartphone size={14} color="#765A00" />
              <Text style={styles.pinWidgetAfterLessonText}>
                Fijar widget de repaso en tu inicio
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    );
  }

  // 4. EJECUCIÓN DE PREGUNTAS DE LA SUBLECCIÓN
  const currentQuestions = sessionQuestions.length > 0 ? sessionQuestions : (activeSublesson.questions || []);
  const currentQ: SublessonQuestionItem | undefined = currentQuestions[questionIdx];
  const isCurrentRetry = questionIdx >= baseQuestionCount;
  const isWarmupQuestion = Boolean(
    !isReviewMode && !isTestOutMode && currentQ?.nodeId && node && currentQ.nodeId !== node.id
  );
  const introTheory = (activeSublesson.explanations || []).find(e => e.placement === 'INTRO');

  const hasCurrentAnswer =
    currentQ?.type === 'MATCH_PAIRS'
      ? false
      : currentQ?.type === 'FILL_IN_BLANK' ||
        currentQ?.type === 'MULTIPLE_CHOICE_ICFES' ||
        (currentQ?.type as string) === 'MULTIPLE_CHOICE' ||
        currentQ?.type === 'IMAGE_WORD_MATCH'
      ? Boolean(selectedOption && selectedOption.trim().length > 0)
      : Boolean(writtenInput && writtenInput.trim().length > 0);

  const handleEvaluateCurrent = () => {
    if (!currentQ || isAnswered || currentQ.type === 'MATCH_PAIRS' || !hasCurrentAnswer) return;

    let correct = false;

    if (
      currentQ.type === 'FILL_IN_BLANK' ||
      currentQ.type === 'MULTIPLE_CHOICE_ICFES' ||
      (currentQ.type as string) === 'MULTIPLE_CHOICE' ||
      currentQ.type === 'IMAGE_WORD_MATCH'
    ) {
      const opts = Array.isArray(currentQ.options) ? currentQ.options : [];
      const hasExactOpt = opts.some(o => o.trim() === String(currentQ.correctAnswer).trim());
      correct = hasExactOpt
        ? selectedOption?.trim() === String(currentQ.correctAnswer).trim()
        : selectedOption?.toLowerCase().trim() === String(currentQ.correctAnswer).toLowerCase().trim();
    } else if (currentQ.type === 'SENTENCE_WRITING' || currentQ.type === 'WORD_BANK') {
      const result = evaluateLanguageInput(writtenInput, String(currentQ.correctAnswer), false);
      correct = result.isCorrect;
    } else if (currentQ.type === 'SPEAKING_PRONUNCIATION') {
      const result = evaluateLanguageInput(writtenInput, String(currentQ.correctAnswer), true);
      correct = result.isCorrect;
    }

    if (isTestOutMode) {
      setTestOutAnswers(prev => [
        ...prev,
        {
          questionId: currentQ.id,
          userAnswer: selectedOption || writtenInput,
        },
      ]);
    }

    if (isReviewMode) {
      setReviewAnswers(prev => [
        ...prev,
        {
          questionId: currentQ.id,
          userAnswer: selectedOption || writtenInput,
          isCorrect: correct,
        },
      ]);
    }

    setIsCorrect(correct);
    setIsAnswered(true);

    if (correct) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      addXP(10);
    } else if (!isWarmupQuestion) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      if (!wrongFirstTryIds.includes(currentQ.id)) {
        setWrongFirstTryIds(prev => [...prev, currentQ.id]);
      }
      if (!isTestOutMode && !isReviewMode && !requeuedIds.includes(currentQ.id)) {
        setRequeuedIds(prev => [...prev, currentQ.id]);
        setSessionQuestions(prev => [...prev, currentQ]);
      }
      if (!isProtectedZone && !isTestOutMode && !isReviewMode) {
        const hasLivesRemaining = loseLife();
        if (!hasLivesRemaining) {
          setShowNoLivesModal(true);
        }
      }
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    }
  };

  const handleNextQuestion = async () => {
    if (!isProtectedZone && !isTestOutMode && !isReviewMode && lives.currentLives <= 0) {
      setShowNoLivesModal(true);
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowQuickRule(false);

    const nextIdx = questionIdx + 1;
    const checkpointExp =
      !isTestOutMode && !isReviewMode && !isFastPace && nextIdx < baseQuestionCount
        ? (activeSublesson.explanations || []).find(
            e => e.placement === 'MID_CHECKPOINT' && (e.triggerQuestionIndex ?? 1) === nextIdx
          )
        : undefined;

    if (checkpointExp) {
      setCurrentExplanation(checkpointExp);
      setLessonPhase('CHECKPOINT');
      setQuestionIdx(nextIdx);
      setIsAnswered(false);
      setSelectedOption(null);
      setWrittenInput('');
      setMatchPairHadMistake(false);
      return;
    }

    if (nextIdx < currentQuestions.length) {
      setQuestionIdx(nextIdx);
      setIsAnswered(false);
      setSelectedOption(null);
      setWrittenInput('');
      setMatchPairHadMistake(false);
      return;
    }

    const computedScore = baseQuestionCount > 0
      ? Math.max(0, Math.round(((baseQuestionCount - wrongFirstTryIds.length) / baseQuestionCount) * 100))
      : 100;
    setFinalScore(computedScore);

    if (isReviewMode) {
      if (reviewAnswers.length > 0) {
        try {
          const res = await roadmapApiService.submitMistakeReview(reviewAnswers);
          setReviewResult(res);
          useRoadmapStore.getState().fetchTreeFromApi().catch(() => {});
          useUserStore.getState().syncWithBackend().catch(() => {});
        } catch {
          // fallback local summary
        }
      }
      registerDailyActivity('LESSON');
      setLessonPhase('COMPLETE');
      return;
    }

    if (isTestOutMode && node) {
      let passed = computedScore >= 80;
      let unlockedIds: string[] = [];
      try {
        const res = await roadmapApiService.submitNodeTestOut(node.id, testOutAnswers, computedScore);
        passed = res.passed;
        unlockedIds = res.unlockedNextNodes;
        setFinalScore(res.score);
      } catch {
        // fallback local score
      }
      setTestOutPassed(passed);
      if (passed) {
        passNodeTestOut(node.id, unlockedIds);
        registerDailyActivity('LESSON');
      }
      setLessonPhase('COMPLETE');
      return;
    }

    const summaryExp = !isFastPace
      ? (activeSublesson.explanations || []).find(e => e.placement === 'FINAL_SUMMARY')
      : undefined;
    if (summaryExp) {
      setCurrentExplanation(summaryExp);
      setLessonPhase('SUMMARY');
    } else if (node) {
      const { xpEarned } = completeSublesson(node.id, activeSublesson.id, computedScore, wrongFirstTryIds, baseQuestionCount);
      if (xpEarned > 0) addXP(xpEarned);
      registerDailyActivity('LESSON');
      setLessonPhase('COMPLETE');
    }
  };

  const handleSkipSpeakingInLesson = async () => {
    if (!currentQ) return;
    useUserStore.getState().pauseSpeakingFor15Min();
    setShowQuickRule(false);
    setIsAnswered(false);
    setSelectedOption(null);
    setWrittenInput('');

    const skippedBaseCount = currentQuestions
      .slice(questionIdx, baseQuestionCount)
      .filter(item => item.type === 'SPEAKING_PRONUNCIATION').length;
    const nextBase = Math.max(1, baseQuestionCount - skippedBaseCount);

    if (isTestOutMode) {
      const skippedAnswers = currentQuestions
        .slice(questionIdx)
        .filter(item => item.type === 'SPEAKING_PRONUNCIATION')
        .map(item => ({ questionId: item.id, userAnswer: 'SKIPPED_SPEAKING' }));
      setTestOutAnswers(prev => [...prev, ...skippedAnswers]);
    }

    const updatedQueue = currentQuestions.filter(
      (item, idx) => idx < questionIdx || item.type !== 'SPEAKING_PRONUNCIATION'
    );
    setSessionQuestions(updatedQueue);
    setBaseQuestionCount(nextBase);

    if (questionIdx < updatedQueue.length) {
      return;
    }

    const computedScore = nextBase > 0
      ? Math.max(0, Math.round(((nextBase - wrongFirstTryIds.length) / nextBase) * 100))
      : 100;
    setFinalScore(computedScore);

    if (isReviewMode) {
      if (reviewAnswers.length > 0) {
        try {
          const res = await roadmapApiService.submitMistakeReview(reviewAnswers);
          setReviewResult(res);
          useRoadmapStore.getState().fetchTreeFromApi().catch(() => {});
          useUserStore.getState().syncWithBackend().catch(() => {});
        } catch {
          // fallback
        }
      }
      registerDailyActivity('LESSON');
      setLessonPhase('COMPLETE');
      return;
    }

    if (node) {
      const { xpEarned } = completeSublesson(node.id, activeSublesson.id, computedScore, wrongFirstTryIds, nextBase);
      if (xpEarned > 0) addXP(xpEarned);
    }
    registerDailyActivity('LESSON');
    setLessonPhase('COMPLETE');
  };

  if (currentQuestions.length === 0 || !currentQ) {
    return (
      <View style={[styles.safeArea, { paddingTop: topPadding }]}>
        <View style={[styles.completedSublessonBox, { paddingBottom: bottomPadding + 20 }]}>
          <Text style={styles.completedSubTitle}>Sublección en preparación</Text>
          <Text style={styles.completedSubMeta}>
            Esta sublección aún no tiene ejercicios publicados en el CMS. Selecciona otra para continuar estudiando.
          </Text>
          <TouchableOpacity
            activeOpacity={0.88}
            onPress={() => {
              setLessonPhase('SUBLESSON_PICKER');
              setActiveSublesson(null);
            }}
            style={styles.finishSublessonBtn}
          >
            <Text style={styles.finishSublessonBtnText}>VOLVER A SUBLECCIONES</Text>
            <ArrowRight size={18} color="#1C1B1B" />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.safeArea, { paddingTop: topPadding }]}>
      {/* Header con Barra de Progreso */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => {
            if (isReviewMode && id === 'mistakes') {
              router.back();
              return;
            }
            setIsReviewMode(false);
            setIsTestOutMode(false);
            setLessonPhase('SUBLESSON_PICKER');
            setActiveSublesson(null);
          }}
          style={styles.headerCloseBtn}
        >
          <X size={20} color="#5E5E5E" />
        </TouchableOpacity>
        <View style={styles.progressBarTrack}>
          <View
            style={[
              styles.progressBarFill,
              { width: `${((questionIdx + 1) / Math.max(1, currentQuestions.length)) * 100}%` },
            ]}
          />
        </View>
        {(introTheory || (isReviewMode && currentQ?.explanation)) && (
          <TouchableOpacity
            onPress={() => setShowQuickRule(prev => !prev)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#FFF8E1', borderWidth: 1, borderColor: '#1C1B1B', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 }}
          >
            <Lightbulb size={13} color="#765A00" />
            <Text style={{ fontSize: 11, fontWeight: '900', color: '#1C1B1B' }}>
              {isReviewMode ? 'Pista' : 'Regla'}
            </Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={styles.livesBadge}
          onPress={() => setShowNoLivesModal(true)}
          activeOpacity={0.7}
        >
          <Heart size={16} color="#EF4444" fill={lives.currentLives > 0 ? "#EF4444" : "transparent"} />
          <Text style={styles.livesText}>{isProtectedZone || isReviewMode ? '∞' : lives.currentLives}</Text>
        </TouchableOpacity>
      </View>

      {currentQ && (
        <ScrollView
          contentContainerStyle={[styles.questionContent, { paddingBottom: 110 + bottomPadding }]}
          showsVerticalScrollIndicator={false}
        >
          {(isTestOutMode || isCurrentRetry || isReviewMode || isWarmupQuestion) && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              {isWarmupQuestion && (
                <Text style={{ backgroundColor: '#EEF2FF', color: '#3730A3', borderWidth: 1, borderColor: '#818CF8', fontSize: 10, fontWeight: '900', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 }}>
                  🔗 CALENTAMIENTO • {currentQ.nodeTitle || 'Tema anterior'}
                </Text>
              )}
              {isTestOutMode && (
                <Text style={{ backgroundColor: '#1C1B1B', color: '#E8B400', fontSize: 10, fontWeight: '900', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 }}>
                  ⚡ TEST-OUT (MÍN. 80%)
                </Text>
              )}
              {isReviewMode && (
                <Text style={{ backgroundColor: '#FEE2E2', color: '#991B1B', fontSize: 10, fontWeight: '900', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 }}>
                  🎯 REPASO INTELIGENTE{currentQ.nodeTitle ? ` • ${currentQ.nodeTitle}` : ''}
                </Text>
              )}
              {isCurrentRetry && (
                <Text style={{ backgroundColor: '#FEF3C7', color: '#92400E', fontSize: 10, fontWeight: '900', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 }}>
                  🔄 REPASO DE ERROR ANTERIOR
                </Text>
              )}
            </View>
          )}

          {showQuickRule && (introTheory || (isReviewMode && currentQ.explanation)) && (
            <View style={{ backgroundColor: '#FFF8E1', borderWidth: 2, borderColor: '#1C1B1B', borderRadius: 10, padding: 12, marginBottom: 14, gap: 6 }}>
              <Text style={{ fontSize: 12, fontWeight: '900', color: '#1C1B1B' }}>
                💡 {introTheory ? introTheory.title : 'Pista de Repaso'}
              </Text>
              <Text style={{ fontSize: 12, color: '#1A1A1A' }}>
                {introTheory ? introTheory.summaryShort || introTheory.conceptBreakdown : currentQ.explanation}
              </Text>
              {introTheory?.grammarFormula && (
                <Text style={{ fontSize: 11, fontWeight: '700', backgroundColor: '#FFFFFF', padding: 6 }}>{introTheory.grammarFormula}</Text>
              )}
            </View>
          )}

          {/* 1. MATCH PAIRS (EMPAREJAR PAREJAS) */}
          {currentQ.type === 'MATCH_PAIRS' && (
            <MatchPairsQuestion
              key={currentQ.id}
              prompt={currentQ.prompt}
              pairs={currentQ.options || currentQ.correctAnswer || {}}
              onMistake={() => setMatchPairHadMistake(true)}
              onComplete={(isDone) => {
                const noMistakes = isDone && !matchPairHadMistake;
                if (!noMistakes && !wrongFirstTryIds.includes(currentQ.id)) {
                  setWrongFirstTryIds(prev => [...prev, currentQ.id]);
                }
                if (isTestOutMode) {
                  setTestOutAnswers(prev => [...prev, { questionId: currentQ.id, userAnswer: 'PAIRS_COMPLETED' }]);
                }
                if (isReviewMode) {
                  setReviewAnswers(prev => [
                    ...prev,
                    { questionId: currentQ.id, userAnswer: noMistakes ? 'PAIRS_COMPLETED' : '', isCorrect: noMistakes },
                  ]);
                }
                setIsCorrect(isDone);
                setIsAnswered(true);
                if (isDone) addXP(10);
              }}
              disabled={isAnswered}
            />
          )}

          {/* 2. FILL IN THE BLANK (COMPLETAR ESPACIO) */}
          {currentQ.type === 'FILL_IN_BLANK' && (
            <FillInBlankQuestion
              key={currentQ.id}
              prompt={currentQ.prompt}
              contextText={currentQ.contextText}
              options={Array.isArray(currentQ.options) ? currentQ.options : []}
              selectedWord={selectedOption}
              onSelectWord={setSelectedOption}
              disabled={isAnswered}
            />
          )}

          {/* 3. MULTIPLE CHOICE ICFES & GENERAL */}
          {(currentQ.type === 'MULTIPLE_CHOICE_ICFES' || (currentQ.type as string) === 'MULTIPLE_CHOICE') && (
            <MultipleChoiceIcfesQuestion
              key={currentQ.id}
              prompt={currentQ.prompt}
              options={Array.isArray(currentQ.options) ? currentQ.options : []}
              selectedOption={selectedOption}
              onSelectOption={setSelectedOption}
              isAnswered={isAnswered}
              correctAnswer={String(currentQ.correctAnswer ?? '')}
              disabled={isAnswered}
            />
          )}

          {/* 4. WORD BANK & SENTENCE WRITING */}
          {(currentQ.type === 'WORD_BANK' ||
            (currentQ.type === 'SENTENCE_WRITING' && currentQ.scaffoldWordBank && Array.isArray(currentQ.options))) && (
            <WordBankQuestion
              key={currentQ.id}
              prompt={currentQ.prompt}
              contextText={currentQ.contextText}
              tokens={
                Array.isArray(currentQ.options)
                  ? currentQ.options
                  : Array.isArray(currentQ.options?.tokens)
                  ? currentQ.options.tokens
                  : String(currentQ.correctAnswer ?? '').split(' ')
              }
              distractors={Array.isArray(currentQ.options?.distractors) ? currentQ.options.distractors : []}
              value={writtenInput}
              onChangeValue={setWrittenInput}
              disabled={isAnswered}
            />
          )}

          {currentQ.type === 'SENTENCE_WRITING' && !(currentQ.scaffoldWordBank && Array.isArray(currentQ.options)) && (
            <SentenceWritingQuestion
              key={currentQ.id}
              prompt={currentQ.prompt}
              correctAnswer={String(currentQ.correctAnswer ?? '')}
              value={writtenInput}
              onChangeValue={setWrittenInput}
              disabled={isAnswered}
            />
          )}

          {/* 5. SPEAKING PRONUNCIATION (PRÁCTICA ORAL) */}
          {currentQ.type === 'SPEAKING_PRONUNCIATION' && (
            <SpeakingPronunciationQuestion
              key={currentQ.id}
              prompt={currentQ.prompt}
              targetSentence={String(currentQ.correctAnswer || currentQ.contextText || '')}
              recordedText={writtenInput}
              onRecordResult={setWrittenInput}
              onSkipSpeaking={handleSkipSpeakingInLesson}
              disabled={isAnswered}
            />
          )}

          {/* 6. IMAGE WORD MATCH (VOCABULARIO VISUAL) */}
          {currentQ.type === 'IMAGE_WORD_MATCH' && (
            <ImageWordMatchQuestion
              key={currentQ.id}
              prompt={currentQ.prompt}
              imageUrl={currentQ.mediaUrl}
              options={Array.isArray(currentQ.options) ? currentQ.options : []}
              selectedOption={selectedOption}
              onSelectOption={setSelectedOption}
              isAnswered={isAnswered}
              correctAnswer={String(currentQ.correctAnswer ?? '')}
              disabled={isAnswered}
            />
          )}

          {/* Banner de Retroalimentación de la Evaluación */}
          {isAnswered && (
            <View style={[styles.feedbackBanner, isCorrect ? styles.feedbackCorrect : styles.feedbackWrong]}>
              <View style={styles.feedbackHeaderRow}>
                {isCorrect ? <CheckCircle2 size={22} color="#16A34A" /> : <XCircle size={22} color="#BA1A1A" />}
                <Text style={[styles.feedbackTitle, isCorrect ? styles.feedbackTitleGreen : styles.feedbackTitleRed]}>
                  {isCorrect ? '¡CORRECTO! (+10 XP)' : 'RESPUESTA INCORRECTA'}
                </Text>
              </View>
              {currentQ.explanation && (
                <Text style={styles.feedbackExplanation}>{currentQ.explanation}</Text>
              )}
            </View>
          )}
        </ScrollView>
      )}

      {/* Footer de Acción Inferior */}
      <View style={[styles.footer, { paddingBottom: bottomPadding }]}>
        {!isAnswered ? (
          currentQ?.type === 'MATCH_PAIRS' ? (
            <View style={[styles.actionBtn, { opacity: 0.55 }]}>
              <Text style={styles.actionBtnText}>EMPAREJA TODOS LOS PARES</Text>
            </View>
          ) : (
            <TouchableOpacity
              activeOpacity={0.88}
              disabled={!hasCurrentAnswer}
              onPress={handleEvaluateCurrent}
              style={[styles.actionBtn, !hasCurrentAnswer && { opacity: 0.5 }]}
            >
              <Text style={styles.actionBtnText}>COMPROBAR</Text>
            </TouchableOpacity>
          )
        ) : (
          <TouchableOpacity
            activeOpacity={0.88}
            onPress={handleNextQuestion}
            style={styles.nextBtn}
          >
            <Text style={styles.nextBtnText}>CONTINUAR</Text>
            <ArrowRight size={20} color="#FFFFFF" />
          </TouchableOpacity>
        )}
      </View>

      <NoLivesModal
        visible={showNoLivesModal}
        onClose={() => setShowNoLivesModal(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FDF8F8',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  emptyTitle: {
    color: '#1C1B1B',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: SPACING.md,
  },
  backBtn: {
    backgroundColor: '#E8B400',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 14,
  },
  backBtnText: {
    color: '#1C1B1B',
    fontWeight: '800',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
    backgroundColor: '#FFFFFF',
  },
  headerCloseBtn: {
    padding: 6,
    borderRadius: 12,
    backgroundColor: '#F1EDEC',
  },
  headerTitleBox: {
    flex: 1,
  },
  nodeCategoryTag: {
    fontSize: 10,
    fontWeight: '900',
    color: '#765A00',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  nodeMainTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1C1B1B',
  },
  livesBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFF0F0',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  livesText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#EF4444',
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
    backgroundColor: '#16A34A',
    borderRadius: 4,
  },
  sublessonsList: {
    padding: SPACING.md,
  },
  nodeIntroCard: {
    backgroundColor: '#FFFFFF',
    padding: SPACING.md,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    marginBottom: SPACING.md,
    ...SHADOWS.card,
  },
  nodeIntroDesc: {
    fontSize: 14,
    color: '#49454F',
    lineHeight: 20,
    marginBottom: 8,
  },
  paceTag: {
    backgroundColor: '#FFF9E6',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  paceTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#765A00',
  },
  sublessonsHeading: {
    fontSize: 12,
    fontWeight: '900',
    color: '#765A00',
    letterSpacing: 0.8,
    marginBottom: SPACING.sm,
    marginLeft: 4,
  },
  sublessonCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: SPACING.md,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#E0E0E0',
    marginBottom: SPACING.sm,
    gap: 12,
    ...SHADOWS.card,
  },
  sublessonCardDone: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
  },
  sublessonOrderCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFF9E6',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E8B400',
  },
  sublessonOrderText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#765A00',
  },
  sublessonInfo: {
    flex: 1,
  },
  sublessonTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1C1B1B',
    marginBottom: 2,
  },
  sublessonMeta: {
    fontSize: 12,
    color: '#5E5E5E',
  },
  startSublessonBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#E8B400',
    justifyContent: 'center',
    alignItems: 'center',
  },
  questionContent: {
    padding: SPACING.md,
  },
  feedbackBanner: {
    borderRadius: 18,
    padding: SPACING.md,
    marginTop: SPACING.lg,
    borderWidth: 1.5,
  },
  feedbackCorrect: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
  },
  feedbackWrong: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
  },
  feedbackHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  feedbackTitle: {
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  feedbackTitleGreen: {
    color: '#16A34A',
  },
  feedbackTitleRed: {
    color: '#BA1A1A',
  },
  feedbackExplanation: {
    fontSize: 13,
    color: '#49454F',
    lineHeight: 18,
    marginTop: 4,
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
    paddingHorizontal: SPACING.md,
    paddingTop: 12,
  },
  actionBtn: {
    backgroundColor: '#E8B400',
    paddingVertical: 16,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.card,
  },
  actionBtnText: {
    color: '#1C1B1B',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  nextBtn: {
    backgroundColor: '#16A34A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 18,
    gap: 8,
    ...SHADOWS.card,
  },
  nextBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  completedSublessonBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  completedSubTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#1C1B1B',
    marginTop: 16,
  },
  completedSubMeta: {
    fontSize: 14,
    color: '#5E5E5E',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
  xpRewardPill: {
    backgroundColor: '#FFF9E6',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E8B400',
    marginVertical: 20,
  },
  xpRewardText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#765A00',
  },
  finishSublessonBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E8B400',
    paddingVertical: 16,
    paddingHorizontal: 28,
    borderRadius: 18,
    gap: 10,
    ...SHADOWS.card,
  },
  finishSublessonBtnText: {
    color: '#1C1B1B',
    fontSize: 15,
    fontWeight: '900',
  },
  pinWidgetAfterLessonBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 14,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  pinWidgetAfterLessonText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#765A00',
  },
});
