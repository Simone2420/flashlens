import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Platform,
  ScrollView,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  withSpring,
  interpolate,
  Easing,
} from 'react-native-reanimated';
import { Volume2, RotateCw, Eye, Star } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { COLORS, SPACING, SHADOWS } from '../../constants/theme';
import { Flashcard, MazoFrontMode, ReviewRating } from '../../types';
import { AudioService } from '../../services/audioService';
import { Badge } from '../common/Badge';
import { useRoadmapStore } from '../../store/useRoadmapStore';
import { useFlashcardStore } from '../../store/useFlashcardStore';
import { useUserStore } from '../../store/useUserStore';
import { AudioSpeedPill } from '../common/AudioSpeedPill';
import { VerbConjugationModal } from './VerbConjugationModal';
import { isConjugatableVerbCard } from '../../services/verbConjugationEngine';

export const getCardEmoji = (card: Flashcard) => {
  const w = (card.targetWord || '').toLowerCase();
  if (w.includes('coffee') || w.includes('mug') || w.includes('cup') || w.includes('taza')) return '☕';
  if (w.includes('laptop') || w.includes('comput')) return '💻';
  if (w.includes('backpack') || w.includes('mochila') || w.includes('bag')) return '🎒';
  if (w.includes('ice') || w.includes('break')) return '🧊';
  if (w.includes('although') || w.includes('aunque')) return '🔗';
  if (w.includes('exhausted') || w.includes('agotado')) return '😫';
  if (w.includes('give up') || w.includes('rendir')) return '🏳️';
  if (w.includes('actually') || w.includes('real')) return '💡';
  if (w.includes('used to') || w.includes('solía') || w.includes('solia')) return '⏳';
  switch (card.conceptCategory) {
    case 'OBJECT': return '📦';
    case 'ACTION_VERB': return '🏃‍♂️';
    case 'IDIOM_EXPRESSION': return '🎭';
    case 'CONNECTOR_TRANSITION': return '🔗';
    case 'PHRASAL_VERB': return '⚡';
    case 'GRAMMAR_RULE': return '📐';
    case 'FALSE_FRIEND': return '⚠️';
    case 'COLLOCATION_PHRASE': return '💬';
    case 'EMOTION_STATE': return '❤️';
    case 'ACTION_COGNITIVE': return '🧠';
    case 'ADVERB_MODIFIER': return '⏱️';
    case 'QUALITY_PERSONALITY': return '🌟';
    case 'CONVERSATIONAL_FILLER': return '🗣️';
    case 'ABSTRACT_NOUN': return '💡';
    default: return '📸';
  }
};

const getCategoryBadgeLabel = (card: Flashcard): string => {
  if (card.cardType === 'PHRASE') return '💬 Frase útil';
  if (card.createdVia === 'CAMERA') return '📸 Captura Lens';
  switch (card.conceptCategory) {
    case 'ACTION_VERB': return '🏃‍♂️ Verbo de Acción';
    case 'IDIOM_EXPRESSION': return '🎭 Modismo';
    case 'CONNECTOR_TRANSITION': return '🔗 Conector';
    case 'PHRASAL_VERB': return '⚡ Phrasal Verb';
    case 'GRAMMAR_RULE': return '📐 Regla Gramatical';
    case 'FALSE_FRIEND': return '⚠️ Falso Amigo';
    case 'COLLOCATION_PHRASE': return '💬 Colocación';
    case 'EMOTION_STATE': return '❤️ Estado Emocional';
    case 'ACTION_COGNITIVE': return '🧠 Acción Cognitiva';
    case 'ADVERB_MODIFIER': return '⏱️ Modificador';
    case 'QUALITY_PERSONALITY': return '🌟 Personalidad';
    case 'CONVERSATIONAL_FILLER': return '🗣️ Muletilla';
    case 'ABSTRACT_NOUN': return '💡 Abstracto';
    default: return 'Vocabulario A1';
  }
};

interface FlipCard3DProps {
  card: Flashcard;
  onRate: (rating: ReviewRating) => void;
  autoPlayAudio?: boolean;
  forcedFrontMode?: MazoFrontMode;
}

const { width, height: screenHeight } = Dimensions.get('window');
const CARD_WIDTH = Math.min(width - 32, 400);
const CARD_HEIGHT = Math.min(Math.max(screenHeight * 0.52, 380), 460);

