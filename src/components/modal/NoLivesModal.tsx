import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Heart, Clock, Zap, X, PlayCircle } from 'lucide-react-native';
import { COLORS, SPACING } from '../../constants/theme';
import { useUserStore } from '../../store/useUserStore';
import { Button } from '../common/Button';
import { adsService } from '../../services/adsService';
import { userApiService } from '../../services/api/userApiService';
import { widgetService } from '../../services/widgetService';

interface NoLivesModalProps {
  visible: boolean;
  onClose: () => void;
}

export const NoLivesModal: React.FC<NoLivesModalProps> = ({ visible, onClose }) => {
  const { profile, lives, refillLivesDemo, checkLivesRegeneration } = useUserStore();
  const [timeLeft, setTimeLeft] = useState<string>('00:15:00');
  const [loadingAd, setLoadingAd] = useState(false);
  const [adStatusMsg, setAdStatusMsg] = useState<string | null>(null);
  const [rewardsRemaining, setRewardsRemaining] = useState<number | null>(null);
  const [dailyLimit, setDailyLimit] = useState<number>(5);
  const [adsEnabled, setAdsEnabled] = useState<boolean>(!profile.isPremium);

  useEffect(() => {
    if (!visible) {
      setAdStatusMsg(null);
      return;
    }

    userApiService
      .getAdRewardStatus()
      .then((res) => {
        setAdsEnabled(Boolean(res.ads_enabled));
        setRewardsRemaining(Number(res.rewards_remaining_today ?? 0));
        setDailyLimit(Number(res.daily_limit ?? 5));
      })
      .catch(() => {
        setAdsEnabled(!profile.isPremium);
      });

    const updateCountdown = () => {
      checkLivesRegeneration();
      if (!lives.nextRegenerationAt) {
        setTimeLeft('00:15:00');
        return;
      }

      const diff = new Date(lives.nextRegenerationAt).getTime() - new Date().getTime();
      if (diff <= 0) {
        setTimeLeft('00:00:00');
        checkLivesRegeneration();
        useUserStore.getState().syncWithBackend().catch(() => {});
      } else {
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diff % (1000 * 60)) / 1000);
        setTimeLeft(
          `${hours.toString().padStart(2, '0')}:${minutes
            .toString()
            .padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
        );
      }
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [visible, lives.nextRegenerationAt, profile.isPremium, checkLivesRegeneration]);

  const handleWatchRewardedAd = async () => {
    if (loadingAd) return;
    setAdStatusMsg(null);
    setLoadingAd(true);
    try {
      const result = await adsService.showRewardedForLife(profile.isPremium);
      if (!result.rewarded) {
        setAdStatusMsg(
          result.message || 'No se pudo completar el anuncio. Intenta nuevamente.'
        );
        return;
      }

      const idempotencyKey = `mob-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const now = new Date();
      const localDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

      const grant = await userApiService.claimAdReward({
        provider: result.provider,
        reward_type: 'LIFE',
        idempotency_key: idempotencyKey,
        ad_unit_id: result.adUnitId,
        local_date: localDate,
      });

      useUserStore.setState((state) => ({
        lives: {
          currentLives: grant.current_lives,
          maxLives: grant.max_lives,
          lastLifeLostAt: grant.last_life_lost_at,
          nextRegenerationAt: grant.next_regeneration_at,
        },
      }));
      setRewardsRemaining(grant.rewards_remaining_today);
      widgetService.refreshWidgetsOnResume().catch(() => {});
      setAdStatusMsg('¡+1 vida recuperada!');
      setTimeout(() => {
        onClose();
      }, 650);
    } catch (err: any) {
      const detail =
        err?.response?.data?.detail ||
        err?.message ||
        'No se pudo acreditar la vida en este momento.';
      setAdStatusMsg(String(detail));
    } finally {
      setLoadingAd(false);
    }
  };

  const handleRefill = () => {
    refillLivesDemo();
    onClose();
  };

  const canOfferRewarded =
    Platform.OS === 'android' &&
    adsEnabled &&
    lives.currentLives < lives.maxLives &&
    (rewardsRemaining === null || rewardsRemaining > 0);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.modalCard}>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <X size={20} color={COLORS.onSurface} />
          </TouchableOpacity>

          <View style={styles.iconContainer}>
            <Heart size={48} color={COLORS.heartRed} fill={COLORS.heartRed} />
          </View>

          <Text style={styles.title}>
            {lives.currentLives === 0 ? '¡Te has quedado sin vidas!' : 'Estado de tus Vidas'}
          </Text>

          <Text style={styles.description}>
            Tienes {lives.currentLives} de {lives.maxLives} corazones. Los errores en el Roadmap o en el modo dictado descuentan 1 vida. Recuperas 1 corazón automáticamente cada 15 minutos.
          </Text>

          {lives.currentLives < lives.maxLives && (
            <View style={styles.timerBox}>
              <Clock size={16} color={COLORS.onSurfaceVariant} />
              <Text style={styles.timerLabel}>Próxima regeneración:</Text>
              <Text style={styles.timerValue}>{timeLeft}</Text>
            </View>
          )}

          {adStatusMsg ? (
            <View style={styles.adStatusBox}>
              <Text style={styles.adStatusText}>{adStatusMsg}</Text>
            </View>
          ) : null}

          <View style={styles.actions}>
            {canOfferRewarded ? (
              <Button
                title={
                  loadingAd
                    ? 'Cargando anuncio...'
                    : rewardsRemaining !== null
                    ? `Ver video (+1 vida) · ${rewardsRemaining}/${dailyLimit} hoy`
                    : 'Ver video (+1 vida)'
                }
                onPress={handleWatchRewardedAd}
                disabled={loadingAd}
                variant="accent"
                size="lg"
                icon={
                  loadingAd ? (
                    <ActivityIndicator size="small" color={COLORS.onSurface} />
                  ) : (
                    <PlayCircle size={18} color={COLORS.onSurface} />
                  )
                }
              />
            ) : __DEV__ && lives.currentLives < lives.maxLives ? (
              <Button
                title="Recarga gratuita (Dev)"
                onPress={handleRefill}
                variant="accent"
                size="lg"
                icon={<Zap size={18} color={COLORS.onSurface} />}
              />
            ) : null}

            {rewardsRemaining === 0 && lives.currentLives < lives.maxLives ? (
              <Text style={styles.limitNote}>
                Ya usaste tus {dailyLimit} videos de hoy. Espera la regeneración automática.
              </Text>
            ) : null}

            <Button
              title="Entendido"
              onPress={onClose}
              variant="secondary"
              size="md"
              style={{ marginTop: SPACING.sm }}
            />
          </View>

          <View style={styles.widgetTipBox}>
            <Text style={styles.widgetTipText}>
              💡 <Text style={{ fontWeight: '800' }}>Tip:</Text> Agrega el Widget de FlashLens a tu pantalla de inicio para vigilar tus vidas en tiempo real sin abrir la app.
            </Text>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xl,
    borderRadius: 16,
  },
  closeBtn: {
    position: 'absolute',
    top: SPACING.md,
    right: SPACING.md,
    padding: 4,
  },
  iconContainer: {
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.onSurface,
    textAlign: 'center',
    marginBottom: SPACING.sm,
  },
  description: {
    fontSize: 14,
    color: COLORS.onSurfaceVariant,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: SPACING.lg,
  },
  timerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceContainerLow,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.sm,
    gap: 6,
    marginBottom: SPACING.md,
  },
  timerLabel: {
    fontSize: 13,
    color: COLORS.onSurfaceVariant,
  },
  timerValue: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.onSurface,
  },
  adStatusBox: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 10,
    padding: 10,
    marginBottom: SPACING.md,
  },
  adStatusText: {
    color: '#78350F',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  limitNote: {
    color: COLORS.onSurfaceVariant,
    fontSize: 12,
    textAlign: 'center',
    marginBottom: SPACING.xs,
  },
  actions: {
    width: '100%',
  },
  widgetTipBox: {
    backgroundColor: '#FFFBEB',
    borderRadius: 12,
    padding: 10,
    marginTop: SPACING.md,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  widgetTipText: {
    color: '#765A00',
    fontSize: 11.5,
    lineHeight: 16,
    textAlign: 'center',
  },
});
