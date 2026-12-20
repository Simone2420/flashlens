import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform,
} from 'react-native';
import {
  X,
  Sparkles,
  AlertTriangle,
  Heart,
  Camera,
  FolderKanban,
  Bookmark,
  ChevronDown,
  ChevronRight,
  Check,
} from 'lucide-react-native';
import { CustomDeckItem, Flashcard, HierarchyMegaCategory } from '../../types';
import { flashcardApiService } from '../../services/api/flashcardApiService';
import { SHADOWS } from '../../constants/theme';

export type AudioSourceSelection =
  | { kind: 'SMART_DUE'; label: string }
  | { kind: 'HARD'; label: string }
  | { kind: 'FAVORITES'; label: string }
  | { kind: 'LENS'; label: string }
  | { kind: 'TOPICS'; label: string; subCategories: string[]; cefrLevel?: 'A1' | 'A2' | 'ALL' }
  | { kind: 'CUSTOM_DECK'; label: string; customDeckId: string };

interface AudioSourceModalProps {
  visible: boolean;
  currentSelection: AudioSourceSelection;
  batchLimit: number;
  allCards: Flashcard[];
  dictationMode: 'WORD' | 'SENTENCE' | 'BURST';
  onClose: () => void;
  onSelect: (selection: AudioSourceSelection) => void;
}

type ModalTab = 'QUICK' | 'TOPICS' | 'DECKS';

