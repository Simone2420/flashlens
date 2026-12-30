import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ScrollView,
  TextInput,
  StyleSheet,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as Speech from 'expo-speech';
import {
  FolderKanban,
  Sparkles,
  ChevronDown,
  ChevronRight,
  Check,
  SlidersHorizontal,
  BookmarkPlus,
  Play,
  Trash2,
  X,
  Headphones,
  Eye,
  Volume2,
  Archive,
} from 'lucide-react-native';
import {
  CustomDeckItem,
  Flashcard,
  HierarchyMegaCategory,
  HubSummaryResponse,
} from '../../types';
import { flashcardApiService } from '../../services/api/flashcardApiService';
import { ArchivedCardsPanel } from './ArchivedCardsModal';
import { COLORS, SHADOWS } from '../../constants/theme';
import { VerbFormsQuizModal } from './VerbFormsQuizModal';
import { getCompleteVerbCards, isConjugatableVerbCard, resolveVerbForms } from '../../services/verbConjugationEngine';
import { AudioSpeedPill } from '../common/AudioSpeedPill';
import { useUserStore } from '../../store/useUserStore';

interface MazoHubAndHierarchyProps {
  allCards: Flashcard[];
  onStartStudyCards: (cards: Flashcard[], label: string, remainingDue?: number) => void;
  initialTab?: 'HIERARCHY' | 'CUSTOM_DECKS' | 'ARCHIVED';
  onHubSummaryLoaded?: (hub: HubSummaryResponse) => void;
  onCardsChanged?: () => void;
}

