import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform,
} from 'react-native';
import { Briefcase, Check, Sparkles, X } from 'lucide-react-native';
import { CareerTrack, LearningPace } from '../../types';
import { SHADOWS } from '../../constants/theme';

interface CareerProfilingModalProps {
  visible: boolean;
  initialStage?: string | null;
  initialCareerTrack?: CareerTrack | null;
  initialGoal?: string | null;
  initialPace?: LearningPace;
  onClose: () => void;
  onSave: (payload: {
    stage: string;
    career_track: CareerTrack;
    goal: string;
    learning_pace: LearningPace;
    previous_track_cards_action?: 'KEEP' | 'PAUSE';
  }) => Promise<void>;
}

export const CAREER_STAGES = [
  'Colegio / Secundaria',
  'Universitario',
  'Profesional / Trabajo',
  'Autodidacta',
];

export const CAREER_TRACKS: { id: CareerTrack; label: string; desc: string; emoji: string }[] = [
  { id: 'HEALTH', label: 'Salud / Enfermería', desc: 'Triage, síntomas, pacientes', emoji: '🩺' },
  { id: 'TECH', label: 'Tecnología / Software', desc: 'Código, deploys, tickets', emoji: '💻' },
  { id: 'BUSINESS', label: 'Negocios / Finanzas', desc: 'Reuniones, reportes, KPIs', emoji: '📊' },
  { id: 'ENV', label: 'Ing. Ambiental', desc: 'Muestreo, sensores, agua/suelo', emoji: '🌿' },
  { id: 'GENERAL', label: 'General / Cotidiano', desc: 'Viajes, cultura y día a día', emoji: '🌍' },
];

export const CAREER_GOALS = [
  'Trabajo / Prácticas',
  'Viajar / Vivir fuera',
  'Estudios / Exámenes',
  'Crecimiento personal',
];

const PACES: { id: LearningPace; label: string; limit: string }[] = [
  { id: 'SLOW', label: 'Relajado', limit: '10/sesión' },
  { id: 'MEDIUM', label: 'Constante', limit: '15/sesión' },
  { id: 'FAST', label: 'Intensivo', limit: '20/sesión' },
];