export const AudioSourceModal: React.FC<AudioSourceModalProps> = ({
  visible,
  currentSelection,
  batchLimit,
  allCards,
  dictationMode,
  onClose,
  onSelect,
}) => {
  const [activeTab, setActiveTab] = useState<ModalTab>('QUICK');
  const [hierarchy, setHierarchy] = useState<HierarchyMegaCategory[]>([]);
  const [customDecks, setCustomDecks] = useState<CustomDeckItem[]>([]);
  const [levelFilter, setLevelFilter] = useState<'ALL' | 'A1' | 'A2'>('ALL');
  const [expandedMegas, setExpandedMegas] = useState<Record<string, boolean>>({});
  const [selectedSubs, setSelectedSubs] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!visible) return;
    if (currentSelection.kind === 'TOPICS') {
      setActiveTab('TOPICS');
      setSelectedSubs(currentSelection.subCategories);
      setLevelFilter(currentSelection.cefrLevel || 'ALL');
    } else if (currentSelection.kind === 'CUSTOM_DECK') {
      setActiveTab('DECKS');
    } else {
      setActiveTab('QUICK');
    }

    let cancelled = false;
    const loadRemote = async () => {
      setLoading(true);
      try {
        const [hRes, dRes] = await Promise.allSettled([
          flashcardApiService.getHierarchy(),
          flashcardApiService.listCustomDecks(),
        ]);
        if (cancelled) return;
        if (hRes.status === 'fulfilled' && Array.isArray(hRes.value)) {
          setHierarchy(hRes.value);
        }
        if (dRes.status === 'fulfilled' && Array.isArray(dRes.value)) {
          setCustomDecks(dRes.value);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadRemote();
    return () => {
      cancelled = true;
    };
  }, [visible, currentSelection]);

  // Fallback local si aún no hay jerarquía del servidor o está offline
  const effectiveHierarchy = useMemo<HierarchyMegaCategory[]>(() => {
    if (hierarchy.length > 0) return hierarchy;
    const megaMap: Record<string, { total: number; subs: Record<string, any> }> = {};
    for (const c of allCards) {
      const mega = c.megaCategory || 'Vocabulario General';
      const sub = c.subCategory || c.conceptCategory || 'General';
      const lvl = (c.cefrLevel || 'A1').toUpperCase();
      const m = (megaMap[mega] ||= { total: 0, subs: {} });
      m.total += 1;
      const s = (m.subs[sub] ||= {
        name: sub,
        total_cards: 0,
        due_cards: 0,
        vocabulary_count: 0,
        phrase_count: 0,
        cefr_levels: [] as string[],
      });
      s.total_cards += 1;
      if (c.cardType === 'PHRASE') s.phrase_count += 1;
      else s.vocabulary_count += 1;
      if (!s.cefr_levels.includes(lvl)) s.cefr_levels.push(lvl);
    }
    return Object.entries(megaMap).map(([mega_category, v]) => ({
      mega_category,
      total_cards: v.total,
      due_cards: 0,
      subcategories: Object.values(v.subs),
    }));
  }, [hierarchy, allCards]);

  const filteredMegas = useMemo(() => {
    if (levelFilter === 'ALL') return effectiveHierarchy;
    return effectiveHierarchy
      .map((m) => ({
        ...m,
        subcategories: m.subcategories.filter((s) =>
          (s.cefr_levels || ['A1']).includes(levelFilter)
        ),
      }))
      .filter((m) => m.subcategories.length > 0);
  }, [effectiveHierarchy, levelFilter]);

  const quickCounts = useMemo(() => {
    const now = Date.now();
    let due = 0;
    let hard = 0;
    let fav = 0;
    let lens = 0;
    for (const c of allCards) {
      if (!c.nextReviewAt || new Date(c.nextReviewAt).getTime() <= now) due += 1;
      if ((c.easeFactor !== undefined && c.easeFactor < 2.1) || c.lastRating === 'AGAIN' || c.lastRating === 'HARD') {
        hard += 1;
      }
      if (c.isFavorite) fav += 1;
      if (c.createdVia === 'CAMERA') lens += 1;
    }
    return { due, hard, fav, lens };
  }, [allCards]);

  const toggleSub = (subName: string) => {
    setSelectedSubs((prev) =>
      prev.includes(subName) ? prev.filter((x) => x !== subName) : [...prev, subName]
    );
  };

  const handleApplyTopics = () => {
    if (selectedSubs.length === 0) return;
    const label =
      selectedSubs.length === 1
        ? selectedSubs[0]
        : `${selectedSubs.length} temas (${levelFilter})`;
    onSelect({
      kind: 'TOPICS',
      label,
      subCategories: selectedSubs,
      cefrLevel: levelFilter,
    });
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>ORIGEN DE TARJETAS</Text>
              <Text style={styles.title}>¿Qué quieres practicar en Audio?</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.75}>
              <X size={18} color="#5E5E5E" />
            </TouchableOpacity>
          </View>

          {/* 3 pestañas limpias */}
          <View style={styles.tabsBar}>
            {[
              { id: 'QUICK' as ModalTab, label: 'Rápidos' },
              { id: 'TOPICS' as ModalTab, label: 'Por Tema' },
              { id: 'DECKS' as ModalTab, label: `Mis Mazos (${customDecks.length})` },
            ].map((t) => {
              const active = activeTab === t.id;
              return (
                <TouchableOpacity
                  key={t.id}
                  onPress={() => setActiveTab(t.id)}
                  style={[styles.tabItem, active && styles.tabItemActive]}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.tabText, active && styles.tabTextActive]}>
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={{ paddingBottom: 16 }}
            showsVerticalScrollIndicator={false}
          >
            {activeTab === 'QUICK' && (
              <View style={{ gap: 10 }}>
                <TouchableOpacity
                  activeOpacity={0.82}
                  onPress={() => {
                    onSelect({ kind: 'SMART_DUE', label: 'Lote inteligente hoy' });
                    onClose();
                  }}
                  style={[
                    styles.quickRow,
                    currentSelection.kind === 'SMART_DUE' && styles.quickRowActive,
                  ]}
                >
                  <View style={[styles.iconBox, { backgroundColor: '#FFF8E1' }]}>
                    <Sparkles size={18} color="#765A00" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>Lote inteligente hoy</Text>
                    <Text style={styles.rowSub}>
                      Prioridad SM-2 • Hasta {batchLimit} tarjetas ({quickCounts.due} pendientes)
                    </Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.82}
                  onPress={() => {
                    onSelect({ kind: 'HARD', label: 'Tarjetas difíciles' });
                    onClose();
                  }}
                  style={[
                    styles.quickRow,
                    currentSelection.kind === 'HARD' && styles.quickRowActive,
                  ]}
                >
                  <View style={[styles.iconBox, { backgroundColor: '#FEE2E2' }]}>
                    <AlertTriangle size={18} color="#DC2626" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>Difíciles</Text>
                    <Text style={styles.rowSub}>
                      Baja retención o errores recientes ({quickCounts.hard})
                    </Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.82}
                  onPress={() => {
                    onSelect({ kind: 'FAVORITES', label: 'Favoritas' });
                    onClose();
                  }}
                  style={[
                    styles.quickRow,
                    currentSelection.kind === 'FAVORITES' && styles.quickRowActive,
                  ]}
                >
                  <View style={[styles.iconBox, { backgroundColor: '#FCE7F3' }]}>
                    <Heart size={18} color="#DB2777" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>Favoritas</Text>
                    <Text style={styles.rowSub}>Marcadas con estrella ({quickCounts.fav})</Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.82}
                  onPress={() => {
                    onSelect({ kind: 'LENS', label: 'Capturas Lens' });
                    onClose();
                  }}
                  style={[
                    styles.quickRow,
                    currentSelection.kind === 'LENS' && styles.quickRowActive,
                  ]}
                >
                  <View style={[styles.iconBox, { backgroundColor: '#DCFCE7' }]}>
                    <Camera size={18} color="#166534" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>Capturas Lens</Text>
                    <Text style={styles.rowSub}>
                      Vocabulario escaneado con tu cámara ({quickCounts.lens})
                    </Text>
                  </View>
                </TouchableOpacity>
              </View>
            )}

            {activeTab === 'TOPICS' && (
              <View style={{ gap: 10 }}>
                <View style={styles.levelRow}>
                  {(['ALL', 'A1', 'A2'] as const).map((lvl) => {
                    const active = levelFilter === lvl;
                    return (
                      <TouchableOpacity
                        key={lvl}
                        onPress={() => setLevelFilter(lvl)}
                        style={[styles.levelPill, active && styles.levelPillActive]}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.levelPillText, active && styles.levelPillTextActive]}>
                          {lvl === 'ALL' ? 'A1 + A2' : `Nivel ${lvl}`}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View style={styles.modeNoteBox}>
                  <Text style={styles.modeNoteText}>
                    {dictationMode === 'WORD'
                      ? 'Modo Palabras activo: se excluirán frases largas automáticamente.'
                      : dictationMode === 'SENTENCE'
                      ? 'Modo Oraciones activo: prioriza frases útiles y oraciones en contexto.'
                      : 'Modo Ráfaga activo: mezcla ágil a contrarreloj.'}
                  </Text>
                </View>

                {loading && filteredMegas.length === 0 ? (
                  <Text style={styles.emptyText}>Cargando temas...</Text>
                ) : filteredMegas.length === 0 ? (
                  <Text style={styles.emptyText}>No hay temas disponibles para este nivel.</Text>
                ) : (
                  filteredMegas.map((mega) => {
                    const isOpen = Boolean(expandedMegas[mega.mega_category]);
                    return (
                      <View key={mega.mega_category} style={styles.megaCard}>
                        <TouchableOpacity
                          activeOpacity={0.8}
                          onPress={() =>
                            setExpandedMegas((prev) => ({
                              ...prev,
                              [mega.mega_category]: !isOpen,
                            }))
                          }
                          style={styles.megaHeader}
                        >
                          <FolderKanban size={16} color="#765A00" />
                          <Text style={styles.megaTitle} numberOfLines={1}>
                            {mega.mega_category}
                          </Text>
                          <Text style={styles.megaCount}>{mega.total_cards}</Text>
                          {isOpen ? (
                            <ChevronDown size={16} color="#5E5E5E" />
                          ) : (
                            <ChevronRight size={16} color="#5E5E5E" />
                          )}
                        </TouchableOpacity>

                        {isOpen && (
                          <View style={styles.subList}>
                            {mega.subcategories.map((sub) => {
                              const checked = selectedSubs.includes(sub.name);
                              return (
                                <TouchableOpacity
                                  key={sub.name}
                                  activeOpacity={0.8}
                                  onPress={() => toggleSub(sub.name)}
                                  style={[styles.subRow, checked && styles.subRowActive]}
                                >
                                  <View
                                    style={[
                                      styles.checkbox,
                                      checked && styles.checkboxActive,
                                    ]}
                                  >
                                    {checked && <Check size={12} color="#1C1B1B" strokeWidth={3} />}
                                  </View>
                                  <View style={{ flex: 1 }}>
                                    <Text style={styles.subName}>{sub.name}</Text>
                                    <Text style={styles.subMeta}>
                                      {sub.vocabulary_count} pal. · {sub.phrase_count} fr.
                                    </Text>
                                  </View>
                                  <Text style={styles.subLevels}>
                                    {(sub.cefr_levels || ['A1']).join('/')}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        )}
                      </View>
                    );
                  })
                )}
              </View>
            )}

            {activeTab === 'DECKS' && (
              <View style={{ gap: 10 }}>
                {customDecks.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Bookmark size={22} color="#765A00" />
                    <Text style={styles.emptyText}>
                      Aún no tienes mazos personalizados. Créalos desde el Mazo 3D para practicarlos aquí con audio.
                    </Text>
                  </View>
                ) : (
                  customDecks.map((deck) => {
                    const active =
                      currentSelection.kind === 'CUSTOM_DECK' &&
                      currentSelection.customDeckId === deck.id;
                    return (
                      <TouchableOpacity
                        key={deck.id}
                        activeOpacity={0.82}
                        onPress={() => {
                          onSelect({
                            kind: 'CUSTOM_DECK',
                            label: deck.custom_name,
                            customDeckId: deck.id,
                          });
                          onClose();
                        }}
                        style={[styles.quickRow, active && styles.quickRowActive]}
                      >
                        <View style={[styles.iconBox, { backgroundColor: '#FFF8E1' }]}>
                          <Bookmark size={18} color="#765A00" />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.rowTitle}>{deck.custom_name}</Text>
                          <Text style={styles.rowSub} numberOfLines={1}>
                            {deck.definition.subcategories.join(', ')}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })
                )}
              </View>
            )}
          </ScrollView>

          {activeTab === 'TOPICS' && (
            <View style={styles.footer}>
              <TouchableOpacity
                onPress={() => setSelectedSubs([])}
                style={styles.clearBtn}
                activeOpacity={0.8}
              >
                <Text style={styles.clearText}>Limpiar ({selectedSubs.length})</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={selectedSubs.length === 0}
                onPress={handleApplyTopics}
                activeOpacity={0.85}
                style={[styles.applyBtn, selectedSubs.length === 0 && { opacity: 0.45 }]}
              >
                <Text style={styles.applyText}>Usar temas seleccionados</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(28, 27, 27, 0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '82%',
    paddingBottom: Platform.OS === 'ios' ? 20 : 12,
    borderTopWidth: 1,
    borderColor: '#E0E0E0',
    ...SHADOWS.card,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1EDEC',
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    color: '#765A00',
    letterSpacing: 0.8,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: '#1C1B1B',
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1EDEC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabsBar: {
    flexDirection: 'row',
    gap: 6,
    marginHorizontal: 18,
    marginTop: 12,
    marginBottom: 8,
    padding: 4,
    borderRadius: 12,
    backgroundColor: '#F1EDEC',
  },
  tabItem: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
  },
  tabItemActive: {
    backgroundColor: '#FFFFFF',
    ...SHADOWS.card,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5E5E5E',
  },
  tabTextActive: {
    color: '#1C1B1B',
    fontWeight: '800',
  },
  body: {
    paddingHorizontal: 18,
    paddingTop: 8,
  },
  quickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    backgroundColor: '#FFFFFF',
  },
  quickRowActive: {
    backgroundColor: '#FFFDF5',
    borderColor: '#E8B400',
    borderWidth: 1.5,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1C1B1B',
  },
  rowSub: {
    fontSize: 11,
    color: '#5E5E5E',
    marginTop: 2,
  },
  levelRow: {
    flexDirection: 'row',
    gap: 8,
  },
  levelPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#F7F3F2',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  levelPillActive: {
    backgroundColor: '#FFF8E1',
    borderColor: '#E8B400',
  },
  levelPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5E5E5E',
  },
  levelPillTextActive: {
    color: '#765A00',
    fontWeight: '800',
  },
  modeNoteBox: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: 11,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  modeNoteText: {
    fontSize: 11,
    color: '#166534',
    fontWeight: '600',
  },
  megaCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  megaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
  },
  megaTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    color: '#1C1B1B',
  },
  megaCount: {
    fontSize: 11,
    fontWeight: '700',
    color: '#5E5E5E',
  },
  subList: {
    borderTopWidth: 1,
    borderTopColor: '#F1EDEC',
    padding: 8,
    gap: 6,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 9,
    borderRadius: 10,
    backgroundColor: '#FDF8F8',
  },
  subRowActive: {
    backgroundColor: '#FFF8E1',
    borderWidth: 1,
    borderColor: '#E8B400',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#BDBDBD',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  checkboxActive: {
    backgroundColor: '#E8B400',
    borderColor: '#E8B400',
  },
  subName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1C1B1B',
  },
  subMeta: {
    fontSize: 10,
    color: '#5E5E5E',
  },
  subLevels: {
    fontSize: 10,
    fontWeight: '800',
    color: '#765A00',
  },
  emptyCard: {
    padding: 20,
    borderRadius: 14,
    backgroundColor: '#FDF8F8',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    alignItems: 'center',
    gap: 8,
  },
  emptyText: {
    fontSize: 12,
    color: '#5E5E5E',
    textAlign: 'center',
    lineHeight: 18,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 18,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1EDEC',
  },
  clearBtn: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#F1EDEC',
  },
  clearText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5E5E5E',
  },
  applyBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#E8B400',
    alignItems: 'center',
    ...SHADOWS.glow,
  },
  applyText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1C1B1B',
  },
});
