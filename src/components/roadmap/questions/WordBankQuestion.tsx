import React, { useMemo, useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { RotateCcw, Volume2 } from 'lucide-react-native';
import * as Speech from 'expo-speech';
import * as Haptics from 'expo-haptics';

interface WordBankQuestionProps {
  prompt: string;
  contextText?: string;
  tokens: string[];
  distractors?: string[];
  value: string;
  onChangeValue: (sentence: string) => void;
  disabled?: boolean;
}

export const WordBankQuestion: React.FC<WordBankQuestionProps> = ({
  prompt,
  contextText,
  tokens,
  distractors = [],
  value,
  onChangeValue,
  disabled = false,
}) => {
  const pool = useMemo(() => {
    return [...tokens, ...distractors]
      .map((text, idx) => ({ id: `${idx}-${text}`, text }))
      .sort((a, b) => a.text.toLowerCase().localeCompare(b.text.toLowerCase()));
  }, [tokens, distractors]);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    if (!value) {
      setSelectedIds([]);
    }
  }, [value, prompt]);

  const updateSelection = (nextIds: string[]) => {
    setSelectedIds(nextIds);
    const built = nextIds
      .map(id => pool.find(p => p.id === id)?.text || '')
      .filter(Boolean)
      .join(' ');
    onChangeValue(built);
  };

  const handleToggle = (itemId: string) => {
    if (disabled) return;
    Haptics.selectionAsync();
    if (selectedIds.includes(itemId)) {
      updateSelection(selectedIds.filter(id => id !== itemId));
    } else {
      const tok = pool.find(p => p.id === itemId)?.text;
      if (tok) Speech.speak(tok, { language: 'en-US', rate: 0.9 });
      updateSelection([...selectedIds, itemId]);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.badge}>
        <Text style={styles.badgeText}>🧩 BANCO DE PALABRAS</Text>
      </View>

      <Text style={styles.prompt}>{prompt}</Text>

      {contextText ? (
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => Speech.speak(contextText, { language: 'es-ES' })}
          style={styles.contextBox}
        >
          <Text style={styles.contextText}>{contextText}</Text>
          <Volume2 size={16} color="#765A00" />
        </TouchableOpacity>
      ) : null}

      <View style={styles.answerZone}>
        {selectedIds.length === 0 ? (
          <Text style={styles.placeholder}>Toca las fichas en el orden correcto...</Text>
        ) : (
          selectedIds.map(id => {
            const item = pool.find(p => p.id === id);
            if (!item) return null;
            return (
              <TouchableOpacity
                key={id}
                activeOpacity={0.8}
                disabled={disabled}
                onPress={() => handleToggle(id)}
                style={styles.selectedToken}
              >
                <Text style={styles.selectedTokenText}>{item.text}</Text>
              </TouchableOpacity>
            );
          })
        )}
      </View>

      <View style={styles.poolZone}>
        {pool.map(item => {
          const isUsed = selectedIds.includes(item.id);
          return (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.8}
              disabled={disabled || isUsed}
              onPress={() => handleToggle(item.id)}
              style={[styles.poolToken, isUsed && styles.poolTokenUsed]}
            >
              <Text style={[styles.poolTokenText, isUsed && styles.poolTokenTextUsed]}>
                {item.text}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {selectedIds.length > 0 && !disabled ? (
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => updateSelection([])}
          style={styles.resetBtn}
        >
          <RotateCcw size={13} color="#5E5E5E" />
          <Text style={styles.resetText}>Limpiar fichas</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { width: '100%', gap: 12 },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFF8E1',
    borderWidth: 1,
    borderColor: '#E8B400',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: { fontSize: 10, fontWeight: '900', color: '#765A00' },
  prompt: { fontSize: 18, fontWeight: '900', color: '#1C1B1B', lineHeight: 24 },
  contextBox: {
    backgroundColor: '#FFF8E1',
    borderLeftWidth: 3,
    borderLeftColor: '#E8B400',
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  contextText: { flex: 1, fontSize: 13, fontWeight: '700', color: '#1C1B1B' },
  answerZone: {
    minHeight: 68,
    backgroundColor: '#FDF8F8',
    borderWidth: 2,
    borderColor: '#1C1B1B',
    borderRadius: 10,
    padding: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
  },
  placeholder: { fontSize: 13, fontWeight: '600', color: '#8A8A8A' },
  selectedToken: {
    backgroundColor: '#E8B400',
    borderWidth: 2,
    borderColor: '#1C1B1B',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  selectedTokenText: { fontSize: 14, fontWeight: '900', color: '#1C1B1B' },
  poolZone: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 4 },
  poolToken: {
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#1C1B1B',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  poolTokenUsed: { backgroundColor: '#EFEFEF', borderColor: '#D4D4D4' },
  poolTokenText: { fontSize: 14, fontWeight: '800', color: '#1C1B1B' },
  poolTokenTextUsed: { color: 'transparent' },
  resetBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start' },
  resetText: { fontSize: 12, fontWeight: '700', color: '#5E5E5E' },
});
