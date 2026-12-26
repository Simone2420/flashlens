import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Gauge } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useUserStore } from '../../store/useUserStore';
import type { AudioPlaybackRate } from '../../types';

const SPEED_OPTIONS: AudioPlaybackRate[] = [0.75, 1, 1.25];

interface AudioSpeedPillProps {
  compact?: boolean;
}

export const AudioSpeedPill: React.FC<AudioSpeedPillProps> = ({ compact = false }) => {
  const audioPlaybackRate = useUserStore((s) => s.audioPlaybackRate);
  const setAudioPlaybackRate = useUserStore((s) => s.setAudioPlaybackRate);

  return (
    <View style={styles.container} accessibilityLabel="Velocidad de audio">
      {!compact && <Gauge size={12} color="#5E5E5E" style={{ marginHorizontal: 4 }} />}
      {SPEED_OPTIONS.map((rate) => {
        const active = audioPlaybackRate === rate;
        return (
          <TouchableOpacity
            key={rate}
            activeOpacity={0.8}
            onPress={() => {
              Haptics.selectionAsync();
              setAudioPlaybackRate(rate);
            }}
            style={[styles.pill, active && styles.pillActive]}
            accessibilityRole="button"
            accessibilityLabel={`Velocidad ${rate}x`}
          >
            <Text style={[styles.text, active && styles.textActive]}>{rate}x</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#1C1B1B',
    borderRadius: 8,
    padding: 2,
    gap: 2,
  },
  pill: {
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 5,
  },
  pillActive: {
    backgroundColor: '#FFD400',
  },
  text: {
    fontSize: 10,
    fontWeight: '800',
    color: '#5E5E5E',
  },
  textActive: {
    color: '#1C1B1B',
  },
});