export const FlipCard3D: React.FC<FlipCard3DProps> = ({
  card,
  onRate,
  autoPlayAudio = false,
  forcedFrontMode,
}) => {
  const [isFlipped, setIsFlipped] = useState(false);
  const [hasImageError, setHasImageError] = useState(false);
  const [showConjugationModal, setShowConjugationModal] = useState(false);
  const isIpaUnlocked = useRoadmapStore(state => state.isNodeCompleted('a1_node_9'));
  const displayedPhonetics = isIpaUnlocked
    ? card.phoneticScript
    : (card.facilitatedPhonetics || card.phoneticScript);
  const rotation = useSharedValue(0);

  // Obtener otros significados / sinónimos admitidos excluyendo la traducción principal
  const primaryText = (card.primaryTranslation || card.nativeTranslation || '').toLowerCase().trim();
  const rawAccepted = Array.isArray(card.acceptedTranslations) ? card.acceptedTranslations : [];
  const otherMeanings = Array.from(
    new Set(
      rawAccepted
        .map(m => m.trim())
        .filter(m => {
          const lower = m.toLowerCase();
          return (
            lower.length > 0 &&
            lower !== primaryText &&
            !primaryText.startsWith(lower) &&
            !lower.startsWith(primaryText)
          );
        })
    )
  );

  const { profile, updatePreferences, audioPlaybackRate } = useUserStore();
  const [frontMode, setFrontMode] = useState<MazoFrontMode>(
    profile.mazoFrontMode || 'ENGLISH_IMAGE'
  );
  const [minimalMode, setMinimalMode] = useState<boolean>(
    (profile.mazoFrontMode || 'ENGLISH_IMAGE') === 'IMAGE_ONLY'
      ? false
      : Boolean(profile.mazoMinimalMode)
  );
  const effectiveFrontMode: MazoFrontMode = forcedFrontMode ?? frontMode;
  const effectiveMinimalMode = effectiveFrontMode === 'IMAGE_ONLY' ? false : minimalMode;

  useEffect(() => {
    const nextFront = profile.mazoFrontMode || 'ENGLISH_IMAGE';
    setFrontMode(nextFront);
    setMinimalMode(nextFront === 'IMAGE_ONLY' ? false : Boolean(profile.mazoMinimalMode));
  }, [profile.mazoFrontMode, profile.mazoMinimalMode]);

  useEffect(() => {
    // Reset flip state when card changes
    setIsFlipped(false);
    rotation.value = 0;
    setHasImageError(false);
    setShowConjugationModal(false);

    // Solo reproducir en el frente cuando el texto en inglés ya está visible (evita spoilers en ES+Img / Solo Img)
    if (autoPlayAudio && effectiveFrontMode === 'ENGLISH_IMAGE') {
      AudioService.speak(card.targetWord, { language: 'en-US', rate: audioPlaybackRate });
    }
  }, [card.id]);

  const toggleFlip = () => {
    const nextFlipped = !isFlipped;
    setIsFlipped(nextFlipped);
    rotation.value = withTiming(nextFlipped ? 180 : 0, {
      duration: 350,
      easing: Easing.inOut(Easing.ease),
    });

    if (nextFlipped) {
      AudioService.speak(card.targetWord, { language: 'en-US', rate: audioPlaybackRate });
    }
  };

  const toggleFavorite = useFlashcardStore(state => state.toggleFavorite);
  const storeIsFavorite = useFlashcardStore(state =>
    state.cards.find(c => c.id === card.id)?.isFavorite
  );
  const [optimisticFav, setOptimisticFav] = useState<boolean | null>(null);

  const isFav = optimisticFav !== null
    ? optimisticFav
    : (storeIsFavorite !== undefined ? storeIsFavorite : !!card.isFavorite);

  useEffect(() => {
    setOptimisticFav(null);
  }, [card.id, storeIsFavorite, card.isFavorite]);

  const favScale = useSharedValue(1);
  const favAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: favScale.value }],
  }));

  const handleToggleFavorite = (e?: any) => {
    e?.stopPropagation?.();
    const nextFav = !isFav;
    setOptimisticFav(nextFav);

    favScale.value = withSequence(
      withSpring(1.4, { damping: 4, stiffness: 250 }),
      withSpring(1.0, { damping: 10, stiffness: 180 })
    );

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    toggleFavorite(card.id);
  };

  const frontAnimatedStyle = useAnimatedStyle(() => {
    const rotateValue = interpolate(rotation.value, [0, 180], [0, 180]);
    return {
      transform: [{ perspective: 1000 }, { rotateY: `${rotateValue}deg` }],
      backfaceVisibility: 'hidden',
      zIndex: isFlipped ? 0 : 1,
    };
  });

  const backAnimatedStyle = useAnimatedStyle(() => {
    const rotateValue = interpolate(rotation.value, [0, 180], [180, 360]);
    return {
      transform: [{ perspective: 1000 }, { rotateY: `${rotateValue}deg` }],
      backfaceVisibility: 'hidden',
      zIndex: isFlipped ? 1 : 0,
    };
  });

  const handleSpeak = (text: string) => {
    AudioService.speak(text, { language: 'en-US', rate: audioPlaybackRate });
  };

  const handleFrontModeChange = async (mode: MazoFrontMode) => {
    if (forcedFrontMode) return;
    setFrontMode(mode);
    if (mode === 'IMAGE_ONLY') setMinimalMode(false);
    try {
      await updatePreferences({
        mazo_front_mode: mode,
        mazo_minimal_mode: mode === 'IMAGE_ONLY' ? false : minimalMode,
      });
    } catch {
      // ignore offline
    }
  };

  const handleMinimalToggle = async () => {
    if (forcedFrontMode || frontMode === 'IMAGE_ONLY') return;
    const next = !minimalMode;
    setMinimalMode(next);
    try {
      await updatePreferences({ mazo_minimal_mode: next });
    } catch {
      // ignore offline
    }
  };

  const effectiveImage = card.customLocalImageUrl || card.imageUrl;
  const isPhrase = card.cardType === 'PHRASE';
  const showMinimalTextStage = effectiveMinimalMode && effectiveFrontMode !== 'IMAGE_ONLY';
  const showContext =
    Boolean(card.contextSentence) &&
    card.contextSentence.trim().toLowerCase() !== card.targetWord.trim().toLowerCase();
  const verbFormEntries = [
    { label: 'Base', value: card.verbForms?.base },
    { label: 'Pasado', value: card.verbForms?.past },
    { label: 'Participio', value: card.verbForms?.participle },
  ].filter((item): item is { label: string; value: string } => Boolean(item.value));
  const frontPromptLabel =
    effectiveFrontMode === 'IMAGE_ONLY'
      ? 'Adquisición visual · Solo imagen'
      : effectiveFrontMode === 'SPANISH_IMAGE'
      ? '¿Cómo se dice en inglés?'
      : '¿Qué significa en español?';
  const adaptiveWordSize =
    isPhrase || (card.targetWord || '').length > 22 ? 20 : 26;

  return (
    <View style={styles.container}>
      {/* Barra de Modos v1.2 — Segmented editorial limpio */}
      <View style={[styles.modeBarRow, { flexWrap: 'wrap' }]}>
        {forcedFrontMode ? (
          <View style={[styles.modeSegmentPill, styles.modeSegmentPillActive]}>
            <Text style={[styles.modeSegmentText, styles.modeSegmentTextActive]}>
              ⚡ Sprint Visual · Solo Img
            </Text>
          </View>
        ) : (
          <View style={styles.modeSegmentedTrack}>
            {(
              [
                { id: 'ENGLISH_IMAGE', label: 'EN + Img' },
                { id: 'SPANISH_IMAGE', label: 'ES + Img' },
                { id: 'IMAGE_ONLY', label: 'Solo Img' },
              ] as const
            ).map((m) => {
              const active = frontMode === m.id;
              return (
                <TouchableOpacity
                  key={m.id}
                  activeOpacity={0.85}
                  onPress={() => handleFrontModeChange(m.id)}
                  style={[styles.modeSegmentPill, active && styles.modeSegmentPillActive]}
                >
                  <Text style={[styles.modeSegmentText, active && styles.modeSegmentTextActive]}>
                    {m.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <AudioSpeedPill compact />
          {!forcedFrontMode && (
            <TouchableOpacity
              activeOpacity={0.8}
              disabled={frontMode === 'IMAGE_ONLY'}
              onPress={handleMinimalToggle}
              style={[
                styles.minimalTogglePill,
                frontMode === 'IMAGE_ONLY' && styles.minimalToggleDisabled,
                frontMode !== 'IMAGE_ONLY' && minimalMode && styles.minimalToggleActive,
              ]}
            >
              <Text
                style={[
                  styles.minimalToggleText,
                  frontMode === 'IMAGE_ONLY' && styles.minimalToggleTextDisabled,
                  frontMode !== 'IMAGE_ONLY' && minimalMode && styles.minimalToggleTextActive,
                ]}
              >
                {frontMode === 'IMAGE_ONLY' ? 'Minimal N/A' : minimalMode ? 'Minimal ON' : 'Minimal'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Contenedor de la Tarjeta Flip */}
      <View style={styles.cardWrapper}>
        {/* LADO A: ESTÍMULO VISUAL / TEXTUAL */}
        <Animated.View
          style={[
            styles.card,
            styles.cardFront,
            isPhrase && styles.cardPhraseAccent,
            frontAnimatedStyle,
          ]}
        >
          <View style={styles.cardHeader}>
            <Badge label={getCategoryBadgeLabel(card)} variant={isPhrase ? 'accent' : 'default'} />
            <View style={styles.headerActions}>
              <TouchableOpacity
                onPress={handleToggleFavorite}
                style={[
                  styles.soundButton,
                  styles.favoriteButton,
                  isFav && styles.favoriteButtonActive,
                ]}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={isFav ? 'Quitar de favoritas' : 'Marcar como tarjeta favorita'}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Animated.View style={favAnimatedStyle}>
                  <Star
                    size={19}
                    color={isFav ? '#D97706' : COLORS.onSurfaceVariant}
                    fill={isFav ? '#F59E0B' : 'transparent'}
                  />
                </Animated.View>
              </TouchableOpacity>
              {effectiveFrontMode === 'ENGLISH_IMAGE' && (
                <TouchableOpacity
                  onPress={() => handleSpeak(card.targetWord)}
                  style={styles.soundButton}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel="Escuchar pronunciación en inglés"
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Volume2 size={20} color={COLORS.onSurface} />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Área interactiva de toque para girar la tarjeta (aislada del header) */}
          <TouchableOpacity
            activeOpacity={0.94}
            onPress={toggleFlip}
            style={styles.frontBodyTouchable}
            accessibilityRole="button"
            accessibilityLabel="Girar tarjeta para revelar el significado"
          >
            {showMinimalTextStage ? (
              <View style={styles.minimalStage}>
                <Text style={styles.minimalEyebrow}>
                  {frontMode === 'SPANISH_IMAGE' ? 'ESPAÑOL → INGLÉS' : 'INGLÉS → ESPAÑOL'}
                </Text>
                <Text
                  style={[
                    styles.minimalMainText,
                    isPhrase && styles.minimalMainTextPhrase,
                  ]}
                >
                  {frontMode === 'SPANISH_IMAGE' ? card.nativeTranslation : card.targetWord}
                </Text>
              </View>
            ) : (
              <>
                <View style={styles.imageContainer}>
                  {/* Capa Base: Siempre renderizada para cero pantallas en blanco */}
                  <View style={styles.cardImagePlaceholder}>
                    <View style={styles.emojiCircle}>
                      <Text style={styles.cardEmoji}>{getCardEmoji(card)}</Text>
                    </View>
                    <Text style={styles.placeholderCategory}>
                      {card.conceptCategory} • {card.partOfSpeech}
                    </Text>
                  </View>

                  {/* Capa Superior: Imagen real montada con transición suave */}
                  {effectiveImage && !hasImageError ? (
                    <ExpoImage
                      source={{ uri: effectiveImage }}
                      style={[styles.cardImage, StyleSheet.absoluteFillObject]}
                      contentFit="cover"
                      transition={250}
                      cachePolicy="memory-disk"
                      onError={() => setHasImageError(true)}
                    />
                  ) : null}
                </View>

                {effectiveFrontMode !== 'IMAGE_ONLY' && (
                  <View style={styles.frontWordPill}>
                    <Text
                      style={[
                        styles.frontWordPillText,
                        isPhrase && styles.frontWordPillTextPhrase,
                      ]}
                      numberOfLines={3}
                    >
                      {effectiveFrontMode === 'SPANISH_IMAGE' ? card.nativeTranslation : card.targetWord}
                    </Text>
                  </View>
                )}
              </>
            )}

            <View style={styles.stimulusFooter}>
              <View style={styles.promptBadge}>
                <Eye size={14} color={COLORS.onSurfaceVariant} />
                <Text style={styles.promptText}>{frontPromptLabel}</Text>
              </View>
              <Text style={styles.tapPrompt}>Toca la tarjeta para revelar ↻</Text>
            </View>
          </TouchableOpacity>
        </Animated.View>

        {/* LADO B: REVELACIÓN & CONTEXTO */}
        <Animated.View
          style={[
            styles.card,
            styles.cardBack,
            isPhrase && styles.cardPhraseAccent,
            backAnimatedStyle,
          ]}
        >
          <View style={styles.cardHeader}>
            <Badge label="Revelación" variant="accent" />
            <View style={styles.headerActions}>
              <TouchableOpacity
                onPress={handleToggleFavorite}
                style={[
                  styles.soundButton,
                  styles.favoriteButton,
                  isFav && styles.favoriteButtonActive,
                ]}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={isFav ? 'Quitar de favoritas' : 'Marcar como tarjeta favorita'}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Animated.View style={favAnimatedStyle}>
                  <Star
                    size={19}
                    color={isFav ? '#D97706' : COLORS.onSurfaceVariant}
                    fill={isFav ? '#F59E0B' : 'transparent'}
                  />
                </Animated.View>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleSpeak(card.targetWord)}
                style={styles.soundButton}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Escuchar pronunciación en inglés"
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Volume2 size={20} color={COLORS.onSurface} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={toggleFlip}
                style={styles.soundButton}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Volver al frente de la tarjeta"
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <RotateCw size={18} color={COLORS.onSurfaceVariant} />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.backContent}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.backScrollContent}
              style={{ width: '100%' }}
              nestedScrollEnabled
            >
              {/* Micro-Avatar Visual de Asociación */}
              <View style={styles.revelationAvatarRow}>
                {effectiveImage && !hasImageError ? (
                  <ExpoImage
                    source={{ uri: effectiveImage }}
                    style={styles.revelationThumb}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                  />
                ) : (
                  <View style={styles.revelationEmojiBadge}>
                    <Text style={styles.revelationEmojiText}>{getCardEmoji(card)}</Text>
                  </View>
                )}
              </View>

              {frontMode === 'IMAGE_ONLY' && (
                <View style={styles.langPillDark}>
                  <Text style={styles.langPillDarkText}>EN</Text>
                </View>
              )}

              <Text style={[styles.targetWord, { fontSize: adaptiveWordSize }]}>
                {card.targetWord}
              </Text>

              {/* Pronunciación Dual: IPA y Facilitada */}
              {(card.phoneticScript || card.facilitatedPhonetics) && (
                <View style={styles.phoneticsRow}>
                  {card.phoneticScript ? (
                    <Text style={styles.ipaText}>{card.phoneticScript}</Text>
                  ) : null}
                  {card.facilitatedPhonetics ? (
                    <View style={styles.facilitatedBadge}>
                      <Text style={styles.facilitatedText}>{`🗣️ "${card.facilitatedPhonetics}"`}</Text>
                    </View>
                  ) : null}
                </View>
              )}

              <View style={styles.divider} />

              {frontMode === 'IMAGE_ONLY' && (
                <View style={styles.langPillGold}>
                  <Text style={styles.langPillGoldText}>ES</Text>
                </View>
              )}

              <Text
                style={[
                  styles.nativeTranslation,
                  frontMode === 'IMAGE_ONLY' && styles.nativeTranslationBilingual,
                ]}
              >
                {card.primaryTranslation || card.nativeTranslation}
              </Text>

              {/* 3 Formas Verbales Interactivas (con audio por forma) */}
              {verbFormEntries.length > 0 && (
                <View style={styles.verbFormsGrid}>
                  {verbFormEntries.map((vf) => (
                    <TouchableOpacity
                      key={vf.label}
                      activeOpacity={0.8}
                      onPress={() => handleSpeak(vf.value)}
                      style={styles.verbFormCard}
                    >
                      <View style={styles.verbFormTopRow}>
                        <Text style={styles.verbFormLabel}>{vf.label}</Text>
                        <Volume2 size={11} color="#765A00" />
                      </View>
                      <Text style={styles.verbFormValue} numberOfLines={1}>
                        {vf.value}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {isConjugatableVerbCard(card) && (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => setShowConjugationModal(true)}
                  style={{
                    marginTop: 8,
                    paddingVertical: 8,
                    paddingHorizontal: 10,
                    backgroundColor: '#FFF8E1',
                    borderWidth: 1.5,
                    borderColor: '#1C1B1B',
                    borderRadius: 10,
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '900', color: '#1C1B1B' }}>
                    📐 Ver conjugación completa
                  </Text>
                </TouchableOpacity>
              )}

              {/* Otros Significados / Sinónimos Admitidos */}
              {otherMeanings.length > 0 && (
                <View style={styles.otherMeaningsContainer}>
                  <Text style={styles.otherMeaningsLabel}>Otros significados:</Text>
                  <View style={styles.otherMeaningsRow}>
                    {otherMeanings.map((meaning, idx) => (
                      <View key={idx} style={styles.otherMeaningChip}>
                        <Text style={styles.otherMeaningText}>{meaning}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {/* Fórmula Gramatical */}
              {card.grammarFormula ? (
                <View style={styles.grammarFormulaContainer}>
                  <Text style={styles.formulaLabel}>📐 Estructura / Regla:</Text>
                  <Text style={styles.formulaText}>{card.grammarFormula}</Text>
                </View>
              ) : null}

              {card.literalMeaning ? (
                <Text style={{ fontSize: 11, color: '#5E5E5E', marginTop: 4 }}>
                  <Text style={{ fontWeight: '800', color: '#1C1B1B' }}>Literal: </Text>
                  {card.literalMeaning}
                </Text>
              ) : null}

              {card.commonMistake ? (
                <View
                  style={{
                    marginTop: 6,
                    padding: 8,
                    backgroundColor: '#FEF2F2',
                    borderLeftWidth: 3,
                    borderLeftColor: '#EF4444',
                    borderRadius: 6,
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '700', color: '#991B1B' }}>
                    ⚠️ Evita: {card.commonMistake}
                  </Text>
                </View>
              ) : null}

              {card.collocations && card.collocations.length > 0 ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                  {card.collocations.slice(0, 3).map((col, idx) => (
                    <View
                      key={idx}
                      style={{
                        paddingHorizontal: 6,
                        paddingVertical: 2,
                        backgroundColor: '#FFFFFF',
                        borderWidth: 1,
                        borderColor: '#D4D4D4',
                        borderRadius: 5,
                      }}
                    >
                      <Text style={{ fontSize: 10, fontWeight: '700', color: '#404040' }}>
                        {col}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {/* Truco Mnemotécnico */}
              {card.mnemonicHint ? (
                <View style={styles.mnemonicContainer}>
                  <Text style={styles.mnemonicLabel}>💡 Nemotécnica:</Text>
                  <Text style={styles.mnemonicText}>{card.mnemonicHint}</Text>
                </View>
              ) : null}

              {showContext ? (
                <View style={styles.contextContainer}>
                  <View style={styles.contextHeader}>
                    <Text style={styles.contextLabel}>Oración en contexto:</Text>
                    <TouchableOpacity onPress={() => handleSpeak(card.contextSentence)}>
                      <Volume2 size={15} color={COLORS.onSurfaceVariant} />
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.contextSentence}>{`"${card.contextSentence}"`}</Text>
                  {card.contextTranslation ? (
                    <Text style={styles.contextTranslation}>{`"${card.contextTranslation}"`}</Text>
                  ) : null}
                </View>
              ) : null}
            </ScrollView>
          </View>

          <View style={styles.backFooter}>
            <Text style={styles.intervalInfo}>
              Intervalo actual: {card.intervalDays} {card.intervalDays === 1 ? 'día' : 'días'} · Repeticiones: {card.repetitionNumber}
            </Text>
          </View>
        </Animated.View>
      </View>

      {/* 4 BOTONES DE EVALUACIÓN SM-2 */}
      {isFlipped ? (
        <View style={styles.ratingBar}>
          <TouchableOpacity
            style={[styles.ratingBtn, { backgroundColor: COLORS.srsAgain }]}
            onPress={() => onRate('AGAIN')}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Calificar como Mal: Repasar en 1 día"
          >
            <Text style={styles.ratingTitle}>Mal</Text>
            <Text style={styles.ratingSub}>1 d</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.ratingBtn, { backgroundColor: COLORS.srsHard }]}
            onPress={() => onRate('HARD')}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={`Calificar como Difícil: Repasar en ${Math.max(1, Math.round((card.intervalDays || 1) * 1.2))} días`}
          >
            <Text style={styles.ratingTitle}>Difícil</Text>
            <Text style={styles.ratingSub}>
              {Math.max(1, Math.round((card.intervalDays || 1) * 1.2))} d
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.ratingBtn, { backgroundColor: COLORS.srsGood }]}
            onPress={() => onRate('GOOD')}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={`Calificar como Bien: Repasar en ${card.repetitionNumber === 0 ? '1' : Math.round((card.intervalDays || 1) * card.easeFactor)} días`}
          >
            <Text style={styles.ratingTitle}>Bien</Text>
            <Text style={styles.ratingSub}>
              {card.repetitionNumber === 0 ? '1 d' : `${Math.round((card.intervalDays || 1) * card.easeFactor)} d`}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.ratingBtn, { backgroundColor: COLORS.srsEasy }]}
            onPress={() => onRate('EASY')}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={`Calificar como Fácil: Repasar en ${card.repetitionNumber === 0 ? '2' : Math.round((card.intervalDays || 1) * card.easeFactor * 1.3)} días`}
          >
            <Text style={styles.ratingTitle}>Fácil</Text>
            <Text style={styles.ratingSub}>
              {card.repetitionNumber === 0 ? '2 d' : `${Math.round((card.intervalDays || 1) * card.easeFactor * 1.3)} d`}
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity
          style={styles.flipActionBtn}
          onPress={toggleFlip}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Girar tarjeta y revelar significado"
        >
          <RotateCw size={18} color={COLORS.onSurface} />
          <Text style={styles.flipActionText}>GIRAR Y REVELAR</Text>
        </TouchableOpacity>
      )}

      <VerbConjugationModal
        visible={showConjugationModal}
        card={card}
        onClose={() => setShowConjugationModal(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    width: '100%',
  },
  modeBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: CARD_WIDTH,
    marginBottom: 12,
    gap: 8,
  },
  modeSegmentedTrack: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#F1EDEC',
    borderRadius: 14,
    padding: 3,
    gap: 2,
  },
  modeSegmentPill: {
    flex: 1,
    paddingVertical: 7,
    paddingHorizontal: 6,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeSegmentPillActive: {
    backgroundColor: '#FFFFFF',
    ...SHADOWS.card,
  },
  modeSegmentText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#5E5E5E',
  },
  modeSegmentTextActive: {
    color: '#1C1B1B',
    fontWeight: '900',
  },
  minimalTogglePill: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#FFFFFF',
  },
  minimalToggleActive: {
    backgroundColor: '#1C1B1B',
    borderColor: '#1C1B1B',
  },
  minimalToggleDisabled: {
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
  },
  minimalToggleText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#1C1B1B',
  },
  minimalToggleTextActive: {
    color: '#FFFFFF',
  },
  minimalToggleTextDisabled: {
    color: '#9CA3AF',
  },
  cardWrapper: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    position: 'relative',
  },
  card: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    position: 'absolute',
    top: 0,
    left: 0,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    borderRadius: 22,
    justifyContent: 'space-between',
    ...SHADOWS.card,
  },
  cardPhraseAccent: {
    borderLeftWidth: 4,
    borderLeftColor: COLORS.accent,
  },
  cardFront: {
    backgroundColor: COLORS.background,
  },
  cardBack: {
    backgroundColor: COLORS.surfaceContainerLow,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  soundButton: {
    padding: 8,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceContainerLow,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  favoriteButton: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  favoriteButtonActive: {
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
  },
  frontBodyTouchable: {
    flex: 1,
    justifyContent: 'space-between',
  },
  minimalStage: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  minimalEyebrow: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1,
    color: '#765A00',
    backgroundColor: '#FFF8E1',
    borderWidth: 1,
    borderColor: '#FFE082',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 16,
  },
  minimalMainText: {
    fontSize: 30,
    fontWeight: '900',
    color: COLORS.onSurface,
    textAlign: 'center',
    lineHeight: 36,
  },
  minimalMainTextPhrase: {
    fontSize: 22,
    lineHeight: 30,
  },
  imageContainer: {
    flex: 1,
    marginVertical: SPACING.sm + 4,
    backgroundColor: COLORS.surfaceContainer,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    overflow: 'hidden',
  },
  frontWordPill: {
    backgroundColor: '#FFFDF5',
    borderWidth: 1,
    borderColor: '#FFE082',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 10,
    alignItems: 'center',
  },
  frontWordPillText: {
    fontSize: 19,
    fontWeight: '800',
    color: '#1C1B1B',
    textAlign: 'center',
  },
  frontWordPillTextPhrase: {
    fontSize: 15,
    lineHeight: 20,
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  cardImagePlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceContainerLow,
    padding: SPACING.md,
  },
  emojiCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.surfaceContainerHigh,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardEmoji: {
    fontSize: 44,
  },
  placeholderWord: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.onSurface,
    textAlign: 'center',
  },
  placeholderCategory: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 4,
  },
  stimulusFooter: {
    alignItems: 'center',
    gap: 6,
  },
  promptBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: COLORS.surfaceContainer,
  },
  promptText: {
    fontSize: 12,
    color: COLORS.onSurfaceVariant,
    fontWeight: '600',
  },
  tapPrompt: {
    fontSize: 13,
    color: COLORS.onSurface,
    fontWeight: '700',
  },
  backContent: {
    flex: 1,
    width: '100%',
    overflow: 'hidden',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  phoneticsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
    marginBottom: 6,
  },
  ipaText: {
    color: '#64748B',
    fontSize: 14,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  facilitatedBadge: {
    backgroundColor: '#F1EDEC',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2DDDC',
  },
  facilitatedText: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '700',
  },
  revelationAvatarRow: {
    marginBottom: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  revelationThumb: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: COLORS.accent,
  },
  revelationEmojiBadge: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.surfaceContainerHigh,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  revelationEmojiText: {
    fontSize: 26,
  },
  targetWord: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.onSurface,
    textAlign: 'center',
  },
  phonetic: {
    fontSize: 16,
    color: COLORS.onSurfaceVariant,
    marginTop: 4,
    fontStyle: 'italic',
  },
  divider: {
    height: 1,
    width: 60,
    backgroundColor: COLORS.accent,
    marginVertical: SPACING.md,
  },
  langPillDark: {
    backgroundColor: '#1C1B1B',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginBottom: 4,
  },
  langPillDarkText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.6,
  },
  langPillGold: {
    backgroundColor: '#FFF8E1',
    borderWidth: 1,
    borderColor: '#FFE082',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginBottom: 4,
  },
  langPillGoldText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#765A00',
    letterSpacing: 0.6,
  },
  nativeTranslation: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.onSurface,
    textAlign: 'center',
    marginBottom: 6,
  },
  nativeTranslationBilingual: {
    fontSize: 22,
    fontWeight: '900',
    color: '#765A00',
  },
  verbFormsGrid: {
    flexDirection: 'row',
    gap: 6,
    width: '100%',
    marginTop: 8,
    marginBottom: 6,
  },
  verbFormCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingVertical: 7,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  verbFormTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  verbFormLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#747878',
    textTransform: 'uppercase',
  },
  verbFormValue: {
    fontSize: 12,
    fontWeight: '900',
    color: '#1C1B1B',
  },
  otherMeaningsContainer: {
    alignItems: 'center',
    marginBottom: SPACING.sm,
    width: '100%',
  },
  otherMeaningsLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  otherMeaningsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
  },
  otherMeaningChip: {
    backgroundColor: '#FFF9E6',
    borderWidth: 1,
    borderColor: '#E8B400',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  otherMeaningText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#765A00',
  },
  contextContainer: {
    width: '100%',
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: SPACING.md,
    marginTop: SPACING.sm,
  },
  contextHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  contextLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    color: COLORS.onSurfaceVariant,
  },
  contextSentence: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.onSurface,
    lineHeight: 20,
  },
  contextTranslation: {
    fontSize: 13,
    color: COLORS.onSurfaceVariant,
    marginTop: 4,
    fontStyle: 'italic',
  },
  backScrollContent: {
    alignItems: 'center',
    paddingHorizontal: SPACING.xs,
    paddingBottom: SPACING.md,
  },
  grammarFormulaContainer: {
    width: '100%',
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    padding: SPACING.sm,
    marginTop: 8,
    borderRadius: 10,
  },
  formulaLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0369A1',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  formulaText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0C4A6E',
  },
  mnemonicContainer: {
    width: '100%',
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: SPACING.sm,
    marginTop: 8,
    borderRadius: 10,
  },
  mnemonicLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#B45309',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  mnemonicText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#78350F',
    lineHeight: 17,
  },
  backFooter: {
    alignItems: 'center',
    paddingTop: SPACING.sm,
  },
  intervalInfo: {
    fontSize: 11,
    color: COLORS.onSurfaceVariant,
  },
  ratingBar: {
    flexDirection: 'row',
    width: CARD_WIDTH,
    marginTop: SPACING.md,
    gap: 8,
  },
  ratingBtn: {
    flex: 1,
    minHeight: 50,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  ratingTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  ratingSub: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 11,
    marginTop: 2,
  },
  flipActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: CARD_WIDTH,
    marginTop: SPACING.md,
    minHeight: 50,
    paddingVertical: 13,
    backgroundColor: COLORS.accent,
    borderRadius: 14,
    ...SHADOWS.glow,
  },
  flipActionText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.onSurface,
    letterSpacing: 1,
  },
});
