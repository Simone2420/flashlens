import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useFlashcardStore } from '../../store/useFlashcardStore';
import { flashcardApiService } from '../../services/api/flashcardApiService';

interface ReviewModeModalProps {
  visible: boolean;
  onClose: () => void;
  onExploreTopics?: () => void;
  batchLimit?: number;
}

export const ReviewModeModal: React.FC<ReviewModeModalProps> = ({
  visible,
  onClose,
  onExploreTopics,
  batchLimit = 15,
}) => {
  const router = useRouter();
  const { cards, getDueCards } = useFlashcardStore();
  const [loadingDue, setLoadingDue] = useState(false);

  const dueCards = getDueCards();
  const hardCards = cards.filter((c) => c.lastRating === 'HARD' || c.lastRating === 'AGAIN');
  const favoriteCards = cards.filter((c) => c.isFavorite);

  const handleSelectDue = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setLoadingDue(true);
    try {
      const res = await flashcardApiService.getPaginatedDue({ onlyDue: true });
      const batch = res.cards;
      const remaining = Math.max(0, (res.total_due ?? 0) - batch.length);
      onClose();
      if (batch.length > 0) {
        router.push({
          pathname: '/srs/review',
          params: {
            mode: 'DUE',
            ids: batch.map((c) => c.id).join(','),
            title: 'Sesión SM-2',
            remaining: String(remaining),
          },
        } as any);
      } else {
        router.push({
          pathname: '/srs/review',
          params: { mode: 'DUE', title: 'Sesión SM-2' },
        } as any);
      }
    } catch {
      const fallback = dueCards.slice(0, batchLimit);
      const remaining = Math.max(0, dueCards.length - fallback.length);
      onClose();
      router.push({
        pathname: '/srs/review',
        params: {
          mode: 'DUE',
          ids: fallback.map((c) => c.id).join(','),
          title: 'Sesión SM-2',
          remaining: String(remaining),
        },
      } as any);
    } finally {
      setLoadingDue(false);
    }
  };

  const handleSelectMode = (mode: 'HARD' | 'FAVORITES' | 'ALL') => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onClose();
    router.push({
      pathname: '/srs/review',
      params: { mode },
    } as any);
  };

  const handleExploreTopics = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onClose();
    onExploreTopics?.();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Modo de Repaso</Text>
              <Text style={styles.subtitle}>Elige cómo deseas practicar tus flashcards hoy</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color="#5E5E5E" />
            </TouchableOpacity>
          </View>

          {/* Opciones */}
          <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 460 }}>
            <View style={styles.optionsList}>
              {/* Opción 1: Pendientes SM-2 paginado */}
              <TouchableOpacity
                disabled={loadingDue}
                style={[styles.optionCard, dueCards.length > 0 && styles.optionCardActiveBlue]}
                onPress={handleSelectDue}
                activeOpacity={0.75}
              >
                <View style={[styles.iconBox, { backgroundColor: '#E0F2FE' }]}>
                  <Ionicons name="time" size={23} color="#0284C7" />
                </View>
                <View style={styles.cardInfo}>
                  <View style={styles.cardHeaderRow}>
                    <Text style={styles.cardTitle}>
                      {loadingDue ? 'Preparando lote...' : 'Pendientes (SM-2)'}
                    </Text>
                    <View
                      style={[
                        styles.badge,
                        dueCards.length > 0 ? styles.badgeBlue : styles.badgeMuted,
                      ]}
                    >
                      <Text style={styles.badgeText}>{dueCards.length}</Text>
                    </View>
                  </View>
                  <Text style={styles.cardDescription}>
                    {dueCards.length > 0
                      ? `Lote óptimo de hasta ${batchLimit} tarjetas priorizadas por memoria.`
                      : '¡Vas al día! Repaso preventivo del algoritmo.'}
                  </Text>
                </View>
              </TouchableOpacity>

              {/* Opción 2: Por Temas y Mis Mazos */}
              {onExploreTopics && (
                <TouchableOpacity
                  style={[styles.optionCard, styles.optionCardActiveGreen]}
                  onPress={handleExploreTopics}
                  activeOpacity={0.75}
                >
                  <View style={[styles.iconBox, { backgroundColor: '#DCFCE7' }]}>
                    <Ionicons name="folder-open" size={22} color="#16A34A" />
                  </View>
                  <View style={styles.cardInfo}>
                    <View style={styles.cardHeaderRow}>
                      <Text style={styles.cardTitle}>Por Temas y Mis Mazos</Text>
                      <View style={[styles.badge, styles.badgeGreen]}>
                        <Text style={styles.badgeText}>A1–A2</Text>
                      </View>
                    </View>
                    <Text style={styles.cardDescription}>
                      Filtra por nivel, área, palabras o frases útiles y combina tus mazos.
                    </Text>
                  </View>
                </TouchableOpacity>
              )}

              {/* Opción 3: Difíciles */}
              <TouchableOpacity
                style={[styles.optionCard, hardCards.length > 0 && styles.optionCardActiveRed]}
                onPress={() => handleSelectMode('HARD')}
                activeOpacity={0.75}
              >
                <View style={[styles.iconBox, { backgroundColor: '#FFE4E6' }]}>
                  <Ionicons name="flame" size={23} color="#E11D48" />
                </View>
                <View style={styles.cardInfo}>
                  <View style={styles.cardHeaderRow}>
                    <Text style={styles.cardTitle}>Vocabulario Difícil</Text>
                    <View
                      style={[
                        styles.badge,
                        hardCards.length > 0 ? styles.badgeDanger : styles.badgeMuted,
                      ]}
                    >
                      <Text style={styles.badgeText}>{hardCards.length}</Text>
                    </View>
                  </View>
                  <Text style={styles.cardDescription}>
                    {hardCards.length > 0
                      ? 'Palabras marcadas como difíciles para reforzar debilidades.'
                      : 'Aún no tienes palabras difíciles marcadas. ¡Excelente dominio!'}
                  </Text>
                </View>
              </TouchableOpacity>

              {/* Opción 4: Flashcards Favoritas */}
              <TouchableOpacity
                style={[
                  styles.optionCard,
                  favoriteCards.length > 0 && styles.optionCardActiveGold,
                ]}
                onPress={() => handleSelectMode('FAVORITES')}
                activeOpacity={0.75}
              >
                <View style={[styles.iconBox, { backgroundColor: '#FEF3C7' }]}>
                  <Ionicons name="star" size={23} color="#D97706" />
                </View>
                <View style={styles.cardInfo}>
                  <View style={styles.cardHeaderRow}>
                    <Text style={styles.cardTitle}>Flashcards Favoritas</Text>
                    <View
                      style={[
                        styles.badge,
                        favoriteCards.length > 0 ? styles.badgeGold : styles.badgeMuted,
                      ]}
                    >
                      <Text style={styles.badgeText}>{favoriteCards.length}</Text>
                    </View>
                  </View>
                  <Text style={styles.cardDescription}>
                    {favoriteCards.length > 0
                      ? 'Tus tarjetas preferidas y destacadas con estrella.'
                      : 'Aún no tienes flashcards favoritas. ¡Marca algunas con la estrella!'}
                  </Text>
                </View>
              </TouchableOpacity>

              {/* Opción 5: Todas las flashcards */}
              <TouchableOpacity
                style={styles.optionCard}
                onPress={() => handleSelectMode('ALL')}
                activeOpacity={0.75}
              >
                <View style={[styles.iconBox, { backgroundColor: '#F3E8FF' }]}>
                  <Ionicons name="albums" size={23} color="#7C3AED" />
                </View>
                <View style={styles.cardInfo}>
                  <View style={styles.cardHeaderRow}>
                    <Text style={styles.cardTitle}>Todas las Flashcards</Text>
                    <View style={[styles.badge, styles.badgeMuted]}>
                      <Text style={styles.badgeText}>{cards.length}</Text>
                    </View>
                  </View>
                  <Text style={styles.cardDescription}>
                    Repaso libre y completo de todo tu mazo personal acumulado.
                  </Text>
                </View>
              </TouchableOpacity>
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
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  container: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1C1B1B',
    letterSpacing: 0.2,
  },
  subtitle: {
    fontSize: 13,
    color: '#5E5E5E',
    marginTop: 3,
  },
  closeBtn: {
    padding: 6,
    borderRadius: 16,
    backgroundColor: '#F1EDEC',
  },
  optionsList: {
    gap: 10,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 13,
    borderWidth: 1.25,
    borderColor: '#E2E8F0',
  },
  optionCardActiveBlue: {
    borderColor: '#BAE6FD',
    backgroundColor: '#F0F9FF',
  },
  optionCardActiveGreen: {
    borderColor: '#86EFAC',
    backgroundColor: '#F0FDF4',
  },
  optionCardActiveRed: {
    borderColor: '#FECDD3',
    backgroundColor: '#FFF1F2',
  },
  optionCardActiveGold: {
    borderColor: '#FDE68A',
    backgroundColor: '#FFFDF5',
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  cardInfo: {
    flex: 1,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 3,
    gap: 8,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1C1B1B',
    flexShrink: 1,
  },
  cardDescription: {
    fontSize: 12,
    color: '#5E5E5E',
    lineHeight: 16,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  badgeBlue: {
    backgroundColor: '#0284C7',
  },
  badgeGreen: {
    backgroundColor: '#16A34A',
  },
  badgeDanger: {
    backgroundColor: '#E11D48',
  },
  badgeGold: {
    backgroundColor: '#D97706',
  },
  badgeMuted: {
    backgroundColor: '#94A3B8',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
});
