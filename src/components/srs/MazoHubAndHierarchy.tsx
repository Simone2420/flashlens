import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ScrollView,
  TextInput,
  StyleSheet,
} from 'react-native';
import {
  CustomDeckItem,
  Flashcard,
  HierarchyMegaCategory,
  HubSummaryResponse,
} from '../../types';
import { flashcardApiService } from '../../services/api/flashcardApiService';

interface MazoHubAndHierarchyProps {
  allCards: Flashcard[];
  onStartStudyCards: (cards: Flashcard[], label: string) => void;
  onShowAllCards: () => void;
}

export const MazoHubAndHierarchy: React.FC<MazoHubAndHierarchyProps> = ({
  allCards,
  onStartStudyCards,
  onShowAllCards,
}) => {
  const [hub, setHub] = useState<HubSummaryResponse | null>(null);
  const [hierarchy, setHierarchy] = useState<HierarchyMegaCategory[]>([]);
  const [customDecks, setCustomDecks] = useState<CustomDeckItem[]>([]);
  const [activeTab, setActiveTab] = useState<'HUB' | 'HIERARCHY' | 'CUSTOM_DECKS'>('HUB');

  const [levelTab, setLevelTab] = useState<'A1' | 'A2'>('A1');
  const [mixLevels, setMixLevels] = useState(false);
  const [filterType, setFilterType] = useState<'ALL' | 'VOCABULARY' | 'PHRASE'>('ALL');
  const [expandedMegas, setExpandedMegas] = useState<Record<string, boolean>>({});
  const [selectedSubs, setSelectedSubs] = useState<string[]>([]);

  const [showCustomizeModal, setShowCustomizeModal] = useState(false);
  const [excludedCardIds, setExcludedCardIds] = useState<string[]>([]);
  const [deckName, setDeckName] = useState('');
  const [deckFeedback, setDeckFeedback] = useState<string | null>(null);
  const [highlightedDeckId, setHighlightedDeckId] = useState<string | null>(null);
  const [loadingBatch, setLoadingBatch] = useState(false);

  const loadData = async () => {
    try {
      const [h, hier, decks] = await Promise.all([
        flashcardApiService.getHubSummary(),
        flashcardApiService.getHierarchy(),
        flashcardApiService.listCustomDecks(),
      ]);
      setHub(h);
      setHierarchy(hier);
      setCustomDecks(decks);
      if (hier.length > 0) {
        const expanded: Record<string, boolean> = {};
        hier.forEach((m) => {
          expanded[m.mega_category] = true;
        });
        setExpandedMegas(expanded);
      }
    } catch {
      // fallback offline
    }
  };

  useEffect(() => {
    loadData();
  }, [allCards.length]);

  const selectedVisibleCount = useMemo(
    () => allCards.filter((c) => selectedSubs.includes(c.subCategory || c.conceptCategory || 'General') && (filterType === 'ALL' || (filterType === 'VOCABULARY' ? c.cardType !== 'PHRASE' : c.cardType === 'PHRASE')) && !excludedCardIds.includes(c.id)).length,
    [allCards, selectedSubs, filterType, excludedCardIds]
  );

  const handleStartSm2Batch = async () => {
    setLoadingBatch(true);
    try {
      const res = await flashcardApiService.getPaginatedDue({ onlyDue: true });
      if (res.cards.length > 0) {
        onStartStudyCards(res.cards, `Lote SM-2 (${res.cards.length})`);
      } else if (allCards.length > 0) {
        onStartStudyCards(allCards.slice(0, hub?.batch_limit || 15), 'Repaso General');
      }
    } finally {
      setLoadingBatch(false);
    }
  };

  const toggleSub = (subName: string) => {
    setSelectedSubs((prev) =>
      prev.includes(subName) ? prev.filter((s) => s !== subName) : [...prev, subName]
    );
  };

  const effectiveHierarchy = useMemo<HierarchyMegaCategory[]>(() => {
    if (hierarchy.length > 0) return hierarchy;
    const megaMap: Record<string, { total_cards: number; due_cards: number; subs: Record<string, any> }> = {};
    for (const c of allCards) {
      const lvl = (c.cefrLevel || (c.cardType === 'PHRASE' ? 'A2' : 'A1')).toUpperCase();
      const mega = c.megaCategory || 'Vocabulario General';
      const sub = c.subCategory || c.conceptCategory || 'General';
      const m = (megaMap[mega] ||= { total_cards: 0, due_cards: 0, subs: {} });
      m.total_cards += 1;
      const s = (m.subs[sub] ||= {
        name: sub,
        total_cards: 0,
        due_cards: 0,
        vocabulary_count: 0,
        phrase_count: 0,
        cefr_levels: [],
      });
      s.total_cards += 1;
      if (c.cardType === 'PHRASE') s.phrase_count += 1;
      else s.vocabulary_count += 1;
      if (!s.cefr_levels.includes(lvl)) s.cefr_levels.push(lvl);
    }
    return Object.entries(megaMap).map(([mega_category, v]) => ({
      mega_category,
      total_cards: v.total_cards,
      due_cards: v.due_cards,
      subcategories: Object.values(v.subs),
    }));
  }, [hierarchy, allCards]);

  const filteredCardsForSelection = useMemo(() => {
    if (selectedSubs.length === 0) return [];
    return allCards.filter((c) => {
      const sub = c.subCategory || c.conceptCategory || 'General';
      if (!selectedSubs.includes(sub)) return false;
      if (filterType === 'VOCABULARY' && c.cardType === 'PHRASE') return false;
      if (filterType === 'PHRASE' && c.cardType !== 'PHRASE') return false;
      return true;
    });
  }, [allCards, selectedSubs, filterType]);

  const cardsGroupedBySub = useMemo(() => {
    const groups: Record<string, Flashcard[]> = {};
    for (const c of filteredCardsForSelection) {
      const sub = c.subCategory || c.conceptCategory || 'General';
      if (!groups[sub]) groups[sub] = [];
      groups[sub].push(c);
    }
    return groups;
  }, [filteredCardsForSelection]);

  const handleSaveCustomDeck = async () => {
    if (selectedSubs.length === 0) return;
    setDeckFeedback(null);
    setHighlightedDeckId(null);
    const name = deckName.trim() || `Mazo: ${selectedSubs.slice(0, 2).join(' + ')}`;
    try {
      const created = await flashcardApiService.createCustomDeck({
        custom_name: name,
        subcategories: selectedSubs,
        filter_type: filterType,
        excluded_card_ids: excludedCardIds,
      });
      setCustomDecks((prev) =>
        prev.some((d) => d.id === created.id) ? prev : [created, ...prev]
      );
      setDeckFeedback(
        created.reused_template
          ? `✅ Mazo creado reutilizando plantilla (${created.usage_count} usos).`
          : '✅ Mazo personalizado guardado.'
      );
      setDeckName('');
      await loadData();
    } catch (err: any) {
      if (err?.status === 409) {
        await loadData();
        const existingId = err?.detail?.existing_deck_id;
        if (existingId) setHighlightedDeckId(existingId);
        setDeckFeedback('⚠️ Ya tienes un mazo idéntico guardado.');
        setActiveTab('CUSTOM_DECKS');
      } else {
        setDeckFeedback('❌ No se pudo guardar el mazo.');
      }
    }
  };

  const handleStudySelection = async () => {
    if (selectedSubs.length === 0) return;
    setLoadingBatch(true);
    try {
      const res = await flashcardApiService.getPaginatedDue({
        subCategories: selectedSubs,
        cardTypeFilter: filterType,
        onlyDue: false,
      });
      const finalCards = res.cards.filter((c) => !excludedCardIds.includes(c.id));
      if (finalCards.length > 0) {
        onStartStudyCards(finalCards, `Selección (${finalCards.length})`);
      } else if (filteredCardsForSelection.length > 0) {
        onStartStudyCards(
          filteredCardsForSelection.filter((c) => !excludedCardIds.includes(c.id)),
          'Selección'
        );
      }
    } finally {
      setLoadingBatch(false);
    }
  };

  const handleStudyCustomDeck = async (deck: CustomDeckItem) => {
    setLoadingBatch(true);
    try {
      const res = await flashcardApiService.getPaginatedDue({
        customDeckId: deck.id,
        onlyDue: false,
      });
      if (res.cards.length > 0) {
        onStartStudyCards(res.cards, deck.custom_name);
      }
    } finally {
      setLoadingBatch(false);
    }
  };

  const handleDeleteDeck = async (deckId: string) => {
    try {
      await flashcardApiService.deleteCustomDeck(deckId);
      setCustomDecks((prev) => prev.filter((d) => d.id !== deckId));
      setDeckFeedback('🗑️ Mazo eliminado.');
    } catch {
      setDeckFeedback('❌ No se pudo eliminar el mazo.');
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.tabsRow}>
        {(
          [
            { id: 'HUB', label: '⚡ Mazo Home' },
            { id: 'HIERARCHY', label: '🗂️ Clasificación' },
            { id: 'CUSTOM_DECKS', label: `⭐ Mazos (${customDecks.length})` },
          ] as const
        ).map((t) => (
          <TouchableOpacity
            key={t.id}
            onPress={() => setActiveTab(t.id)}
            style={[styles.tabBtn, activeTab === t.id && styles.tabBtnActive]}
          >
            <Text style={styles.tabText}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {activeTab === 'HUB' && (
        <View style={{ gap: 10 }}>
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Pendientes</Text>
              <Text style={styles.statVal}>{hub?.total_due ?? allCards.length}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Lote ({hub?.learning_pace ?? 'MEDIUM'})</Text>
              <Text style={styles.statVal}>{hub?.batch_limit ?? 15}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Total</Text>
              <Text style={styles.statVal}>{hub?.total_cards ?? allCards.length}</Text>
            </View>
          </View>

          {hub?.avalanche_active && (
            <View style={styles.avalancheBox}>
              <Text style={styles.avalancheText}>
                ⚠️ Regla Anti-Avalancha (&gt;50 pendientes): priorizamos tu repaso SM-2.
              </Text>
            </View>
          )}

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity
              disabled={loadingBatch}
              onPress={handleStartSm2Batch}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryBtnText}>
                {loadingBatch ? 'Cargando...' : '⚡ Repasar lote SM-2'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={onShowAllCards} style={styles.secondaryBtn}>
              <Text style={styles.secondaryBtnText}>📚 Todas</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {activeTab === 'HIERARCHY' && (
        <View style={{ gap: 8 }}>
          <View style={styles.filterRow}>
            {(['A1', 'A2'] as const).map((lvl) => (
              <TouchableOpacity
                key={lvl}
                onPress={() => {
                  setMixLevels(false);
                  setLevelTab(lvl);
                }}
                style={[styles.miniPill, !mixLevels && levelTab === lvl && styles.miniPillDark]}
              >
                <Text style={[styles.miniPillText, !mixLevels && levelTab === lvl && { color: '#FFF' }]}>
                  Nivel {lvl}
                </Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              onPress={() => setMixLevels((v) => !v)}
              style={[styles.miniPill, mixLevels && { backgroundColor: '#E6F4EA' }]}
            >
              <Text style={styles.miniPillText}>{mixLevels ? '✓ Mezclar A1+A2' : 'Mezclar A1+A2'}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.filterRow}>
            {(['ALL', 'VOCABULARY', 'PHRASE'] as const).map((ft) => (
              <TouchableOpacity
                key={ft}
                onPress={() => setFilterType(ft)}
                style={[styles.miniPill, filterType === ft && { backgroundColor: '#FFD400' }]}
              >
                <Text style={styles.miniPillText}>
                  {ft === 'ALL' ? 'Combinado' : ft === 'VOCABULARY' ? 'Solo Palabras' : 'Frases útiles'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {(() => {
            const visibleMegas = effectiveHierarchy
              .map((mega) => ({
                mega,
                visibleSubs: mega.subcategories.filter((s) => {
                  const lvlOk = mixLevels || s.cefr_levels.length === 0 || s.cefr_levels.includes(levelTab);
                  if (!lvlOk) return false;
                  if (filterType === 'VOCABULARY' && s.vocabulary_count === 0) return false;
                  if (filterType === 'PHRASE' && s.phrase_count === 0) return false;
                  return true;
                }),
              }))
              .filter((e) => e.visibleSubs.length > 0);

            if (visibleMegas.length === 0) {
              return (
                <View style={{ padding: 14, borderRadius: 10, borderWidth: 1, borderStyle: 'dashed', borderColor: '#CCC', alignItems: 'center', gap: 8 }}>
                  <Text style={styles.emptyText}>
                    No tienes tarjetas en {mixLevels ? 'esta selección' : `Nivel ${levelTab}`} con este filtro.
                  </Text>
                  <TouchableOpacity
                    onPress={() => {
                      setMixLevels(true);
                      setFilterType('ALL');
                    }}
                    style={styles.barBtnYellow}
                  >
                    <Text style={styles.barBtnText}>Mezclar A1+A2 (Combinado)</Text>
                  </TouchableOpacity>
                </View>
              );
            }

            return visibleMegas.map(({ mega, visibleSubs }) => {
              const isOpen = expandedMegas[mega.mega_category] ?? true;

              return (
                <View key={mega.mega_category} style={styles.megaBox}>
                  <TouchableOpacity
                    onPress={() =>
                      setExpandedMegas((prev) => ({
                        ...prev,
                        [mega.mega_category]: !prev[mega.mega_category],
                      }))
                    }
                    style={styles.megaHeader}
                  >
                    <Text style={styles.megaTitle}>
                      {mega.mega_category} ({visibleSubs.length})
                    </Text>
                    <Text>{isOpen ? '▼' : '▶'}</Text>
                  </TouchableOpacity>
                  {isOpen && (
                    <View style={styles.subGrid}>
                      {visibleSubs.map((sub) => {
                        const selected = selectedSubs.includes(sub.name);
                        const count =
                          filterType === 'VOCABULARY'
                            ? sub.vocabulary_count
                            : filterType === 'PHRASE'
                            ? sub.phrase_count
                            : sub.total_cards;
                        return (
                          <TouchableOpacity
                            key={sub.name}
                            onPress={() => toggleSub(sub.name)}
                            style={[styles.subPill, selected && { backgroundColor: '#FFD400' }]}
                          >
                            <Text style={styles.subText} numberOfLines={1}>
                              {selected ? '✓ ' : ''}
                              {sub.name} ({count})
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </View>
              );
            });
          })()}

          {selectedSubs.length > 0 && (
            <View style={styles.selectionBar}>
              <Text style={styles.selectionText}>
                {selectedSubs.length} subcat • {selectedVisibleCount} tarjetas
              </Text>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                <TouchableOpacity onPress={() => setShowCustomizeModal(true)} style={styles.barBtnWhite}>
                  <Text style={styles.barBtnText}>✎ Personalizar</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={handleSaveCustomDeck} style={styles.barBtnGreen}>
                  <Text style={styles.barBtnText}>Guardar</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={handleStudySelection} style={styles.barBtnYellow}>
                  <Text style={styles.barBtnText}>▶ Estudiar</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

        </View>
      )}

      {deckFeedback && <Text style={[styles.feedbackText, { marginTop: 6 }]}>{deckFeedback}</Text>}

      {activeTab === 'CUSTOM_DECKS' && (
        <View style={{ gap: 8 }}>
          {customDecks.length === 0 ? (
            <Text style={styles.emptyText}>Aún no tienes mazos personalizados.</Text>
          ) : (
            customDecks.map((deck) => (
              <View
                key={deck.id}
                style={[
                  styles.deckRow,
                  highlightedDeckId === deck.id && { backgroundColor: '#FFF8E1', borderColor: '#D97706' },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.deckTitle}>{deck.custom_name}</Text>
                  <Text style={styles.deckSub} numberOfLines={1}>
                    {deck.definition.subcategories.join(', ')} • {deck.usage_count} uso(s)
                  </Text>
                </View>
                <TouchableOpacity onPress={() => handleStudyCustomDeck(deck)} style={styles.barBtnYellow}>
                  <Text style={styles.barBtnText}>▶ Estudiar</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handleDeleteDeck(deck.id)} style={styles.delBtn}>
                  <Text style={{ color: '#DC2626', fontWeight: '900' }}>✕</Text>
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>
      )}

      <Modal visible={showCustomizeModal} transparent animationType="slide" onRequestClose={() => setShowCustomizeModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>✎ Personalizar palabras</Text>
              <TouchableOpacity onPress={() => setShowCustomizeModal(false)}>
                <Text style={{ fontWeight: '900' }}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={{ padding: 12 }}>
              <TextInput
                value={deckName}
                onChangeText={setDeckName}
                placeholder="Nombre del mazo (opcional)"
                style={styles.input}
              />
              {Object.entries(cardsGroupedBySub).map(([sub, list]) => (
                <View key={sub} style={styles.groupBox}>
                  <Text style={styles.groupTitle}>{sub}</Text>
                  {list.map((c) => {
                    const excluded = excludedCardIds.includes(c.id);
                    return (
                      <TouchableOpacity
                        key={c.id}
                        onPress={() =>
                          setExcludedCardIds((prev) =>
                            prev.includes(c.id) ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                          )
                        }
                        style={styles.checkRow}
                      >
                        <Text style={excluded ? { textDecorationLine: 'line-through', color: '#888' } : { fontWeight: '700' }}>
                          {c.targetWord} — {c.nativeTranslation}
                        </Text>
                        <Text>{excluded ? '☐' : '☑'}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))}
            </ScrollView>
            <TouchableOpacity onPress={() => setShowCustomizeModal(false)} style={styles.modalDoneBtn}>
              <Text style={styles.barBtnText}>Listo</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { backgroundColor: '#FFFDF7', borderWidth: 2, borderColor: '#000', borderRadius: 16, padding: 12, marginBottom: 14 },
  tabsRow: { flexDirection: 'row', gap: 6, marginBottom: 10, flexWrap: 'wrap' },
  tabBtn: { paddingHorizontal: 10, paddingVertical: 6, borderWidth: 2, borderColor: '#000', borderRadius: 10, backgroundColor: '#FFF' },
  tabBtnActive: { backgroundColor: '#FFD400' },
  tabText: { fontSize: 11, fontWeight: '900', color: '#000' },
  statsRow: { flexDirection: 'row', gap: 8 },
  statBox: { flex: 1, padding: 8, backgroundColor: '#FFF', borderWidth: 2, borderColor: '#000', borderRadius: 10 },
  statLabel: { fontSize: 10, fontWeight: '800', color: '#666' },
  statVal: { fontSize: 18, fontWeight: '900', color: '#000' },
  avalancheBox: { padding: 8, backgroundColor: '#FEF3C7', borderWidth: 2, borderColor: '#B45309', borderRadius: 10 },
  avalancheText: { fontSize: 11, fontWeight: '700', color: '#78350F' },
  primaryBtn: { flex: 1, padding: 10, backgroundColor: '#FFD400', borderWidth: 2, borderColor: '#000', borderRadius: 10, alignItems: 'center' },
  primaryBtnText: { fontWeight: '900', fontSize: 12, color: '#000' },
  secondaryBtn: { padding: 10, backgroundColor: '#FFF', borderWidth: 2, borderColor: '#000', borderRadius: 10, alignItems: 'center' },
  secondaryBtnText: { fontWeight: '900', fontSize: 12, color: '#000' },
  filterRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  miniPill: { paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: '#000', borderRadius: 8, backgroundColor: '#FFF' },
  miniPillDark: { backgroundColor: '#000' },
  miniPillText: { fontSize: 11, fontWeight: '800', color: '#000' },
  megaBox: { borderWidth: 2, borderColor: '#000', borderRadius: 10, backgroundColor: '#FFF', overflow: 'hidden' },
  megaHeader: { padding: 8, backgroundColor: '#F5F5F5', flexDirection: 'row', justifyContent: 'space-between' },
  megaTitle: { fontSize: 12, fontWeight: '900', color: '#000' },
  subGrid: { padding: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  subPill: { paddingHorizontal: 8, paddingVertical: 6, borderWidth: 1, borderColor: '#000', borderRadius: 8, backgroundColor: '#FFF' },
  subText: { fontSize: 11, fontWeight: '700', color: '#000' },
  selectionBar: { padding: 10, backgroundColor: '#000', borderRadius: 10, gap: 8 },
  selectionText: { color: '#FFF', fontSize: 11, fontWeight: '800' },
  barBtnWhite: { paddingHorizontal: 8, paddingVertical: 5, backgroundColor: '#FFF', borderRadius: 6 },
  barBtnGreen: { paddingHorizontal: 8, paddingVertical: 5, backgroundColor: '#6EE7B7', borderRadius: 6 },
  barBtnYellow: { paddingHorizontal: 10, paddingVertical: 5, backgroundColor: '#FFD400', borderRadius: 6, borderWidth: 1, borderColor: '#000' },
  barBtnText: { fontSize: 11, fontWeight: '900', color: '#000' },
  feedbackText: { fontSize: 11, fontWeight: '700', color: '#000', backgroundColor: '#F3F4F6', padding: 8, borderRadius: 8 },
  emptyText: { fontSize: 12, color: '#666', paddingVertical: 8 },
  deckRow: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderWidth: 2, borderColor: '#000', borderRadius: 10, backgroundColor: '#FFF' },
  deckTitle: { fontSize: 13, fontWeight: '900', color: '#000' },
  deckSub: { fontSize: 11, color: '#666' },
  delBtn: { padding: 6, borderWidth: 1, borderColor: '#000', borderRadius: 6, backgroundColor: '#FEE2E2' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 16 },
  modalCard: { backgroundColor: '#FFF', borderWidth: 3, borderColor: '#000', borderRadius: 16, maxHeight: '80%', overflow: 'hidden' },
  modalHeader: { backgroundColor: '#FFD400', padding: 12, borderBottomWidth: 2, borderColor: '#000', flexDirection: 'row', justifyContent: 'space-between' },
  modalTitle: { fontWeight: '900', fontSize: 13, color: '#000' },
  input: { borderWidth: 2, borderColor: '#000', borderRadius: 10, padding: 8, fontSize: 12, marginBottom: 10 },
  groupBox: { borderWidth: 1, borderColor: '#000', borderRadius: 10, padding: 8, marginBottom: 8 },
  groupTitle: { fontSize: 12, fontWeight: '900', marginBottom: 4 },
  checkRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  modalDoneBtn: { margin: 12, padding: 10, backgroundColor: '#FFD400', borderWidth: 2, borderColor: '#000', borderRadius: 10, alignItems: 'center' },
});
