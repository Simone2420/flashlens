import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Trophy,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  TrendingUp,
  RotateCcw,
  Check,
  Briefcase,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { COLORS, SPACING, SHADOWS } from '../../src/constants/theme';
import { useUserStore } from '../../src/store/useUserStore';
import { useRoadmapStore } from '../../src/store/useRoadmapStore';
import { useFlashcardStore } from '../../src/store/useFlashcardStore';
import {
  CAREER_GOALS,
  CAREER_STAGES,
  CAREER_TRACKS,
} from '../../src/components/onboarding/CareerProfilingModal';
import { CareerTrack, CEFRLevel, LearningPace } from '../../src/types';

export default function DiagnosticResultScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    total?: string;
    correct?: string;
    percentage?: string;
    level?: string;
    pace?: string;
    phonetics?: string;
    phoneticsTotal?: string;
    grammar?: string;
    grammarTotal?: string;
    vocab?: string;
    vocabTotal?: string;
    reading?: string;
    readingTotal?: string;
    production?: string;
    productionTotal?: string;
    unlocked?: string;
    weak?: string;
  }>();

  const { profile, setDiagnosedLevel, setLearningPace, updatePreferences } = useUserStore();
  const { recalculatePaceTransition, applyDiagnosticLevel, fetchTreeFromApi } = useRoadmapStore();

  const total = Number(params.total) || 18;
  const correct = Number(params.correct) || 0;
  const percentage = Number(params.percentage) || 0;
  const rawLevel = params.level as string | undefined;
  const level: CEFRLevel = (rawLevel as CEFRLevel) || 'A1';
  const defaultPace: LearningPace = (params.pace as LearningPace) || 'MEDIUM';
  const unlockedNodes = params.unlocked ? params.unlocked.split(',').filter(Boolean) : [];
  const weakAreas = params.weak ? params.weak.split(',').filter(Boolean) : [];

  const [selectedPace, setSelectedPace] = useState<LearningPace>(defaultPace);
  const [selectedStage, setSelectedStage] = useState<string>(profile.stage || 'Universitario');
  const [selectedTrack, setSelectedTrack] = useState<CareerTrack>(profile.careerTrack || 'GENERAL');
  const [selectedGoal, setSelectedGoal] = useState<string>(profile.goal || 'Trabajo / Prácticas');
  const [savingProfile, setSavingProfile] = useState(false);

  const handleConfirmAndApply = async () => {
    if (savingProfile) return;
    setSavingProfile(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setDiagnosedLevel(level);
    setLearningPace(selectedPace);
    applyDiagnosticLevel(level, unlockedNodes);
    recalculatePaceTransition(selectedPace);

    try {
      await updatePreferences({
        stage: selectedStage,
        career_track: selectedTrack,
        goal: selectedGoal,
        learning_pace: selectedPace,
      });
    } catch {
      // Guardar localmente si está offline para no bloquear el paso a la ruta
      useUserStore.setState((state) => ({
        profile: {
          ...state.profile,
          stage: selectedStage,
          careerTrack: selectedTrack,
          goal: selectedGoal,
          learningPace: selectedPace,
        },
      }));
    }

    await Promise.allSettled([
      fetchTreeFromApi(),
      useFlashcardStore.getState().fetchCardsFromApi(),
    ]);

    setSavingProfile(false);
    router.replace({
      pathname: '/(tabs)/roadmap' as any,
      params: {
        focusNode: level === 'A2' ? 'a2_node_11' : 'a1_node_1',
      },
    });
  };

  const topPadding = Math.max(insets.top, Platform.OS === 'android' ? 24 : 0);
  const bottomPadding = Math.max(insets.bottom, 24);

  return (
    <View style={styles.safeAreaContainer}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: topPadding + SPACING.sm,
            paddingBottom: bottomPadding + 50,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Tarjeta de Felicitación */}
        <View style={styles.resultCard}>
          <View style={styles.trophyCircle}>
            <Trophy size={44} color="#765A00" />
          </View>
          <Text style={styles.resultTitle}>¡Diagnóstico Completado!</Text>
          <Text style={styles.resultSubtitle}>
            Evaluación adaptativa de {total} preguntas completada con éxito.
          </Text>

          <View style={styles.scoreRow}>
            <View style={styles.scoreBox}>
              <Text style={styles.scoreValue}>{percentage}%</Text>
              <Text style={styles.scoreLabel}>Aciertos ({correct}/{total})</Text>
            </View>

            <View style={styles.scoreBox}>
              <Text style={styles.levelValue}>{level}</Text>
              <Text style={styles.scoreLabel}>Nivel Calibrado</Text>
            </View>
          </View>

          {level === 'A2' ? (
            <View style={styles.a2BadgeBanner}>
              <Sparkles size={16} color="#765A00" />
              <Text style={styles.a2BadgeBannerText}>
                ¡Excelente! Desbloqueas las lecciones del nivel A2 directamente.
              </Text>
            </View>
          ) : (
            <View style={styles.a1BadgeBanner}>
              <CheckCircle2 size={16} color="#16A34A" />
              <Text style={styles.a1BadgeBannerText}>
                Comenzarás con bases sólidas desde A1 con andamiaje guiado.
              </Text>
            </View>
          )}
        </View>

        {/* Desglose por Secciones */}
        <Text style={styles.sectionHeading}>DESGLOSE POR ÁREA EVALUADA</Text>
        <View style={styles.breakdownCard}>
          <View style={styles.breakdownRow}>
            <Text style={styles.breakdownLabel}>🔊 Fonética & Discriminación Auditiva</Text>
            <Text style={styles.breakdownScore}>{params.phonetics || '0'}/{params.phoneticsTotal || '2'}</Text>
          </View>
          <View style={styles.breakdownRow}>
            <Text style={styles.breakdownLabel}>📐 Estructuras Gramaticales A1-A2</Text>
            <Text style={styles.breakdownScore}>{params.grammar || '0'}/{params.grammarTotal || '6'}</Text>
          </View>
          <View style={styles.breakdownRow}>
            <Text style={styles.breakdownLabel}>📚 Vocabulario & Subcategorías Abstractas</Text>
            <Text style={styles.breakdownScore}>{params.vocab || '0'}/{params.vocabTotal || '4'}</Text>
          </View>
          <View style={styles.breakdownRow}>
            <Text style={styles.breakdownLabel}>📖 Lectura y Comprensión Contextual</Text>
            <Text style={styles.breakdownScore}>{params.reading || '0'}/{params.readingTotal || '4'}</Text>
          </View>
          <View style={styles.breakdownRow}>
            <Text style={styles.breakdownLabel}>✍️ Producción Escrita y Construcción</Text>
            <Text style={styles.breakdownScore}>{params.production || '0'}/{params.productionTotal || '2'}</Text>
          </View>
          {weakAreas.length > 0 && (
            <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#EAEAEA' }}>
              <Text style={{ fontSize: 11, fontWeight: '900', color: '#765A00' }}>
                🎯 Áreas prioritarias a reforzar: {weakAreas.join(' • ')}
              </Text>
            </View>
          )}
        </View>

        {/* Selector de Ritmo Calibrado */}
        <Text style={styles.sectionHeading}>CONFIRMA TU RITMO DE APRENDIZAJE</Text>
        <View style={styles.pacesContainer}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              Haptics.selectionAsync();
              setSelectedPace('SLOW');
            }}
            style={[
              styles.paceCard,
              selectedPace === 'SLOW' && styles.paceCardSelected,
            ]}
          >
            <Text style={styles.paceEmoji}>🐢</Text>
            <View style={styles.paceInfo}>
              <Text style={styles.paceTitle}>
                Ritmo Lento (SLOW) {defaultPace === 'SLOW' && '★ Sugerido'}
              </Text>
              <Text style={styles.paceDesc}>
                Andamiaje guiado con pistas léxicas • Meta 15 XP / día.
              </Text>
            </View>
            <View style={[styles.radioCircle, selectedPace === 'SLOW' && styles.radioCircleActive]}>
              {selectedPace === 'SLOW' && <Check size={14} color="#1C1B1B" />}
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              Haptics.selectionAsync();
              setSelectedPace('MEDIUM');
            }}
            style={[
              styles.paceCard,
              selectedPace === 'MEDIUM' && styles.paceCardSelected,
            ]}
          >
            <Text style={styles.paceEmoji}>⚖️</Text>
            <View style={styles.paceInfo}>
              <Text style={styles.paceTitle}>
                Ritmo Medio (MEDIUM) {defaultPace === 'MEDIUM' && '★ Sugerido'}
              </Text>
              <Text style={styles.paceDesc}>
                Andamiaje equilibrado y casillas elásticas • Meta 30 XP / día.
              </Text>
            </View>
            <View style={[styles.radioCircle, selectedPace === 'MEDIUM' && styles.radioCircleActive]}>
              {selectedPace === 'MEDIUM' && <Check size={14} color="#1C1B1B" />}
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              Haptics.selectionAsync();
              setSelectedPace('FAST');
            }}
            style={[
              styles.paceCard,
              selectedPace === 'FAST' && styles.paceCardSelected,
            ]}
          >
            <Text style={styles.paceEmoji}>⚡</Text>
            <View style={styles.paceInfo}>
              <Text style={styles.paceTitle}>
                Ritmo Rápido (FAST) {defaultPace === 'FAST' && '★ Sugerido'}
              </Text>
              <Text style={styles.paceDesc}>
                Producción oral y escrita directa • Meta 50 XP / día.
              </Text>
            </View>
            <View style={[styles.radioCircle, selectedPace === 'FAST' && styles.radioCircleActive]}>
              {selectedPace === 'FAST' && <Check size={14} color="#1C1B1B" />}
            </View>
          </TouchableOpacity>
        </View>

        {/* Perfil de Carrera y Objetivo (Personalización v1.2) */}
        <Text style={styles.sectionHeading}>PERSONALIZA TU RUTA (CARRERA Y OBJETIVO)</Text>
        <View style={styles.careerCard}>
          <View style={styles.careerHeader}>
            <View style={styles.careerIconBox}>
              <Briefcase size={18} color="#166534" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.careerTitle}>Adapta tu Preámbulo A2 y vocabulario</Text>
              <Text style={styles.careerSubtitle}>
                Opcional: desbloquea lecciones y tarjetas enfocadas en tu área.
              </Text>
            </View>
          </View>

          <Text style={styles.careerSubLabel}>1. Etapa actual</Text>
          <View style={styles.careerPillsGrid}>
            {CAREER_STAGES.map((s) => {
              const active = selectedStage === s;
              return (
                <TouchableOpacity
                  key={s}
                  activeOpacity={0.8}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setSelectedStage(s);
                  }}
                  style={[styles.careerPill, active && styles.careerPillActive]}
                >
                  <Text style={[styles.careerPillText, active && styles.careerPillTextActive]}>
                    {s}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.careerSubLabel}>2. Área / Carrera de profundización</Text>
          <View style={{ gap: 8 }}>
            {CAREER_TRACKS.map((t) => {
              const active = selectedTrack === t.id;
              return (
                <TouchableOpacity
                  key={t.id}
                  activeOpacity={0.82}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setSelectedTrack(t.id);
                  }}
                  style={[styles.trackRow, active && styles.trackRowActive]}
                >
                  <View style={[styles.trackEmojiBox, active && styles.trackEmojiBoxActive]}>
                    <Text style={{ fontSize: 18 }}>{t.emoji}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.trackTitle, active && styles.trackTitleActive]}>
                      {t.label}
                    </Text>
                    <Text style={styles.trackDesc}>{t.desc}</Text>
                  </View>
                  {active && (
                    <View style={styles.trackCheck}>
                      <Check size={13} color="#FFFFFF" strokeWidth={3} />
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.careerSubLabel}>3. Objetivo principal</Text>
          <View style={styles.careerPillsGrid}>
            {CAREER_GOALS.map((g) => {
              const active = selectedGoal === g;
              return (
                <TouchableOpacity
                  key={g}
                  activeOpacity={0.8}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setSelectedGoal(g);
                  }}
                  style={[styles.careerPill, active && styles.careerPillActive]}
                >
                  <Text style={[styles.careerPillText, active && styles.careerPillTextActive]}>
                    {g}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Banner de Seguridad y Preservación de Progreso */}
        <View style={styles.progressSafetyCard}>
          <View style={styles.progressSafetyIconWrap}>
            <CheckCircle2 size={18} color="#15803D" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.progressSafetyTitle}>Tu progreso previo está 100% seguro</Text>
            <Text style={styles.progressSafetyText}>
              Las lecciones que ya completaste, tus estrellas y tus XP acumulados se conservan intactos. Esta recalibración solo ajusta las sugerencias pedagógicas y el nivel en tu perfil.
            </Text>
          </View>
        </View>

        {/* Botón Final para Aceptar el Nivel */}
        <TouchableOpacity
          activeOpacity={0.88}
          disabled={savingProfile}
          onPress={handleConfirmAndApply}
          style={[styles.confirmLevelBtn, savingProfile && { opacity: 0.7 }]}
        >
          <Sparkles size={20} color="#1C1B1B" />
          <Text style={styles.confirmLevelBtnText}>
            {savingProfile
              ? 'GUARDANDO TU RUTA...'
              : `ACEPTAR NIVEL ${level} Y COMENZAR`}
          </Text>
          <ArrowRight size={20} color="#1C1B1B" />
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeAreaContainer: {
    flex: 1,
    backgroundColor: '#FDF8F8',
  },
  content: {
    padding: SPACING.lg,
  },
  resultCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: SPACING.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    marginBottom: SPACING.lg,
    ...SHADOWS.card,
  },
  trophyCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#FFF8E1',
    borderWidth: 2,
    borderColor: '#E8B400',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  resultTitle: {
    color: '#1C1B1B',
    fontSize: 22,
    fontWeight: '900',
  },
  resultSubtitle: {
    color: '#5E5E5E',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 4,
  },
  scoreRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    marginTop: SPACING.lg,
    borderTopWidth: 1,
    borderTopColor: '#F1EDEC',
    paddingTop: SPACING.md,
  },
  scoreBox: {
    alignItems: 'center',
  },
  scoreValue: {
    color: '#1C1B1B',
    fontSize: 26,
    fontWeight: '900',
  },
  levelValue: {
    color: '#765A00',
    fontSize: 26,
    fontWeight: '900',
  },
  scoreLabel: {
    color: '#5E5E5E',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  a2BadgeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF8E1',
    borderWidth: 1,
    borderColor: '#E8B400',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: SPACING.md,
    gap: 8,
  },
  a2BadgeBannerText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#765A00',
    flex: 1,
  },
  a1BadgeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: SPACING.md,
    gap: 8,
  },
  a1BadgeBannerText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#16A34A',
    flex: 1,
  },
  sectionHeading: {
    color: '#1C1B1B',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  breakdownCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    marginBottom: SPACING.lg,
    gap: 10,
    ...SHADOWS.card,
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  breakdownLabel: {
    color: '#5E5E5E',
    fontSize: 13,
    fontWeight: '600',
  },
  breakdownScore: {
    color: '#1C1B1B',
    fontSize: 14,
    fontWeight: '800',
  },
  pacesContainer: {
    gap: 10,
    marginBottom: SPACING.xl,
  },
  paceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1.5,
    borderColor: '#E0E0E0',
    gap: 12,
  },
  paceCardSelected: {
    borderColor: '#E8B400',
    backgroundColor: '#FFFDF5',
  },
  paceEmoji: {
    fontSize: 24,
  },
  paceInfo: {
    flex: 1,
  },
  paceTitle: {
    color: '#1C1B1B',
    fontSize: 14,
    fontWeight: '800',
  },
  paceDesc: {
    color: '#5E5E5E',
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  radioCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: '#CCCCCC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleActive: {
    borderColor: '#E8B400',
    backgroundColor: '#E8B400',
  },
  confirmLevelBtn: {
    backgroundColor: '#E8B400',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 16,
    gap: 10,
    ...SHADOWS.card,
  },
  confirmLevelBtnText: {
    color: '#1C1B1B',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  progressSafetyCard: {
    backgroundColor: '#F0FDF4',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    padding: SPACING.md,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: SPACING.lg,
  },
  progressSafetyIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  progressSafetyTitle: {
    color: '#166534',
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 3,
  },
  progressSafetyText: {
    color: '#15803D',
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '500',
  },
  careerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    padding: SPACING.md,
    marginBottom: SPACING.lg,
    ...SHADOWS.card,
  },
  careerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  careerIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  careerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1C1B1B',
  },
  careerSubtitle: {
    fontSize: 11,
    color: '#5E5E5E',
    marginTop: 1,
  },
  careerSubLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#5E5E5E',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 12,
    marginBottom: 8,
  },
  careerPillsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  careerPill: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    backgroundColor: '#FDF8F8',
  },
  careerPillActive: {
    backgroundColor: '#FFF8E1',
    borderColor: '#E8B400',
    borderWidth: 1.5,
  },
  careerPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1C1B1B',
  },
  careerPillTextActive: {
    color: '#765A00',
    fontWeight: '800',
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    backgroundColor: '#FFFFFF',
  },
  trackRowActive: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
    borderWidth: 1.5,
  },
  trackEmojiBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F7F3F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackEmojiBoxActive: {
    backgroundColor: '#DCFCE7',
  },
  trackTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1C1B1B',
  },
  trackTitleActive: {
    color: '#166534',
  },
  trackDesc: {
    fontSize: 11,
    color: '#5E5E5E',
  },
  trackCheck: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