export const MazoHubAndHierarchy: React.FC<MazoHubAndHierarchyProps> = ({
  allCards,
  onStartStudyCards,
  initialTab = 'HIERARCHY',
  onHubSummaryLoaded,
  onCardsChanged,
}) => {
  const router = useRouter();
  const [hierarchy, setHierarchy] = useState<HierarchyMegaCategory[]>([]);
  const [customDecks, setCustomDecks] = useState<CustomDeckItem[]>([]);
  const [activeTab, setActiveTab] = useState<'HIERARCHY' | 'CUSTOM_DECKS' | 'ARCHIVED'>(initialTab);
  const [archivedCount, setArchivedCount] = useState(0);
  const [archivedRefreshToken, setArchivedRefreshToken] = useState(0);

  const [levelTab, setLevelTab] = useState<'A1' | 'A2'>('A1');
  const [mixLevels, setMixLevels] = useState(false);
  const [filterType, setFilterType] = useState<'ALL' | 'VOCABULARY' | 'PHRASE' | 'PHRASAL_IDIOM'>('ALL');
  const [expandedMegas, setExpandedMegas] = useState<Record<string, boolean>>({});
  const [selectedSubs, setSelectedSubs] = useState<string[]>([]);

  const [showCustomizeModal, setShowCustomizeModal] = useState(false);
  const [showVerbQuizModal, setShowVerbQuizModal] = useState(false);
  const [previewTarget, setPreviewTarget] = useState<{
    title: string;
    subtitle?: string;
    cards: Flashcard[];
    onStudy: () => void;
  } | null>(null);
  const audioPlaybackRate = useUserStore((s) => s.audioPlaybackRate);
  const [phrasalIdiomCount, setPhrasalIdiomCount] = useState(0);
  const [verbsWithFormsCount, setVerbsWithFormsCount] = useState(0);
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
      onHubSummaryLoaded?.(h);
      setPhrasalIdiomCount(h.counts?.phrasal_idioms ?? 0);
      setVerbsWithFormsCount(h.counts?.verbs_with_forms ?? 0);
      setArchivedCount(h.archived_count ?? h.counts?.archived ?? 0);
      setHierarchy(hier);
      setCustomDecks(decks);
      if (hier.length > 0) {
        setExpandedMegas((prev) => {
          if (Object.keys(prev).length > 0) return prev;
          const expanded: Record<string, boolean> = {};
          hier.forEach((m) => {
            expanded[m.mega_category] = true;
          });
          return expanded;
        });
      }
    } catch {
      // fallback offline
    }
  };

  useEffect(() => {
    loadData();
  }, [allCards.length]);

  const selectedVisibleCount = useMemo(
    () =>
      allCards.filter((c) => {
        if (!selectedSubs.includes(c.subCategory || c.conceptCategory || 'General')) return false;
        if (excludedCardIds.includes(c.id)) return false;
        if (filterType === 'VOCABULARY' && c.cardType === 'PHRASE') return false;
        if (filterType === 'PHRASE' && c.cardType !== 'PHRASE') return false;
        if (
          filterType === 'PHRASAL_IDIOM' &&
          c.conceptCategory !== 'PHRASAL_VERB' &&
          c.conceptCategory !== 'IDIOM_EXPRESSION'
        ) {
          return false;
        }
        return true;
      }).length,
    [allCards, selectedSubs, filterType, excludedCardIds]
  );

  const openSubPreview = (subName: string) => {
    const cardsForSub = allCards.filter((c) => {
      const sub = c.subCategory || c.conceptCategory || 'General';
      if (sub !== subName) return false;
      if (filterType === 'VOCABULARY' && c.cardType === 'PHRASE') return false;
      if (filterType === 'PHRASE' && c.cardType !== 'PHRASE') return false;
      if (
        filterType === 'PHRASAL_IDIOM' &&
        c.conceptCategory !== 'PHRASAL_VERB' &&
        c.conceptCategory !== 'IDIOM_EXPRESSION'
      ) {
        return false;
      }
      return true;
    });
    setPreviewTarget({
      title: subName,
      subtitle: `${cardsForSub.length} tarjeta(s) en este tema`,
      cards: cardsForSub,
      onStudy: () => {
        setPreviewTarget(null);
        if (cardsForSub.length > 0) {
          onStartStudyCards(cardsForSub, subName);
        }
      },
    });
  };

  const openCustomDeckPreview = (deck: CustomDeckItem) => {
    const subsSet = new Set(deck.definition.subcategories || []);
    const exclSet = new Set(deck.definition.excluded_card_ids || []);
    const ft = (deck.definition.filter_type || 'ALL').toUpperCase();
    const cardsForDeck = allCards.filter((c) => {
      const sub = c.subCategory || c.conceptCategory || 'General';
      if (!subsSet.has(sub)) return false;
      if (exclSet.has(c.id)) return false;
      if ((ft === 'VOCABULARY' || ft === 'WORDS') && c.cardType === 'PHRASE') return false;
      if (ft === 'PHRASE' && c.cardType !== 'PHRASE') return false;
      if (
        ft === 'PHRASAL_IDIOM' &&
        c.conceptCategory !== 'PHRASAL_VERB' &&
        c.conceptCategory !== 'IDIOM_EXPRESSION'
      ) {
        return false;
      }
      return true;
    });
    setPreviewTarget({
      title: deck.custom_name,
      subtitle: `${deck.definition.subcategories.join(', ')} · ${cardsForDeck.length} tarjeta(s)`,
      cards: cardsForDeck,
      onStudy: () => {
        setPreviewTarget(null);
        handleStudyCustomDeck(deck);
      },
    });
  };

  const getTypeBadgeLabel = (c: Flashcard) => {
    if (c.conceptCategory === 'PHRASAL_VERB') return 'PHRASAL VERB';
    if (c.conceptCategory === 'IDIOM_EXPRESSION') return 'MODISMO';
    if (c.cardType === 'PHRASE') return 'FRASE';
    if (c.cardType === 'ABSTRACT') return 'ABSTRACTO';
    return 'PALABRA';
  };

  const toggleSub = (subName: string) => {
    setSelectedSubs((prev) =>
      prev.includes(subName) ? prev.filter((s) => s !== subName) : [...prev, subName]
    );
  };

  const effectiveHierarchy = useMemo<HierarchyMegaCategory[]>(() => {
    if (hierarchy.length > 0) return hierarchy;
    const megaMap: Record<
      string,
      { total_cards: number; due_cards: number; subs: Record<string, any> }
    > = {};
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
        phrasal_idiom_count: 0,
        cefr_levels: [],
      });
      s.total_cards += 1;
      if (c.cardType === 'PHRASE') s.phrase_count += 1;
      else s.vocabulary_count += 1;
      if (c.conceptCategory === 'PHRASAL_VERB' || c.conceptCategory === 'IDIOM_EXPRESSION') {
        s.phrasal_idiom_count += 1;
      }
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
      if (
        filterType === 'PHRASAL_IDIOM' &&
        c.conceptCategory !== 'PHRASAL_VERB' &&
        c.conceptCategory !== 'IDIOM_EXPRESSION'
      ) {
        return false;
      }
      return true;
    });
  }, [allCards, selectedSubs, filterType]);

  const localVerbCardsCount = useMemo(() => getCompleteVerbCards(allCards).length, [allCards]);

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
          ? `Mazo creado reutilizando plantilla (${created.usage_count} usos).`
          : 'Mazo personalizado guardado.'
      );
      setDeckName('');
      await loadData();
    } catch (err: any) {
      if (err?.status === 409) {
        await loadData();
        const existingId = err?.detail?.existing_deck_id;
        if (existingId) setHighlightedDeckId(existingId);
        setDeckFeedback('Ya tienes un mazo idéntico guardado.');
        setActiveTab('CUSTOM_DECKS');
      } else {
        setDeckFeedback('No se pudo guardar el mazo.');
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
        const label =
          selectedSubs.length === 1
            ? selectedSubs[0]
            : `Selección (${finalCards.length})`;
        onStartStudyCards(finalCards, label);
      } else if (filteredCardsForSelection.length > 0) {
        const localCards = filteredCardsForSelection.filter(
          (c) => !excludedCardIds.includes(c.id)
        );
        if (localCards.length > 0) {
          onStartStudyCards(
            localCards,
            selectedSubs.length === 1 ? selectedSubs[0] : 'Selección'
          );
        }
      }
    } catch {
      const localCards = filteredCardsForSelection.filter(
        (c) => !excludedCardIds.includes(c.id)
      );
      if (localCards.length > 0) {
        onStartStudyCards(
          localCards,
          selectedSubs.length === 1 ? selectedSubs[0] : 'Selección'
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
      setDeckFeedback('Mazo eliminado.');
    } catch {
      setDeckFeedback('No se pudo eliminar el mazo.');
    }
  };

  return (
    <View style={styles.container}>
      {/* Segmented Tabs limpios (3 pestañas: Niveles, Mis Mazos y Archivadas) */}
      <View style={styles.tabsRow}>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => {
            setActiveTab('HIERARCHY');
            setDeckFeedback(null);
          }}
          style={[styles.tabBtn, activeTab === 'HIERARCHY' && styles.tabBtnActive]}
        >
          <FolderKanban
            size={13}
            color={activeTab === 'HIERARCHY' ? '#1C1B1B' : '#5E5E5E'}
          />
          <Text
            style={[styles.tabText, activeTab === 'HIERARCHY' && styles.tabTextActive]}
            numberOfLines={1}
          >
            Niveles
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => setActiveTab('CUSTOM_DECKS')}
          style={[styles.tabBtn, activeTab === 'CUSTOM_DECKS' && styles.tabBtnActive]}
        >
          <Sparkles
            size={13}
            color={activeTab === 'CUSTOM_DECKS' ? '#1C1B1B' : '#166534'}
          />
          <Text
            style={[styles.tabText, activeTab === 'CUSTOM_DECKS' && styles.tabTextActive]}
            numberOfLines={1}
          >
            Mazos ({customDecks.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => {
            setActiveTab('ARCHIVED');
            setDeckFeedback(null);
            setArchivedRefreshToken((t) => t + 1);
          }}
          style={[styles.tabBtn, activeTab === 'ARCHIVED' && styles.tabBtnActive]}
        >
          <Archive
            size={13}
            color={activeTab === 'ARCHIVED' ? '#1C1B1B' : '#5E5E5E'}
          />
          <Text
            style={[styles.tabText, activeTab === 'ARCHIVED' && styles.tabTextActive]}
            numberOfLines={1}
          >
            Archivo ({archivedCount})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Accesos rápidos Sprint Visual 3 min y Quiz Verbos V1-V2-V3 */}
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => router.push({ pathname: '/srs/review', params: { mode: 'SPRINT_3M' } } as any)}
          style={{
            flex: 1,
            paddingVertical: 9,
            paddingHorizontal: 10,
            backgroundColor: '#FFFDF5',
            borderWidth: 1.5,
            borderColor: '#1C1B1B',
            borderRadius: 12,
            alignItems: 'center',
          }}
        >
          <Text style={{ fontSize: 11, fontWeight: '900', color: '#1C1B1B' }}>
            ⚡ Sprint Visual 3m
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => {
            if (localVerbCardsCount < 4) {
              setDeckFeedback('Desbloquea al menos 4 verbos con V1/V2/V3 para activar el Quiz.');
              return;
            }
            setShowVerbQuizModal(true);
          }}
          style={{
            flex: 1,
            paddingVertical: 9,
            paddingHorizontal: 10,
            backgroundColor: '#FFFFFF',
            borderWidth: 1.5,
            borderColor: '#1C1B1B',
            borderRadius: 12,
            alignItems: 'center',
          }}
        >
          <Text style={{ fontSize: 11, fontWeight: '900', color: '#1C1B1B' }}>
            ⚡ Verbos V1-V2-V3 ({verbsWithFormsCount || localVerbCardsCount})
          </Text>
        </TouchableOpacity>
      </View>

      {deckFeedback && (
        <View style={styles.feedbackBox}>
          <Text style={styles.feedbackText}>{deckFeedback}</Text>
          <TouchableOpacity
            onPress={() => setDeckFeedback(null)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <X size={14} color="#765A00" />
          </TouchableOpacity>
        </View>
      )}

      {activeTab === 'HIERARCHY' && (
        <View style={{ gap: 10 }}>
          {/* Selector de Nivel A1 / A2 + Mezclar */}
          <View style={styles.filterRow}>
            {(['A1', 'A2'] as const).map((lvl) => {
              const isSelected = !mixLevels && levelTab === lvl;
              return (
                <TouchableOpacity
                  key={lvl}
                  activeOpacity={0.8}
                  onPress={() => {
                    setMixLevels(false);
                    setLevelTab(lvl);
                  }}
                  style={[styles.levelPill, isSelected && styles.levelPillActive]}
                >
                  <Text
                    style={[
                      styles.levelPillText,
                      isSelected && styles.levelPillTextActive,
                    ]}
                  >
                    Nivel {lvl}
                  </Text>
                </TouchableOpacity>
              );
            })}
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setMixLevels((v) => !v)}
              style={[styles.levelPill, mixLevels && styles.mixPillActive]}
            >
              <Text
                style={[styles.levelPillText, mixLevels && styles.mixPillTextActive]}
              >
                {mixLevels ? '✓ Mezclar A1+A2' : 'Mezclar A1+A2'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Segmented filter de tipo de tarjeta */}
          <View style={styles.typeSegmentedRow}>
            {(['ALL', 'VOCABULARY', 'PHRASE'] as const).map((ft) => {
              const active =
                ft === 'PHRASE'
                  ? filterType === 'PHRASE' || filterType === 'PHRASAL_IDIOM'
                  : filterType === ft;
              return (
                <TouchableOpacity
                  key={ft}
                  activeOpacity={0.8}
                  onPress={() => setFilterType(ft)}
                  style={[styles.typeSegmentBtn, active && styles.typeSegmentBtnActive]}
                >
                  <Text
                    style={[styles.typeSegmentText, active && styles.typeSegmentTextActive]}
                  >
                    {ft === 'ALL'
                      ? 'Combinado'
                      : ft === 'VOCABULARY'
                      ? 'Solo Palabras'
                      : 'Frases útiles'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {(filterType === 'PHRASE' || filterType === 'PHRASAL_IDIOM') && (
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setFilterType('PHRASE')}
                style={[
                  styles.levelPill,
                  filterType === 'PHRASE' && styles.levelPillActive,
                ]}
              >
                <Text
                  style={[
                    styles.levelPillText,
                    filterType === 'PHRASE' && styles.levelPillTextActive,
                  ]}
                >
                  Todas las frases
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setFilterType('PHRASAL_IDIOM')}
                style={[
                  styles.levelPill,
                  filterType === 'PHRASAL_IDIOM' && {
                    backgroundColor: '#FFD400',
                    borderColor: '#1C1B1B',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.levelPillText,
                    filterType === 'PHRASAL_IDIOM' && { color: '#1C1B1B', fontWeight: '900' },
                  ]}
                >
                  ⚡ Phrasal / Modismos ({phrasalIdiomCount})
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Acordeones de Mega-Categorías */}
          {(() => {
            const visibleMegas = effectiveHierarchy
              .map((mega) => ({
                mega,
                visibleSubs: mega.subcategories.filter((s) => {
                  const lvlOk =
                    mixLevels ||
                    s.cefr_levels.length === 0 ||
                    s.cefr_levels.includes(levelTab);
                  if (!lvlOk) return false;
                  if (filterType === 'VOCABULARY' && s.vocabulary_count === 0) return false;
                  if (filterType === 'PHRASE' && s.phrase_count === 0) return false;
                  if (filterType === 'PHRASAL_IDIOM' && (s.phrasal_idiom_count ?? 0) === 0) return false;
                  return true;
                }),
              }))
              .filter((e) => e.visibleSubs.length > 0);

            if (visibleMegas.length === 0) {
              return (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyText}>
                    No tienes tarjetas en {mixLevels ? 'esta selección' : `Nivel ${levelTab}`} con este filtro.
                  </Text>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => {
                      setMixLevels(true);
                      setFilterType('ALL');
                    }}
                    style={styles.emptyActionBtn}
                  >
                    <Text style={styles.emptyActionBtnText}>Mezclar A1+A2</Text>
                  </TouchableOpacity>
                </View>
              );
            }

            return visibleMegas.map(({ mega, visibleSubs }) => {
              const isOpen = expandedMegas[mega.mega_category] ?? true;

              return (
                <View key={mega.mega_category} style={styles.megaBox}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() =>
                      setExpandedMegas((prev) => ({
                        ...prev,
                        [mega.mega_category]: !prev[mega.mega_category],
                      }))
                    }
                    style={styles.megaHeader}
                  >
                    <View style={styles.megaHeaderLeft}>
                      <Text style={styles.megaTitle} numberOfLines={1}>
                        {mega.mega_category}
                      </Text>
                      <View style={styles.megaCountBadge}>
                        <Text style={styles.megaCountText}>{visibleSubs.length}</Text>
                      </View>
                    </View>
                    {isOpen ? (
                      <ChevronDown size={16} color="#5E5E5E" />
                    ) : (
                      <ChevronRight size={16} color="#5E5E5E" />
                    )}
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
                            : filterType === 'PHRASAL_IDIOM'
                            ? sub.phrasal_idiom_count ?? 0
                            : sub.total_cards;
                        return (
                          <TouchableOpacity
                            key={sub.name}
                            activeOpacity={0.8}
                            onPress={() => toggleSub(sub.name)}
                            style={[styles.subTile, selected && styles.subTileSelected]}
                          >
                            <View style={{ flex: 1 }}>
                              <Text style={styles.subTitle} numberOfLines={1}>
                                {sub.name}
                              </Text>
                              <Text style={styles.subMeta} numberOfLines={1}>
                                {sub.vocabulary_count} pal · {sub.phrase_count} fr
                              </Text>
                            </View>
                            <TouchableOpacity
                              activeOpacity={0.8}
                              onPress={(e) => {
                                e.stopPropagation?.();
                                openSubPreview(sub.name);
                              }}
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 3,
                                paddingHorizontal: 7,
                                paddingVertical: 4,
                                borderRadius: 8,
                                borderWidth: 1,
                                borderColor: '#D4D4D4',
                                backgroundColor: '#F7F3F2',
                                marginRight: 5,
                              }}
                              accessibilityRole="button"
                              accessibilityLabel={`Ver vocabulario de ${sub.name}`}
                            >
                              <Eye size={11} color="#1C1B1B" />
                              <Text style={{ fontSize: 10, fontWeight: '800', color: '#1C1B1B' }}>Ver</Text>
                            </TouchableOpacity>
                            <View
                              style={[
                                styles.subCountBadge,
                                selected && styles.subCountBadgeSelected,
                              ]}
                            >
                              {selected ? (
                                <Check size={12} color="#1C1B1B" strokeWidth={3} />
                              ) : (
                                <Text style={styles.subCountText}>{count}</Text>
                              )}
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </View>
              );
            });
          })()}

          {/* Barra inferior de acción multi-selección */}
          {selectedSubs.length > 0 && (
            <View style={styles.selectionBar}>
              <View style={styles.selectionHeaderRow}>
                <Text style={styles.selectionText}>
                  {selectedSubs.length}{' '}
                  {selectedSubs.length === 1 ? 'tema' : 'temas'} ·{' '}
                  <Text style={styles.selectionHighlight}>
                    {selectedVisibleCount} tarjetas
                  </Text>
                </Text>
                <TouchableOpacity
                  onPress={() => setSelectedSubs([])}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                >
                  <Text style={styles.selectionClearText}>Limpiar</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.selectionActionsRow}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => setShowCustomizeModal(true)}
                  style={styles.barBtnWhite}
                >
                  <SlidersHorizontal size={13} color="#1C1B1B" />
                  <Text style={styles.barBtnText}>Personalizar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handleSaveCustomDeck}
                  style={styles.barBtnGreen}
                >
                  <BookmarkPlus size={13} color="#166534" />
                  <Text style={[styles.barBtnText, { color: '#166534' }]}>Guardar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.85}
                  disabled={loadingBatch}
                  onPress={handleStudySelection}
                  style={styles.barBtnYellow}
                >
                  <Play size={12} color="#1C1B1B" fill="#1C1B1B" />
                  <Text style={styles.barBtnText}>
                    {loadingBatch ? 'Cargando...' : 'Estudiar'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() =>
                    router.push({
                      pathname: '/(tabs)/audio' as any,
                      params: {
                        source: 'TOPICS',
                        subCategories: selectedSubs.join(','),
                        label:
                          selectedSubs.length === 1
                            ? selectedSubs[0]
                            : `${selectedSubs.length} temas`,
                      },
                    })
                  }
                  style={styles.barBtnAudio}
                  accessibilityRole="button"
                  accessibilityLabel="Practicar selección en Audio Lab"
                >
                  <Headphones size={14} color="#166534" />
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      )}

      {activeTab === 'ARCHIVED' && (
        <ArchivedCardsPanel
          refreshToken={archivedRefreshToken}
          onChanged={() => {
            loadData();
            onCardsChanged?.();
          }}
        />
      )}

      {activeTab === 'CUSTOM_DECKS' && (
        <View style={{ gap: 8 }}>
          {customDecks.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                Aún no tienes mazos personalizados. Selecciona temas en Por Niveles para crear uno.
              </Text>
            </View>
          ) : (
            customDecks.map((deck) => {
              const isHighlighted = highlightedDeckId === deck.id;
              return (
                <View
                  key={deck.id}
                  style={[styles.deckRow, isHighlighted && styles.deckRowHighlighted]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.deckTitle} numberOfLines={1}>
                      {deck.custom_name}
                    </Text>
                    <Text style={styles.deckSub} numberOfLines={1}>
                      {deck.definition.subcategories.join(', ')} · {deck.usage_count} uso(s)
                    </Text>
                  </View>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => openCustomDeckPreview(deck)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 3,
                      paddingHorizontal: 8,
                      paddingVertical: 7,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: '#D4D4D4',
                      backgroundColor: '#F7F3F2',
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Ver tarjetas de ${deck.custom_name}`}
                  >
                    <Eye size={12} color="#1C1B1B" />
                    <Text style={{ fontSize: 11, fontWeight: '800', color: '#1C1B1B' }}>Ver</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    disabled={loadingBatch}
                    onPress={() => handleStudyCustomDeck(deck)}
                    style={styles.deckStudyBtn}
                  >
                    <Play size={12} color="#1C1B1B" fill="#1C1B1B" />
                    <Text style={styles.deckStudyBtnText}>Estudiar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() =>
                      router.push({
                        pathname: '/(tabs)/audio' as any,
                        params: {
                          source: 'CUSTOM_DECK',
                          customDeckId: deck.id,
                          label: deck.custom_name,
                        },
                      })
                    }
                    style={styles.barBtnAudio}
                    accessibilityRole="button"
                    accessibilityLabel={`Practicar mazo ${deck.custom_name} en Audio Lab`}
                  >
                    <Headphones size={14} color="#166534" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => handleDeleteDeck(deck.id)}
                    style={styles.delBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`Eliminar mazo ${deck.custom_name}`}
                  >
                    <Trash2 size={14} color="#DC2626" />
                  </TouchableOpacity>
                </View>
              );
            })
          )}
        </View>
      )}

      {/* Modal para Personalizar Palabras del Mazo */}
      <Modal
        visible={showCustomizeModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCustomizeModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Personalizar palabras</Text>
              <TouchableOpacity
                onPress={() => setShowCustomizeModal(false)}
                style={styles.modalCloseBtn}
              >
                <X size={16} color="#5E5E5E" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ padding: 14 }} showsVerticalScrollIndicator={false}>
              <TextInput
                value={deckName}
                onChangeText={setDeckName}
                placeholder="Nombre del mazo (opcional)"
                placeholderTextColor="#747878"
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
                        activeOpacity={0.75}
                        onPress={() =>
                          setExcludedCardIds((prev) =>
                            prev.includes(c.id)
                              ? prev.filter((id) => id !== c.id)
                              : [...prev, c.id]
                          )
                        }
                        style={styles.checkRow}
                      >
                        <Text
                          style={[
                            styles.checkRowText,
                            excluded && styles.checkRowTextExcluded,
                          ]}
                          numberOfLines={1}
                        >
                          {c.targetWord} — {c.nativeTranslation}
                        </Text>
                        <View
                          style={[
                            styles.checkBox,
                            !excluded && styles.checkBoxChecked,
                          ]}
                        >
                          {!excluded && (
                            <Check size={12} color="#1C1B1B" strokeWidth={3} />
                          )}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))}
            </ScrollView>
            <View style={styles.modalFooter}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setShowCustomizeModal(false)}
                style={styles.modalDoneBtn}
              >
                <Text style={styles.modalDoneBtnText}>Listo</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={Boolean(previewTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={styles.modalTitle} numberOfLines={1}>
                  {previewTarget?.title || 'Vista previa'}
                </Text>
                {previewTarget?.subtitle ? (
                  <Text style={{ fontSize: 11, fontWeight: '700', color: '#765A00' }} numberOfLines={1}>
                    {previewTarget.subtitle}
                  </Text>
                ) : null}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <AudioSpeedPill compact />
                <TouchableOpacity
                  onPress={() => setPreviewTarget(null)}
                  style={styles.modalCloseBtn}
                >
                  <X size={16} color="#5E5E5E" />
                </TouchableOpacity>
              </View>
            </View>
            <ScrollView style={{ padding: 12 }} showsVerticalScrollIndicator={false}>
              {(previewTarget?.cards || []).length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyText}>
                    No hay tarjetas cargadas en este tema con el filtro actual.
                  </Text>
                </View>
              ) : (
                (previewTarget?.cards || []).map((c) => {
                  const thumb = c.customLocalImageUrl || c.imageUrl;
                  const showVf = isConjugatableVerbCard(c);
                  const resolvedVf = showVf ? resolveVerbForms(c.verbForms, c.targetWord) : null;
                  return (
                    <View
                      key={c.id}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                        padding: 10,
                        marginBottom: 8,
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: '#E0E0E0',
                        backgroundColor: '#FFFFFF',
                      }}
                    >
                      {thumb ? (
                        <Image
                          source={{ uri: thumb }}
                          style={{ width: 52, height: 52, borderRadius: 10, backgroundColor: '#F1EDEC' }}
                          resizeMode="cover"
                        />
                      ) : (
                        <View
                          style={{
                            width: 52,
                            height: 52,
                            borderRadius: 10,
                            backgroundColor: '#F1EDEC',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Text style={{ fontSize: 18 }}>💬</Text>
                        </View>
                      )}
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', gap: 4, marginBottom: 2 }}>
                          <Text
                            style={{
                              fontSize: 9,
                              fontWeight: '900',
                              color: '#765A00',
                              backgroundColor: '#FFF8E1',
                              paddingHorizontal: 5,
                              paddingVertical: 1,
                              borderRadius: 4,
                            }}
                          >
                            {getTypeBadgeLabel(c)}
                          </Text>
                          <Text
                            style={{
                              fontSize: 9,
                              fontWeight: '900',
                              color: '#5E5E5E',
                              backgroundColor: '#F1EDEC',
                              paddingHorizontal: 5,
                              paddingVertical: 1,
                              borderRadius: 4,
                            }}
                          >
                            {c.cefrLevel || 'A1'}
                          </Text>
                        </View>
                        <Text style={{ fontSize: 13, fontWeight: '900', color: '#1C1B1B' }}>
                          {c.targetWord}
                        </Text>
                        <Text style={{ fontSize: 11, fontWeight: '600', color: '#5E5E5E' }}>
                          {c.primaryTranslation || c.nativeTranslation}
                        </Text>
                        {resolvedVf ? (
                          <Text style={{ fontSize: 10, fontWeight: '700', color: '#765A00', marginTop: 2 }}>
                            V1: {resolvedVf.base} · V2: {resolvedVf.past} · V3: {resolvedVf.participle}
                          </Text>
                        ) : null}
                      </View>
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => {
                          Speech.stop();
                          Speech.speak(c.targetWord, { language: 'en-US', rate: audioPlaybackRate });
                        }}
                        style={{
                          padding: 8,
                          borderRadius: 10,
                          backgroundColor: '#FFF8E1',
                          borderWidth: 1,
                          borderColor: '#1C1B1B',
                        }}
                      >
                        <Volume2 size={15} color="#1C1B1B" />
                      </TouchableOpacity>
                    </View>
                  );
                })
              )}
            </ScrollView>
            <View style={[styles.modalFooter, { flexDirection: 'row', gap: 8 }]}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setPreviewTarget(null)}
                style={[styles.barBtnWhite, { flex: 1, justifyContent: 'center', paddingVertical: 10 }]}
              >
                <Text style={styles.barBtnText}>Cerrar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.85}
                disabled={(previewTarget?.cards || []).length === 0}
                onPress={() => previewTarget?.onStudy()}
                style={[
                  styles.modalDoneBtn,
                  { flex: 2, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
                ]}
              >
                <Play size={13} color="#1C1B1B" fill="#1C1B1B" />
                <Text style={styles.modalDoneBtnText}>Estudiar este tema</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <VerbFormsQuizModal
        visible={showVerbQuizModal}
        cards={allCards}
        onClose={() => setShowVerbQuizModal(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    padding: 14,
    marginBottom: 16,
    ...SHADOWS.card,
  },
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: '#F1EDEC',
    borderRadius: 14,
    padding: 3,
    gap: 4,
    marginBottom: 12,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  tabBtnActive: {
    backgroundColor: '#E8B400',
  },
  tabText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5E5E5E',
  },
  tabTextActive: {
    color: '#1C1B1B',
    fontWeight: '900',
  },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#FFF8E1',
    borderWidth: 1,
    borderColor: '#FFE082',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
  },
  feedbackText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: '#765A00',
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  levelPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
  },
  levelPillActive: {
    backgroundColor: '#1C1B1B',
    borderColor: '#1C1B1B',
  },
  levelPillText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#1C1B1B',
  },
  levelPillTextActive: {
    color: '#FFFFFF',
  },
  mixPillActive: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
  },
  mixPillTextActive: {
    color: '#166534',
  },
  typeSegmentedRow: {
    flexDirection: 'row',
    backgroundColor: '#F7F3F2',
    borderRadius: 12,
    padding: 3,
    gap: 3,
  },
  typeSegmentBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeSegmentBtnActive: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  typeSegmentText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#5E5E5E',
  },
  typeSegmentTextActive: {
    color: '#1C1B1B',
    fontWeight: '900',
  },
  megaBox: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  megaHeader: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FDF8F8',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  megaHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    marginRight: 8,
  },
  megaTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#1C1B1B',
    flexShrink: 1,
  },
  megaCountBadge: {
    backgroundColor: '#FFF8E1',
    borderWidth: 1,
    borderColor: '#FFE082',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  megaCountText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#765A00',
  },
  subGrid: {
    padding: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  subTile: {
    width: '48%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
  },
  subTileSelected: {
    backgroundColor: '#FFF8E1',
    borderColor: '#E8B400',
  },
  subTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1C1B1B',
  },
  subMeta: {
    fontSize: 10,
    color: '#5E5E5E',
    marginTop: 1,
  },
  subCountBadge: {
    minWidth: 24,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 999,
    backgroundColor: '#F1EDEC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  subCountBadgeSelected: {
    backgroundColor: '#E8B400',
  },
  subCountText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#5E5E5E',
  },
  selectionBar: {
    padding: 12,
    backgroundColor: '#1C1B1B',
    borderRadius: 16,
    gap: 10,
  },
  selectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectionText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  selectionHighlight: {
    color: '#FFE082',
    fontWeight: '900',
  },
  selectionClearText: {
    color: '#D4D4D8',
    fontSize: 11,
    fontWeight: '700',
  },
  selectionActionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  barBtnWhite: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    paddingHorizontal: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
  },
  barBtnGreen: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    paddingHorizontal: 8,
    backgroundColor: '#DCFCE7',
    borderRadius: 10,
  },
  barBtnYellow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    paddingHorizontal: 8,
    backgroundColor: '#E8B400',
    borderRadius: 10,
  },
  barBtnText: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#1C1B1B',
  },
  emptyCard: {
    paddingVertical: 18,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.border,
    backgroundColor: '#FDF8F8',
    alignItems: 'center',
    gap: 10,
  },
  emptyText: {
    fontSize: 12,
    color: '#5E5E5E',
    textAlign: 'center',
    lineHeight: 17,
  },
  emptyActionBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#E8B400',
  },
  emptyActionBtnText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#1C1B1B',
  },
  deckRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
  },
  deckRowHighlighted: {
    backgroundColor: '#FFFDF5',
    borderColor: '#E8B400',
    borderWidth: 1.5,
  },
  deckTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#1C1B1B',
  },
  deckSub: {
    fontSize: 11,
    color: '#5E5E5E',
    marginTop: 2,
  },
  deckStudyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#E8B400',
  },
  deckStudyBtnText: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#1C1B1B',
  },
  delBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 24,
    maxHeight: '82%',
    overflow: 'hidden',
    ...SHADOWS.card,
  },
  modalHeader: {
    backgroundColor: '#FFFDF5',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderColor: '#EFEAE8',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontWeight: '900',
    fontSize: 16,
    color: '#1C1B1B',
  },
  modalCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F1EDEC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#FDF8F8',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#1C1B1B',
    marginBottom: 12,
  },
  groupBox: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#FDF8F8',
    borderRadius: 14,
    padding: 10,
    marginBottom: 10,
  },
  groupTitle: {
    fontSize: 12,
    fontWeight: '900',
    color: '#1C1B1B',
    marginBottom: 6,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#EFEAE8',
    marginBottom: 5,
  },
  checkRowText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1C1B1B',
  },
  checkRowTextExcluded: {
    textDecorationLine: 'line-through',
    color: '#9CA3AF',
    fontWeight: '500',
  },
  checkBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#C4C7C7',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxChecked: {
    backgroundColor: '#E8B400',
    borderColor: '#E8B400',
  },
  modalFooter: {
    padding: 14,
    borderTopWidth: 1,
    borderColor: '#EFEAE8',
    backgroundColor: '#FFFFFF',
  },
  modalDoneBtn: {
    paddingVertical: 12,
    backgroundColor: '#E8B400',
    borderRadius: 12,
    alignItems: 'center',
  },
  modalDoneBtnText: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#1C1B1B',
  },
  barBtnAudio: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#86EFAC',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
