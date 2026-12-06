import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Camera, Compass, Zap, ArrowRight, Sparkles, X } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { SPACING } from '../../constants/theme';

interface FirstTimeSpotlightModalProps {
  visible: boolean;
  onStartFirstLesson: () => void;
  onOpenCamera: () => void;
  onDismiss: () => void;
}

const STEPS = [
  {
    badge: 'PASO 1 DE 3 · TU ENTORNO',
    title: 'Convierte lo que ves en vocabulario',
    description:
      'Toca la cámara (Lens) y apunta a cualquier objeto real —o di una frase en español— para guardar tu tarjeta con pronunciación nativa al instante.',
    tip: 'Ideal para aprender palabras que sí usas en tu día a día.',
    Icon: Camera,
    accent: '#FEF3C7',
    iconColor: '#92400E',
  },
  {
    badge: 'PASO 2 DE 3 · DESDE CERO',
    title: 'Ruta guiada en bloques de 3 minutos',
    description:
      'En Roadmap tienes lecciones cortas con explicaciones claras antes de cada práctica. Avanza sin anuncios ni presión, al ritmo que prefieras.',
    tip: 'Si ya sabes algo de inglés, también puedes saltar temas con pruebas rápidas.',
    Icon: Compass,
    accent: '#DCFCE7',
    iconColor: '#166534',
  },
  {
    badge: 'PASO 3 DE 3 · DÍAS OCUPADOS',
    title: 'Memoria rápida en 2 minutos',
    description:
      'Cuando tengas poco tiempo, entra a "Tu meta de hoy" en Inicio. Y si estás en la calle o el trabajo, puedes pausar el micrófono 15 min sin perder avance.',
    tip: 'Solo 2 a 3 minutos diarios bastan para mantener tu racha.',
    Icon: Zap,
    accent: '#E0F2FE',
    iconColor: '#075985',
  },
];

export const FirstTimeSpotlightModal: React.FC<FirstTimeSpotlightModalProps> = ({
  visible,
  onStartFirstLesson,
  onOpenCamera,
  onDismiss,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const current = STEPS[stepIdx];
  const Icon = current.Icon;
  const isLast = stepIdx === STEPS.length - 1;

  const handleNext = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (!isLast) {
      setStepIdx(prev => prev + 1);
    } else {
      onStartFirstLesson();
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.topRow}>
            <View style={styles.badgePill}>
              <Sparkles size={12} color="#765A00" />
              <Text style={styles.badgeText}>{current.badge}</Text>
            </View>
            <TouchableOpacity
              onPress={onDismiss}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityLabel="Cerrar guía inicial"
            >
              <X size={18} color="#5E5E5E" />
            </TouchableOpacity>
          </View>

          <View style={[styles.iconCircle, { backgroundColor: current.accent }]}>
            <Icon size={34} color={current.iconColor} />
          </View>

          <Text style={styles.title}>{current.title}</Text>
          <Text style={styles.description}>{current.description}</Text>

          <View style={styles.tipBox}>
            <Text style={styles.tipText}>💡 {current.tip}</Text>
          </View>

          <View style={styles.dotsRow}>
            {STEPS.map((_, idx) => (
              <View
                key={idx}
                style={[styles.dot, idx === stepIdx && styles.dotActive]}
              />
            ))}
          </View>

          {!isLast ? (
            <View style={styles.actionsRow}>
              <TouchableOpacity onPress={onDismiss} style={styles.skipBtn}>
                <Text style={styles.skipText}>Saltar guía</Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.88}
                onPress={handleNext}
                style={styles.primaryBtn}
              >
                <Text style={styles.primaryBtnText}>Siguiente</Text>
                <ArrowRight size={16} color="#1C1B1B" />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.finalActions}>
              <TouchableOpacity
                activeOpacity={0.88}
                onPress={onStartFirstLesson}
                style={styles.fullPrimaryBtn}
              >
                <Text style={styles.fullPrimaryBtnText}>Hacer mi primera mini-lección (2 min)</Text>
                <ArrowRight size={16} color="#1C1B1B" />
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={onOpenCamera}
                style={styles.secondaryBtn}
              >
                <Camera size={15} color="#1C1B1B" />
                <Text style={styles.secondaryBtnText}>Probar cámara Lens ahora</Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={onDismiss} style={styles.ghostBtn}>
                <Text style={styles.skipText}>Explorar por mi cuenta</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(28, 27, 27, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#1C1B1B',
    padding: SPACING.lg,
    alignItems: 'center',
  },
  topRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFF8E1',
    borderWidth: 1,
    borderColor: '#E8B400',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#765A00',
    letterSpacing: 0.6,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: '#1C1B1B',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    color: '#1C1B1B',
    textAlign: 'center',
    marginBottom: 8,
  },
  description: {
    fontSize: 13.5,
    lineHeight: 20,
    color: '#5E5E5E',
    textAlign: 'center',
    marginBottom: 14,
  },
  tipBox: {
    width: '100%',
    backgroundColor: '#FDF8F8',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 12,
    padding: 10,
    marginBottom: 16,
  },
  tipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1C1B1B',
    textAlign: 'center',
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 18,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E0E0E0',
  },
  dotActive: {
    width: 22,
    backgroundColor: '#E8B400',
  },
  actionsRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  skipBtn: {
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  skipText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#5E5E5E',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#E8B400',
    borderWidth: 1.5,
    borderColor: '#1C1B1B',
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: 14,
  },
  primaryBtnText: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#1C1B1B',
  },
  finalActions: {
    width: '100%',
    gap: 10,
    alignItems: 'center',
  },
  fullPrimaryBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#E8B400',
    borderWidth: 1.5,
    borderColor: '#1C1B1B',
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  fullPrimaryBtnText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#1C1B1B',
  },
  secondaryBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#1C1B1B',
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1C1B1B',
  },
  ghostBtn: {
    paddingVertical: 6,
  },
});
