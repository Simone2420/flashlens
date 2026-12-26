import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Trophy, Volume2, X, ArrowRight, RotateCcw } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import type { Flashcard } from '../../types';
import { buildVerbQuizSession, VerbQuizQuestion } from '../../services/verbConjugationEngine';
import { AudioService } from '../../services/audioService';
import { useUserStore } from '../../store/useUserStore';
import { apiClient } from '../../services/api/apiClient';
import { AudioSpeedPill } from '../common/AudioSpeedPill';

interface VerbFormsQuizModalProps {
  visible: boolean;
  cards: Flashcard[];
  onClose: () => void;
}

export const VerbFormsQuizModal: React.FC<VerbFormsQuizModalProps> = ({
  visible,
  cards,
  onClose,
}) => {
  const audioPlaybackRate = useUserStore((s) => s.audioPlaybackRate);
  const addXP = useUserStore((s) => s.addXP);

  const [questions, setQuestions] = useState<VerbQuizQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [done, setDone] = useState(false);

  const resetQuiz = () => {
    setQuestions(buildVerbQuizSession(cards, 8));
    setIndex(0);
    setSelected(null);
    setCorrectCount(0);
    setDone(false);
  };

  useEffect(() => {
    if (visible) {
      resetQuiz();
    }
  }, [visible]);

  const current = questions[index];

  const handlePick = (option: string) => {
    if (!current || selected !== null) return;
    setSelected(option);
    const isCorrect = option === current.correctAnswer;
    if (isCorrect) {
      setCorrectCount((c) => c + 1);
      addXP(5);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
    AudioService.speak(
      `${current.base}, ${current.past}, ${current.participle}`,
      { language: 'en-US', rate: audioPlaybackRate }
    );
    apiClient
      .post(`/reviews/${current.cardId}/rate`, {
        rating: isCorrect ? 'GOOD' : 'AGAIN',
        source: 'VERB_QUIZ',
      })
      .catch(() => {});
  };

  const handleNext = () => {
    if (index + 1 < questions.length) {
      setIndex((i) => i + 1);
      setSelected(null);
    } else {
      setDone(true);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>⚡ Quiz Verbos V1 → V2 → V3</Text>
              {questions.length > 0 && !done && (
                <Text style={styles.subtitle}>
                  Pregunta {index + 1} de {questions.length}
                </Text>
              )}
            </View>
            <View style={styles.headerRight}>
              <AudioSpeedPill compact />
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <X size={16} color="#1C1B1B" />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.body}>
            {questions.length === 0 ? (
              <View style={styles.cardBox}>
                <Text style={styles.doneTitle}>Faltan verbos para el quiz</Text>
                <Text style={styles.doneSub}>
                  Desbloquea al menos 4 verbos con formas V1 / V2 / V3 en el Roadmap o Mazo para activar este reto.
                </Text>
                <TouchableOpacity onPress={onClose} style={styles.primaryBtn}>
                  <Text style={styles.primaryBtnText}>Entendido</Text>
                </TouchableOpacity>
              </View>
            ) : done ? (
              <View style={styles.cardBox}>
                <View style={styles.trophyCircle}>
                  <Trophy size={26} color="#B8860B" />
                </View>
                <Text style={styles.doneTitle}>¡Quiz completado!</Text>
                <Text style={styles.doneSub}>
                  Aciertos: {correctCount}/{questions.length} (
                  {Math.round((correctCount / questions.length) * 100)}%) · +{correctCount * 5} XP
                </Text>
                <View style={styles.doneActions}>
                  <TouchableOpacity onPress={resetQuiz} style={styles.primaryBtn}>
                    <RotateCcw size={13} color="#1C1B1B" />
                    <Text style={styles.primaryBtnText}>Repetir</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={onClose} style={styles.secondaryBtn}>
                    <Text style={styles.secondaryBtnText}>Cerrar</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : current ? (
              <View style={{ gap: 12 }}>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${((index + (selected ? 1 : 0)) / questions.length) * 100}%` },
                    ]}
                  />
                </View>

                <View style={styles.promptCard}>
                  <Text style={styles.promptTranslation}>
                    {current.translation} ({current.isIrregular ? 'IRREGULAR' : 'REGULAR'})
                  </Text>
                  <View style={styles.slotsRow}>
                    <View style={styles.slotBox}>
                      <Text style={styles.slotLabel}>V1</Text>
                      <Text style={styles.slotValue}>{current.base}</Text>
                    </View>
                    <View
                      style={[
                        styles.slotBox,
                        current.targetSlot === 'past' && styles.slotTarget,
                      ]}
                    >
                      <Text style={styles.slotLabel}>V2 · Past</Text>
                      <Text style={styles.slotValue}>
                        {current.targetSlot === 'past' && !selected ? '¿?' : current.past}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.slotBox,
                        current.targetSlot === 'participle' && styles.slotTarget,
                      ]}
                    >
                      <Text style={styles.slotLabel}>V3 · Part.</Text>
                      <Text style={styles.slotValue}>
                        {current.targetSlot === 'participle' && !selected ? '¿?' : current.participle}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={styles.optionsGrid}>
                  {current.options.map((opt) => {
                    const isPicked = selected === opt;
                    const isRight = opt === current.correctAnswer;
                    return (
                      <TouchableOpacity
                        key={opt}
                        disabled={selected !== null}
                        activeOpacity={0.8}
                        onPress={() => handlePick(opt)}
                        style={[
                          styles.optBtn,
                          selected !== null && isRight && styles.optCorrect,
                          selected !== null && !isRight && isPicked && styles.optWrong,
                        ]}
                      >
                        <Text style={styles.optText}>{opt}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {selected !== null && (
                  <View style={styles.footerActions}>
                    <TouchableOpacity
                      onPress={() =>
                        AudioService.speak(
                          `${current.base}, ${current.past}, ${current.participle}`,
                          { language: 'en-US', rate: audioPlaybackRate }
                        )
                      }
                      style={styles.secondaryBtn}
                    >
                      <Volume2 size={14} color="#1C1B1B" />
                      <Text style={styles.secondaryBtnText}>3 formas</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={handleNext} style={styles.primaryBtn}>
                      <Text style={styles.primaryBtnText}>
                        {index + 1 < questions.length ? 'Siguiente' : 'Ver resultado'}
                      </Text>
                      <ArrowRight size={14} color="#1C1B1B" />
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            ) : null}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 16,
  },
  sheet: {
    backgroundColor: '#FDF8F8',
    borderWidth: 2,
    borderColor: '#1C1B1B',
    borderRadius: 18,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    padding: 12,
    backgroundColor: '#FFFDF7',
    borderBottomWidth: 2,
    borderBottomColor: '#1C1B1B',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 13,
    fontWeight: '900',
    color: '#1C1B1B',
  },
  subtitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#5E5E5E',
  },
  closeBtn: {
    padding: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#1C1B1B',
    borderRadius: 8,
  },
  body: {
    padding: 14,
  },
  progressTrack: {
    height: 6,
    backgroundColor: '#E0E0E0',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#E8B400',
  },
  promptCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#1C1B1B',
    borderRadius: 12,
    padding: 12,
    gap: 8,
    alignItems: 'center',
  },
  promptTranslation: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5E5E5E',
  },
  slotsRow: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
  },
  slotBox: {
    flex: 1,
    backgroundColor: '#F1EDEC',
    borderWidth: 1.5,
    borderColor: '#1C1B1B',
    borderRadius: 10,
    padding: 8,
    alignItems: 'center',
  },
  slotTarget: {
    backgroundColor: '#FFD400',
  },
  slotLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#5E5E5E',
  },
  slotValue: {
    fontSize: 12,
    fontWeight: '900',
    color: '#1C1B1B',
    marginTop: 2,
  },
  optionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  optBtn: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#1C1B1B',
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  optCorrect: {
    backgroundColor: '#BBF7D0',
    borderColor: '#15803D',
  },
  optWrong: {
    backgroundColor: '#FECDD3',
    borderColor: '#BE123C',
  },
  optText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#1C1B1B',
  },
  footerActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFD400',
    borderWidth: 1.5,
    borderColor: '#1C1B1B',
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 14,
  },
  primaryBtnText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#1C1B1B',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#1C1B1B',
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 14,
  },
  secondaryBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1C1B1B',
  },
  cardBox: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#1C1B1B',
    borderRadius: 12,
    padding: 18,
    alignItems: 'center',
    gap: 10,
  },
  trophyCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFF8E1',
    borderWidth: 1.5,
    borderColor: '#1C1B1B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#1C1B1B',
  },
  doneSub: {
    fontSize: 12,
    color: '#5E5E5E',
    textAlign: 'center',
  },
  doneActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
});
