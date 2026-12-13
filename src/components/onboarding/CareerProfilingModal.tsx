import React, { useState } from 'react';
import { Modal, View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { CareerTrack, LearningPace } from '../../types';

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
  }) => Promise<void>;
}

const STAGES = ['Colegio / Secundaria', 'Universitario', 'Profesional / Trabajo', 'Autodidacta'];

const TRACKS: { id: CareerTrack; label: string; desc: string; emoji: string }[] = [
  { id: 'HEALTH', label: 'Salud / Enfermería', desc: 'Triage, síntomas, pacientes', emoji: '🩺' },
  { id: 'TECH', label: 'Tecnología / Software', desc: 'Código, deploys, tickets', emoji: '💻' },
  { id: 'BUSINESS', label: 'Negocios / Finanzas', desc: 'Reuniones, reportes, KPIs', emoji: '📊' },
  { id: 'ENV', label: 'Ing. Ambiental', desc: 'Muestreo, sensores, agua/suelo', emoji: '🌿' },
  { id: 'GENERAL', label: 'General / Cotidiano', desc: 'Viajes, cultura y día a día', emoji: '🌍' },
];

const GOALS = ['Trabajo / Prácticas', 'Viajar / Vivir fuera', 'Estudios / Exámenes', 'Crecimiento personal'];

const PACES: { id: LearningPace; label: string; limit: string }[] = [
  { id: 'SLOW', label: 'Relajado', limit: '10/sesión' },
  { id: 'MEDIUM', label: 'Constante', limit: '15/sesión' },
  { id: 'FAST', label: 'Intensivo', limit: '25/sesión' },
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
  const [saving, setSaving] = useState(false);

  const handleSubmit = async () => {
    setSaving(true);
    try {
      await onSave({
        stage,
        career_track: careerTrack,
        goal,
        learning_pace: pace,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Perfilamiento de Carrera (v1.2)</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 16 }}>
            <Text style={styles.sectionLabel}>1. Etapa actual</Text>
            <View style={styles.grid}>
              {STAGES.map((s) => (
                <TouchableOpacity
                  key={s}
                  onPress={() => setStage(s)}
                  style={[styles.pill, stage === s && styles.pillActive]}
                >
                  <Text style={styles.pillText}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.sectionLabel}>2. Área / Carrera</Text>
            {TRACKS.map((t) => (
              <TouchableOpacity
                key={t.id}
                onPress={() => setCareerTrack(t.id)}
                style={[styles.trackRow, careerTrack === t.id && styles.trackRowActive]}
              >
                <Text style={styles.trackEmoji}>{t.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.trackTitle}>{t.label}</Text>
                  <Text style={styles.trackDesc}>{t.desc}</Text>
                </View>
              </TouchableOpacity>
            ))}

            <Text style={styles.sectionLabel}>3. Objetivo</Text>
            <View style={styles.grid}>
              {GOALS.map((g) => (
                <TouchableOpacity
                  key={g}
                  onPress={() => setGoal(g)}
                  style={[styles.pill, goal === g && styles.pillActive]}
                >
                  <Text style={styles.pillText}>{g}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.sectionLabel}>4. Ritmo (Paginación SM-2)</Text>
            <View style={styles.paceRow}>
              {PACES.map((p) => (
                <TouchableOpacity
                  key={p.id}
                  onPress={() => setPace(p.id)}
                  style={[styles.paceBox, pace === p.id && styles.pillActive]}
                >
                  <Text style={styles.paceTitle}>{p.label}</Text>
                  <Text style={styles.paceLimit}>{p.limit}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity onPress={onClose} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleSubmit} disabled={saving} style={styles.saveBtn}>
              <Text style={styles.saveText}>{saving ? 'Guardando...' : 'Guardar Perfil v1.2'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 16 },
  card: { backgroundColor: '#FFFDF7', borderWidth: 3, borderColor: '#000', borderRadius: 16, maxHeight: '88%', overflow: 'hidden' },
  header: { backgroundColor: '#FFD400', padding: 14, borderBottomWidth: 3, borderColor: '#000', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerTitle: { fontWeight: '900', fontSize: 15, color: '#000' },
  closeBtn: { backgroundColor: '#FFF', borderWidth: 2, borderColor: '#000', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  closeText: { fontWeight: '900', fontSize: 12 },
  body: { padding: 14 },
  sectionLabel: { fontWeight: '900', fontSize: 12, color: '#555', textTransform: 'uppercase', marginTop: 10, marginBottom: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { paddingHorizontal: 10, paddingVertical: 8, borderWidth: 2, borderColor: '#000', borderRadius: 10, backgroundColor: '#FFF' },
  pillActive: { backgroundColor: '#FFD400' },
  pillText: { fontWeight: '700', fontSize: 12, color: '#000' },
  trackRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderWidth: 2, borderColor: '#000', borderRadius: 12, backgroundColor: '#FFF', marginBottom: 8 },
  trackRowActive: { backgroundColor: '#E6F4EA' },
  trackEmoji: { fontSize: 20 },
  trackTitle: { fontWeight: '900', fontSize: 13, color: '#000' },
  trackDesc: { fontSize: 11, color: '#555' },
  paceRow: { flexDirection: 'row', gap: 8 },
  paceBox: { flex: 1, padding: 10, borderWidth: 2, borderColor: '#000', borderRadius: 10, backgroundColor: '#FFF', alignItems: 'center' },
  paceTitle: { fontWeight: '900', fontSize: 12, color: '#000' },
  paceLimit: { fontSize: 10, color: '#444', marginTop: 2 },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, padding: 12, borderTopWidth: 2, borderColor: '#000', backgroundColor: '#FFF' },
  cancelBtn: { paddingHorizontal: 14, paddingVertical: 8, borderWidth: 2, borderColor: '#000', borderRadius: 10 },
  cancelText: { fontWeight: '700', fontSize: 13 },
  saveBtn: { paddingHorizontal: 16, paddingVertical: 8, borderWidth: 2, borderColor: '#000', borderRadius: 10, backgroundColor: '#FFD400' },
  saveText: { fontWeight: '900', fontSize: 13, color: '#000' },
});
