import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ScrollView,
  Image,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import * as Speech from 'expo-speech';
import { Archive, ArchiveRestore, Volume2, X } from 'lucide-react-native';
import { ArchivedCardsResponse, Flashcard } from '../../types';
import { flashcardApiService } from '../../services/api/flashcardApiService';
import { useFlashcardStore } from '../../store/useFlashcardStore';
import { useUserStore } from '../../store/useUserStore';
import { SHADOWS } from '../../constants/theme';

interface ArchivedCardsPanelProps {
  onChanged?: () => void;
  refreshToken?: number;
}

export const ArchivedCardsPanel: React.FC<ArchivedCardsPanelProps> = ({
  onChanged,
  refreshToken = 0,
}) => {
  const audioPlaybackRate = useUserStore((s) => s.audioPlaybackRate);
  const unarchiveCard = useFlashcardStore((s) => s.unarchiveCard);
  const bulkUnarchiveCards = useFlashcardStore((s) => s.bulkUnarchiveCards);
  const [data, setData] = useState<ArchivedCardsResponse>({
    total_archived: 0,
    by_subcategory: [],
    cards: [],
  });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [busyBulk, setBusyBulk] = useState(false);
  const [selectedSub, setSelectedSub] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadArchived = useCallback(async () => {
    setLoading(true);
    try {
      const res = await flashcardApiService.listArchivedCards();
      setData(res);
    } catch {
      setFeedback('No se pudieron cargar las tarjetas archivadas.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadArchived();
  }, [loadArchived, refreshToken]);

  const handleUnarchiveOne = async (card: Flashcard) => {
    setBusyId(card.id);
    setFeedback(null);
    try {
      await unarchiveCard(card.id);
      setData((prev) => {
        const nextCards = prev.cards.filter((c) => c.id !== card.id);
        const map: Record<string, number> = {};
        for (const c of nextCards) {
          const s = c.subCategory || 'General';
          map[s] = (map[s] || 0) + 1;
        }
        return {
          total_archived: nextCards.length,
          by_subcategory: Object.keys(map)
            .sort()
            .map((sub_category) => ({ sub_category, count: map[sub_category] })),
          cards: nextCards,
        };
      });
      setFeedback(`"${card.targetWord}" volvió a tu mazo activo.`);
      onChanged?.();
    } catch {
      setFeedback('No se pudo desarchivar esta tarjeta.');
    } finally {
      setBusyId(null);
    }
  };

  const handleBulkUnarchive = async (subCategory?: string) => {
    setBusyBulk(true);
    setFeedback(null);
    try {
      const count = await bulkUnarchiveCards(
        subCategory ? { sub_category: subCategory } : {}
      );
      await loadArchived();
      if (subCategory && selectedSub === subCategory) setSelectedSub(null);
      setFeedback(
        count > 0
          ? `${count} tarjeta(s) desarchivada(s) y listas para repasar.`
          : 'No había tarjetas para restaurar.'
      );
      onChanged?.();
    } catch {
      setFeedback('No se pudieron desarchivar las tarjetas.');
    } finally {
      setBusyBulk(false);
    }
  };

  const visibleCards = selectedSub
    ? data.cards.filter((c) => (c.subCategory || 'General') === selectedSub)
    : data.cards;

  return (
    <View style={{ gap: 10 }}>
      <View style={styles.infoBox}>
        <Archive size={16} color="#5E5E5E" />
        <Text style={styles.infoText}>
          Tarjetas pausadas al cambiar de carrera o archivadas manualmente. No suman carga SM-2 y puedes restaurarlas cuando quieras.
        </Text>
      </View>

      {feedback ? (
        <View style={styles.feedbackBox}>
          <Text style={styles.feedbackText}>{feedback}</Text>
          <TouchableOpacity onPress={() => setFeedback(null)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <X size={13} color="#166534" />
          </TouchableOpacity>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color="#E8B400" />
          <Text style={styles.loadingText}>Cargando archivadas...</Text>
        </View>
      ) : data.total_archived === 0 ? (
        <View style={styles.emptyBox}>
          <Archive size={24} color="#9CA3AF" />
          <Text style={styles.emptyTitle}>No tienes tarjetas archivadas</Text>
          <Text style={styles.emptySub}>
            Al cambiar de carrera y elegir &ldquo;Pausar en SM-2&rdquo; (o archivar una tarjeta), aparecerán aquí.
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.headerRow}>
            <Text style={styles.countText}>{data.total_archived} tarjeta(s) archivada(s)</Text>
            <TouchableOpacity
              activeOpacity={0.85}
              disabled={busyBulk}
              onPress={() => handleBulkUnarchive()}
              style={[styles.bulkBtn, busyBulk && { opacity: 0.6 }]}
            >
              <ArchiveRestore size={13} color="#1C1B1B" />
              <Text style={styles.bulkBtnText}>
                {busyBulk ? 'Restaurando...' : `Desarchivar todas (${data.total_archived})`}
              </Text>
            </TouchableOpacity>
          </View>

          {data.by_subcategory.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setSelectedSub(null)}
                style={[styles.filterChip, selectedSub === null && styles.filterChipActive]}
              >
                <Text style={[styles.filterChipText, selectedSub === null && styles.filterChipTextActive]}>
                  Todas ({data.total_archived})
                </Text>
              </TouchableOpacity>
              {data.by_subcategory.map((g) => (
                <View key={g.sub_category} style={styles.groupChipWrap}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setSelectedSub(selectedSub === g.sub_category ? null : g.sub_category)}
                    style={[
                      styles.groupChipLabel,
                      selectedSub === g.sub_category && styles.groupChipLabelActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        selectedSub === g.sub_category && styles.filterChipTextActive,
                      ]}
                    >
                      {g.sub_category} ({g.count})
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    disabled={busyBulk}
                    onPress={() => handleBulkUnarchive(g.sub_category)}
                    style={styles.groupRestoreBtn}
                  >
                    <Text style={styles.groupRestoreText}>Restaurar</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          )}

          <View style={{ gap: 8 }}>
            {visibleCards.map((c) => (
              <View key={c.id} style={styles.cardRow}>
                {c.imageUrl ? (
                  <Image source={{ uri: c.imageUrl }} style={styles.thumb} />
                ) : (
                  <View style={styles.thumbFallback}>
                    <Archive size={16} color="#6B7280" />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <View style={styles.wordRow}>
                    <Text style={styles.word} numberOfLines={1}>
                      {c.targetWord}
                    </Text>
                    {c.cefrLevel ? (
                      <View style={styles.levelBadge}>
                        <Text style={styles.levelBadgeText}>{c.cefrLevel}</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.translation} numberOfLines={1}>
                    {c.nativeTranslation}
                  </Text>
                  {c.subCategory ? (
                    <Text style={styles.subText} numberOfLines={1}>
                      {c.subCategory}
                    </Text>
                  ) : null}
                </View>
                <View style={styles.actions}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() =>
                      Speech.speak(c.targetWord, { language: 'en-US', rate: audioPlaybackRate || 1 })
                    }
                    style={styles.audioBtn}
                  >
                    <Volume2 size={14} color="#765A00" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    disabled={busyId === c.id || busyBulk}
                    onPress={() => handleUnarchiveOne(c)}
                    style={[styles.restoreBtn, (busyId === c.id || busyBulk) && { opacity: 0.5 }]}
                  >
                    <ArchiveRestore size={12} color="#166534" />
                    <Text style={styles.restoreBtnText}>{busyId === c.id ? '...' : 'Activar'}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        </>
      )}
    </View>
  );
};

interface ArchivedCardsModalProps {
  visible: boolean;
  onClose: () => void;
  onChanged?: () => void;
}

export const ArchivedCardsModal: React.FC<ArchivedCardsModalProps> = ({
  visible,
  onClose,
  onChanged,
}) => {
  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <Archive size={18} color="#1C1B1B" />
              <Text style={styles.modalTitle}>Tarjetas Archivadas (SM-2)</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.75}>
              <X size={18} color="#5E5E5E" />
            </TouchableOpacity>
          </View>
          <ScrollView
            style={{ padding: 14 }}
            contentContainerStyle={{ paddingBottom: 20 }}
            showsVerticalScrollIndicator={false}
          >
            <ArchivedCardsPanel onChanged={onChanged} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#F7F3F2',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 12,
    padding: 10,
  },
  infoText: {
    flex: 1,
    fontSize: 11.5,
    color: '#4B5563',
    lineHeight: 16,
  },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  feedbackText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '700',
    color: '#166534',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 24,
  },
  loadingText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5E5E5E',
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 16,
    backgroundColor: '#FAF8F7',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#D4D4D4',
    borderRadius: 14,
  },
  emptyTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#1C1B1B',
    marginTop: 8,
  },
  emptySub: {
    fontSize: 11.5,
    color: '#5E5E5E',
    textAlign: 'center',
    marginTop: 4,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  countText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#1C1B1B',
  },
  bulkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    backgroundColor: '#E8B400',
    borderWidth: 1.5,
    borderColor: '#1C1B1B',
    borderRadius: 10,
  },
  bulkBtnText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#1C1B1B',
  },
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#D4D4D4',
    backgroundColor: '#FFFFFF',
  },
  filterChipActive: {
    backgroundColor: '#1C1B1B',
    borderColor: '#1C1B1B',
  },
  filterChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1C1B1B',
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  groupChipWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#D4D4D4',
    overflow: 'hidden',
  },
  groupChipLabel: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#FFFFFF',
  },
  groupChipLabelActive: {
    backgroundColor: '#1C1B1B',
  },
  groupRestoreBtn: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    backgroundColor: '#FFF8E1',
    borderLeftWidth: 1,
    borderLeftColor: '#D4D4D4',
  },
  groupRestoreText: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#765A00',
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 12,
  },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#F1EDEC',
  },
  thumbFallback: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#F1EDEC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  word: {
    fontSize: 13,
    fontWeight: '900',
    color: '#1C1B1B',
    flexShrink: 1,
  },
  levelBadge: {
    backgroundColor: '#FFF8E1',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  levelBadgeText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#765A00',
  },
  translation: {
    fontSize: 11.5,
    color: '#5E5E5E',
  },
  subText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#747878',
    marginTop: 1,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  audioBtn: {
    padding: 7,
    backgroundColor: '#FFF8E1',
    borderWidth: 1,
    borderColor: '#D4A400',
    borderRadius: 8,
  },
  restoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    backgroundColor: '#E6F4EA',
    borderWidth: 1,
    borderColor: '#16A34A',
    borderRadius: 8,
  },
  restoreBtnText: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#166534',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(28, 27, 27, 0.55)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: '#FFFDF7',
    borderWidth: 2,
    borderColor: '#1C1B1B',
    borderRadius: 20,
    maxHeight: '85%',
    overflow: 'hidden',
    ...SHADOWS.card,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#FFD400',
    borderBottomWidth: 2,
    borderBottomColor: '#1C1B1B',
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#1C1B1B',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#1C1B1B',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