export const CareerProfilingModal: React.FC<CareerProfilingModalProps> = ({
  visible,
  initialStage,
  initialCareerTrack,
  initialGoal,
  initialPace = 'MEDIUM',
  onClose,
  onSave,
}) => {
  const [stage, setStage] = useState(initialStage || 'Universitario');
  const [careerTrack, setCareerTrack] = useState<CareerTrack>(initialCareerTrack || 'GENERAL');
  const [goal, setGoal] = useState(initialGoal || 'Trabajo / Prácticas');
  const [pace, setPace] = useState<LearningPace>(initialPace);
  const [previousTrackAction, setPreviousTrackAction] = useState<'KEEP' | 'PAUSE'>('KEEP');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isSwitchingFromCareer = Boolean(
    initialCareerTrack && initialCareerTrack !== 'GENERAL' && careerTrack !== initialCareerTrack
  );
  const previousTrackLabel =
    CAREER_TRACKS.find((t) => t.id === initialCareerTrack)?.label || initialCareerTrack || '';

  useEffect(() => {
    if (visible) {
      setStage(initialStage || 'Universitario');
      setCareerTrack(initialCareerTrack || 'GENERAL');
      setGoal(initialGoal || 'Trabajo / Prácticas');
      setPace(initialPace || 'MEDIUM');
      setPreviousTrackAction('KEEP');
      setErrorMsg(null);
    }
  }, [visible, initialStage, initialCareerTrack, initialGoal, initialPace]);

  const handleSubmit = async () => {
    setSaving(true);
    setErrorMsg(null);
    try {
      await onSave({
        stage,
        career_track: careerTrack,
        goal,
        learning_pace: pace,
        previous_track_cards_action: isSwitchingFromCareer ? previousTrackAction : 'KEEP',
      });
      onClose();
    } catch (err: any) {
      const detail =
        typeof err?.message === 'string' && err.message.trim().length > 0
          ? err.message
          : 'No se pudo guardar tu perfil. Verifica tu conexión e inténtalo de nuevo.';
      setErrorMsg(detail);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.headerIconBox}>
                <Briefcase size={18} color="#765A00" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.headerEyebrow}>PERSONALIZACIÓN V1.2</Text>
                <Text style={styles.headerTitle}>Perfil de Carrera y Ritmo</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.75}>
              <X size={18} color="#5E5E5E" />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={{ paddingBottom: 16 }}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.sectionLabel}>1. Etapa actual</Text>
            <View style={styles.grid}>
              {CAREER_STAGES.map((s) => {
                const active = stage === s;
                return (
                  <TouchableOpacity
                    key={s}
                    activeOpacity={0.8}
                    onPress={() => setStage(s)}
                    style={[styles.pill, active && styles.pillActive]}
                  >
                    <Text style={[styles.pillText, active && styles.pillTextActive]}>{s}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.sectionLabel}>2. Área / Carrera (12 tarjetas, preámbulo y postámbulo A2 → B1)</Text>
            {CAREER_TRACKS.map((t) => {
              const active = careerTrack === t.id;
              return (
                <TouchableOpacity
                  key={t.id}
                  activeOpacity={0.82}
                  onPress={() => setCareerTrack(t.id)}
                  style={[styles.trackRow, active && styles.trackRowActive]}
                >
                  <View style={[styles.trackEmojiBox, active && styles.trackEmojiBoxActive]}>
                    <Text style={styles.trackEmoji}>{t.emoji}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.trackTitle, active && styles.trackTitleActive]}>
                      {t.label}
                    </Text>
                    <Text style={styles.trackDesc}>{t.desc}</Text>
                  </View>
                  {active && (
                    <View style={styles.trackCheck}>
                      <Check size={14} color="#FFFFFF" strokeWidth={3} />
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}

            {isSwitchingFromCareer && (
              <View
                style={{
                  marginTop: 8,
                  padding: 12,
                  borderRadius: 14,
                  borderWidth: 1.5,
                  borderColor: '#1C1B1B',
                  backgroundColor: '#FFF8E1',
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: '800', color: '#1C1B1B', marginBottom: 8 }}>
                  ¿Qué hacemos con las tarjetas semilla de {previousTrackLabel}?
                </Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => setPreviousTrackAction('KEEP')}
                    style={{
                      flex: 1,
                      padding: 10,
                      borderRadius: 10,
                      borderWidth: 1.5,
                      borderColor: '#1C1B1B',
                      backgroundColor: previousTrackAction === 'KEEP' ? '#FFD400' : '#FFFFFF',
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#1C1B1B' }}>
                      Conservar activas
                    </Text>
                    <Text style={{ fontSize: 10, color: '#4B5563', marginTop: 2 }}>
                      Siguen en SM-2 junto con la nueva área.
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => setPreviousTrackAction('PAUSE')}
                    style={{
                      flex: 1,
                      padding: 10,
                      borderRadius: 10,
                      borderWidth: 1.5,
                      borderColor: '#1C1B1B',
                      backgroundColor: previousTrackAction === 'PAUSE' ? '#FFD400' : '#FFFFFF',
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#1C1B1B' }}>
                      Pausar en SM-2
                    </Text>
                    <Text style={{ fontSize: 10, color: '#4B5563', marginTop: 2 }}>
                      No se borran y vuelven si regresas.
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            <Text style={styles.sectionLabel}>3. Objetivo principal</Text>
            <View style={styles.grid}>
              {CAREER_GOALS.map((g) => {
                const active = goal === g;
                return (
                  <TouchableOpacity
                    key={g}
                    activeOpacity={0.8}
                    onPress={() => setGoal(g)}
                    style={[styles.pill, active && styles.pillActive]}
                  >
                    <Text style={[styles.pillText, active && styles.pillTextActive]}>{g}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.sectionLabel}>4. Ritmo diario (Paginación SM-2)</Text>
            <View style={styles.paceRow}>
              {PACES.map((p) => {
                const active = pace === p.id;
                return (
                  <TouchableOpacity
                    key={p.id}
                    activeOpacity={0.8}
                    onPress={() => setPace(p.id)}
                    style={[styles.paceBox, active && styles.pillActive]}
                  >
                    <Text style={[styles.paceTitle, active && styles.pillTextActive]}>{p.label}</Text>
                    <Text style={[styles.paceLimit, active && styles.paceLimitActive]}>
                      {p.limit}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          {errorMsg ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>{errorMsg}</Text>
            </View>
          ) : null}

          <View style={styles.footer}>
            <TouchableOpacity onPress={onClose} style={styles.cancelBtn} activeOpacity={0.8}>
              <Text style={styles.cancelText}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleSubmit}
              disabled={saving}
              activeOpacity={0.85}
              style={[styles.saveBtn, saving && { opacity: 0.7 }]}
            >
              <Sparkles size={15} color="#1C1B1B" />
              <Text style={styles.saveText}>{saving ? 'Guardando...' : 'Guardar Perfil'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(28, 27, 27, 0.55)',
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 24,
    maxHeight: '88%',
    overflow: 'hidden',
    ...SHADOWS.card,
  },
  header: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1EDEC',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  headerIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFF8E1',
    borderWidth: 1,
    borderColor: '#FFE082',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: '#765A00',
  },
  headerTitle: {
    fontWeight: '800',
    fontSize: 17,
    color: '#1C1B1B',
    marginTop: 1,
  },
  closeBtn: {
    width: 34,
    height: 34,
    backgroundColor: '#F1EDEC',
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingHorizontal: 18,
    paddingTop: 8,
  },
  sectionLabel: {
    fontWeight: '800',
    fontSize: 11,
    letterSpacing: 0.6,
    color: '#5E5E5E',
    textTransform: 'uppercase',
    marginTop: 14,
    marginBottom: 8,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
  },
  pillActive: {
    backgroundColor: '#FFF8E1',
    borderColor: '#E8B400',
    borderWidth: 1.5,
  },
  pillText: {
    fontWeight: '700',
    fontSize: 12,
    color: '#1C1B1B',
  },
  pillTextActive: {
    color: '#765A00',
    fontWeight: '800',
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    marginBottom: 8,
  },
  trackRowActive: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
    borderWidth: 1.5,
  },
  trackEmojiBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: '#F7F3F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackEmojiBoxActive: {
    backgroundColor: '#DCFCE7',
  },
  trackEmoji: {
    fontSize: 19,
  },
  trackTitle: {
    fontWeight: '800',
    fontSize: 13,
    color: '#1C1B1B',
  },
  trackTitleActive: {
    color: '#166534',
  },
  trackDesc: {
    fontSize: 11,
    color: '#5E5E5E',
    marginTop: 1,
  },
  trackCheck: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  paceRow: {
    flexDirection: 'row',
    gap: 8,
  },
  paceBox: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
  },
  paceTitle: {
    fontWeight: '800',
    fontSize: 13,
    color: '#1C1B1B',
  },
  paceLimit: {
    fontSize: 11,
    color: '#5E5E5E',
    marginTop: 2,
    fontWeight: '600',
  },
  paceLimitActive: {
    color: '#765A00',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: '#F1EDEC',
    backgroundColor: '#FDF8F8',
    paddingBottom: Platform.OS === 'ios' ? 18 : 14,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#F1EDEC',
    justifyContent: 'center',
  },
  cancelText: {
    fontWeight: '700',
    fontSize: 13,
    color: '#5E5E5E',
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#E8B400',
    ...SHADOWS.glow,
  },
  saveText: {
    fontWeight: '800',
    fontSize: 13,
    color: '#1C1B1B',
  },
  errorBanner: {
    marginHorizontal: 18,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorBannerText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B91C1C',
  },
});
