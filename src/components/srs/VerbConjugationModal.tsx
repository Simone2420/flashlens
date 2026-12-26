import React, { useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { Volume2, X } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import type { Flashcard } from '../../types';
import { buildConjugationTable } from '../../services/verbConjugationEngine';
import { AudioService } from '../../services/audioService';
import { useUserStore } from '../../store/useUserStore';
import { AudioSpeedPill } from '../common/AudioSpeedPill';

interface VerbConjugationModalProps {
  visible: boolean;
  card: Flashcard | null;
  onClose: () => void;
}

export const VerbConjugationModal: React.FC<VerbConjugationModalProps> = ({
  visible,
  card,
  onClose,
}) => {
  const audioPlaybackRate = useUserStore((s) => s.audioPlaybackRate);

  const table = useMemo(() => {
    if (!card) return null;
    return buildConjugationTable(card.verbForms, card.targetWord);
  }, [card]);

  if (!card || !table) return null;

  const speak = (text: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    AudioService.speak(text, { language: 'en-US', rate: audioPlaybackRate });
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <View style={styles.titleRow}>
                <Text style={styles.title}>📐 {table.base}</Text>
                <View
                  style={[
                    styles.typeBadge,
                    { backgroundColor: table.isIrregular ? '#FDE68A' : '#DCFCE7' },
                  ]}
                >
                  <Text style={styles.typeBadgeText}>
                    {table.isIrregular ? 'IRREGULAR' : 'REGULAR'}
                  </Text>
                </View>
              </View>
              <Text style={styles.subtitle} numberOfLines={1}>
                {card.primaryTranslation || card.nativeTranslation}
              </Text>
            </View>
            <View style={styles.headerRight}>
              <AudioSpeedPill compact />
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <X size={16} color="#1C1B1B" />
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            <View style={styles.formsRow}>
              {[
                { label: 'V1 · Base', value: table.base },
                { label: 'V2 · Pasado', value: table.past },
                { label: 'V3 · Part.', value: table.participle },
              ].map((slot) => (
                <TouchableOpacity
                  key={slot.label}
                  activeOpacity={0.8}
                  onPress={() => speak(slot.value)}
                  style={styles.formCard}
                >
                  <Text style={styles.formLabel}>{slot.label}</Text>
                  <View style={styles.formValRow}>
                    <Text style={styles.formVal} numberOfLines={1}>
                      {slot.value}
                    </Text>
                    <Volume2 size={12} color="#1C1B1B" />
                  </View>
                </TouchableOpacity>
              ))}
            </View>

            <View style={{ gap: 8 }}>
              {table.rows.map((row) => (
                <View key={row.tense} style={styles.tenseRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.tenseTitle}>{row.tense}</Text>
                    <Text style={styles.tenseFormula}>{row.formula}</Text>
                    <Text style={styles.tenseEn}>{row.exampleEn}</Text>
                    <Text style={styles.tenseEs}>{row.exampleEs}</Text>
                  </View>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => speak(row.exampleEn.split('/')[0].trim())}
                    style={styles.playBtn}
                  >
                    <Volume2 size={14} color="#1C1B1B" />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          </ScrollView>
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
    maxHeight: '86%',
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
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 16,
    fontWeight: '900',
    color: '#1C1B1B',
  },
  typeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: '#1C1B1B',
    borderRadius: 5,
  },
  typeBadgeText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#1C1B1B',
  },
  subtitle: {
    fontSize: 11,
    color: '#5E5E5E',
    fontWeight: '600',
    marginTop: 2,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
    gap: 12,
  },
  formsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  formCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#1C1B1B',
    borderRadius: 10,
    padding: 8,
  },
  formLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#5E5E5E',
    textTransform: 'uppercase',
  },
  formValRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    gap: 4,
  },
  formVal: {
    fontSize: 13,
    fontWeight: '900',
    color: '#1C1B1B',
    flex: 1,
  },
  tenseRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#1C1B1B',
    borderRadius: 12,
    padding: 10,
  },
  tenseTitle: {
    fontSize: 12,
    fontWeight: '900',
    color: '#1C1B1B',
  },
  tenseFormula: {
    fontSize: 10,
    color: '#765A00',
    fontWeight: '700',
    marginTop: 2,
  },
  tenseEn: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1C1B1B',
    marginTop: 4,
  },
  tenseEs: {
    fontSize: 11,
    color: '#5E5E5E',
    marginTop: 1,
  },
  playBtn: {
    padding: 8,
    backgroundColor: '#FFD400',
    borderWidth: 1.5,
    borderColor: '#1C1B1B',
    borderRadius: 8,
  },
});
