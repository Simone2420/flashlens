import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
} from 'react-native';
import {
  X,
  Sparkles,
  Smartphone,
  Layers,
  CheckCircle2,
  PlusCircle,
  Zap,
  BookOpen,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { SPACING, SHADOWS } from '../../constants/theme';
import { widgetService } from '../../services/widgetService';

interface WidgetHowToModalProps {
  visible: boolean;
  onClose: () => void;
}

export const WidgetHowToModal: React.FC<WidgetHowToModalProps> = ({
  visible,
  onClose,
}) => {
  const [pinStatusMsg, setPinStatusMsg] = useState<string | null>(null);
  const [pinAccepted, setPinAccepted] = useState(false);

  const handlePin = async (
    widgetName:
      | 'HardVocabularyWidget'
      | 'StreakMasterWidget'
      | 'QuickLauncherWidget',
    friendlyName: string
  ) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const accepted = await widgetService.pinWidget(widgetName);
    setPinAccepted(accepted);
    if (accepted) {
      setPinStatusMsg(
        `Solicitud enviada a tu pantalla para "${friendlyName}". Confirma en el aviso del sistema.`
      );
    } else {
      setPinStatusMsg(
        'Tu launcher no permite anclaje automático en 1 toque. Sigue los 2 pasos manuales aquí abajo:'
      );
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.cardContainer}>
          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.titleWithIcon}>
              <View style={styles.iconCircle}>
                <Sparkles size={18} color="#765A00" />
              </View>
              <Text style={styles.modalTitle}>Widgets en tu Pantalla</Text>
            </View>
            <TouchableOpacity
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onClose();
              }}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              style={styles.closeBtn}
            >
              <X size={20} color="#5E5E5E" />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
            <Text style={styles.introText}>
              Voltea tarjetas, escucha pronunciación, cambia entre modo claro u oscuro y vigila tu meta diaria directo en tu escritorio:
            </Text>

            {Platform.OS === 'android' ? (
              <View style={styles.quickPinBox}>
                <Text style={styles.quickPinTitle}>AGREGAR EN 1 TOQUE (ANDROID)</Text>
                <View style={styles.quickPinRow}>
                  <TouchableOpacity
                    activeOpacity={0.88}
                    onPress={() => handlePin('HardVocabularyWidget', 'Micro-Repaso')}
                    style={styles.quickPinBtnPrimary}
                  >
                    <PlusCircle size={15} color="#1C1B1B" />
                    <Text style={styles.quickPinBtnText}>Fijar Micro-Repaso</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.88}
                    onPress={() => handlePin('StreakMasterWidget', 'Racha y Meta')}
                    style={styles.quickPinBtnSecondary}
                  >
                    <PlusCircle size={15} color="#765A00" />
                    <Text style={styles.quickPinBtnSecText}>Fijar Racha y Meta</Text>
                  </TouchableOpacity>
                </View>
                <TouchableOpacity
                  activeOpacity={0.88}
                  onPress={() => handlePin('QuickLauncherWidget', 'Accesos Rápidos')}
                  style={[styles.quickPinBtnSecondary, { marginTop: 8 }]}
                >
                  <PlusCircle size={15} color="#765A00" />
                  <Text style={styles.quickPinBtnSecText}>Fijar Accesos Rápidos (4×1)</Text>
                </TouchableOpacity>

                {pinStatusMsg ? (
                  <View style={styles.pinFeedbackRow}>
                    {pinAccepted ? (
                      <CheckCircle2 size={14} color="#15803D" />
                    ) : null}
                    <Text
                      style={[
                        styles.pinFeedbackText,
                        pinAccepted && { color: '#15803D' },
                      ]}
                    >
                      {pinStatusMsg}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* Paso 1 */}
            <View style={styles.stepCard}>
              <View style={styles.stepNumberBadge}>
                <Text style={styles.stepNumberText}>1</Text>
              </View>
              <View style={styles.stepContent}>
                <View style={styles.stepHeader}>
                  <Smartphone size={18} color="#E8B400" />
                  <Text style={styles.stepTitle}>Mantén presionado tu fondo</Text>
                </View>
                <Text style={styles.stepDesc}>
                  Si prefieres añadirlo manualmente, mantén presionado un espacio libre en tu pantalla de inicio.
                </Text>
              </View>
            </View>

            {/* Paso 2 */}
            <View style={styles.stepCard}>
              <View style={styles.stepNumberBadge}>
                <Text style={styles.stepNumberText}>2</Text>
              </View>
              <View style={styles.stepContent}>
                <View style={styles.stepHeader}>
                  <Layers size={18} color="#E8B400" />
                  <Text style={styles.stepTitle}>{'Busca "FlashLens"'}</Text>
                </View>
                <Text style={styles.stepDesc}>
                  Toca <Text style={styles.boldText}>{'"Widgets"'}</Text>, busca <Text style={styles.boldText}>FlashLens</Text> y arrastra el formato 2×2 o 4×2.
                </Text>
              </View>
            </View>

            {/* Widgets Disponibles */}
            <View style={styles.widgetsInfoBox}>
              <Text style={styles.widgetsInfoTitle}>WIDGETS DISPONIBLES:</Text>

              <View style={styles.widgetItemRow}>
                <View style={styles.widgetIconBadge}>
                  <Zap size={15} color="#B45309" fill="#B45309" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.widgetItemName}>FlashLens • Racha y Meta (2×2)</Text>
                  <Text style={styles.widgetItemSub}>
                    Racha diaria, barra visual de meta XP, hora exacta de nueva vida, selector de tema y tarjetas pendientes.
                  </Text>
                </View>
              </View>

              <View style={styles.widgetItemRow}>
                <View style={styles.widgetIconBadge}>
                  <BookOpen size={15} color="#B45309" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.widgetItemName}>FlashLens • Micro-Repaso (4×2)</Text>
                  <Text style={styles.widgetItemSub}>
                    Voltea la respuesta, escucha pronunciación nativa, alterna cara EN/ES/Foto, modo minimalista y califica SM-2 sin abrir la app.
                  </Text>
                </View>
              </View>

              <View style={styles.widgetItemRow}>
                <View style={styles.widgetIconBadge}>
                  <Sparkles size={15} color="#B45309" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.widgetItemName}>FlashLens • Accesos Rápidos (4×1)</Text>
                  <Text style={styles.widgetItemSub}>
                    Barra compacta en 1 toque hacia Sprint Visual 3 min, Cámara Lens y tu Lote Diario SM-2.
                  </Text>
                </View>
              </View>
            </View>
          </ScrollView>

          <TouchableOpacity
            activeOpacity={0.88}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              onClose();
            }}
            style={styles.doneBtn}
          >
            <CheckCircle2 size={18} color="#1C1B1B" />
            <Text style={styles.doneBtnText}>ENTENDIDO</Text>
          </TouchableOpacity>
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
    padding: SPACING.lg,
  },
  cardContainer: {
    width: '100%',
    maxHeight: '85%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    ...SHADOWS.card,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#F1EDEC',
  },
  titleWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#FFF8E1',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E8B400',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#1C1B1B',
  },
  closeBtn: {
    padding: 6,
    borderRadius: 12,
    backgroundColor: '#F1EDEC',
  },
  scrollBody: {
    paddingVertical: SPACING.md,
  },
  introText: {
    fontSize: 13,
    color: '#5E5E5E',
    lineHeight: 18,
    marginBottom: SPACING.md,
  },
  quickPinBox: {
    backgroundColor: '#FFFBEB',
    borderRadius: 16,
    padding: 12,
    marginBottom: SPACING.md,
    borderWidth: 1.5,
    borderColor: '#E8B400',
  },
  quickPinTitle: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#765A00',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  quickPinRow: {
    flexDirection: 'row',
    gap: 8,
  },
  quickPinBtnPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#E8B400',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  quickPinBtnText: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#1C1B1B',
  },
  quickPinBtnSecondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E8B400',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  quickPinBtnSecText: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#765A00',
  },
  pinFeedbackRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 8,
  },
  pinFeedbackText: {
    flex: 1,
    fontSize: 11.5,
    color: '#475569',
    fontWeight: '700',
    lineHeight: 16,
  },
  stepCard: {
    flexDirection: 'row',
    backgroundColor: '#FDF8F8',
    borderRadius: 16,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'flex-start',
    gap: 12,
  },
  stepNumberBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#E8B400',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  stepNumberText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#1C1B1B',
  },
  stepContent: {
    flex: 1,
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  stepTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#1C1B1B',
  },
  stepDesc: {
    fontSize: 12,
    color: '#5E5E5E',
    lineHeight: 16,
  },
  boldText: {
    fontWeight: '800',
    color: '#1C1B1B',
  },
  widgetsInfoBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 12,
    marginTop: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  widgetsInfoTitle: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#765A00',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  widgetItemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 10,
  },
  widgetIconBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  widgetItemName: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#1C1B1B',
  },
  widgetItemSub: {
    fontSize: 11,
    color: '#747878',
    marginTop: 2,
    lineHeight: 15,
  },
  doneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E8B400',
    borderRadius: 16,
    paddingVertical: 14,
    gap: 8,
    marginTop: SPACING.sm,
    ...SHADOWS.card,
  },
  doneBtnText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#1C1B1B',
    letterSpacing: 0.5,
  },
});
