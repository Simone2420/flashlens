import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  Image,
  Animated,
  Easing,
  ActivityIndicator,
} from 'react-native';
import {
  Mic,
  Sparkles,
  X,
  Check,
  Volume2,
  Layers,
  ArrowRight,
  Zap,
  Radio,
  Image as ImageIcon,
  Upload,
} from 'lucide-react-native';
import * as Speech from 'expo-speech';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { COLORS, SPACING, BORDER_RADIUS, SHADOWS } from '../../constants/theme';
import { ConceptCategory, PartOfSpeech, Flashcard } from '../../types';
import { useFlashcardStore } from '../../store/useFlashcardStore';
import { VOICE_CONCEPT_DICTIONARY } from '../../data/mockData';
import { speechToTextService } from '../../services/speechToTextService';
import { nlpLinguisticService } from '../../services/nlpLinguisticService';
import { imageGenerationService } from '../../services/imageGenerationService';
import { useRoadmapStore } from '../../store/useRoadmapStore';
import { cloudAbstractLinguisticService } from '../../services/cloudAbstractLinguisticService';
import { isConjugatableVerbCard, resolveVerbForms } from '../../services/verbConjugationEngine';

interface AbstractCardModalProps {
  visible: boolean;
  onClose: () => void;
  onCardCreated?: (card: Flashcard) => void;
}

const CATEGORY_IMAGE_MAP: Record<ConceptCategory, string> = {
  ACTION_VERB: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=600', // Acción física / movimiento
  IDIOM_EXPRESSION: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=600', // Expresión / teatro
  CONNECTOR_TRANSITION: 'https://images.unsplash.com/photo-1545558014-8692077e9b5c?w=600', // Puente / conexión
  PHRASAL_VERB: 'https://images.unsplash.com/photo-1499209974431-9dddcece7f88?w=600', // Acción / camino
  GRAMMAR_RULE: 'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=600', // Libros / estructura
  FALSE_FRIEND: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=600', // Contraste / atención
  COLLOCATION_PHRASE: 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=600', // Diálogo / reunión
  EMOTION_STATE: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=600', // Sentimiento
  ACTION_COGNITIVE: 'https://images.unsplash.com/photo-1507413245164-6160d8298b31?w=600', // Mente / pensamiento
  ADVERB_MODIFIER: 'https://images.unsplash.com/photo-1501139083538-0139583c060f?w=600', // Reloj / tiempo
  QUALITY_PERSONALITY: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=600', // Personalidad
  CONVERSATIONAL_FILLER: 'https://images.unsplash.com/photo-1577563908411-5077b6dc7624?w=600', // Conversación
  ABSTRACT_NOUN: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=600', // Concepto / cosmos
  OBJECT: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=600',
};

const SUBCATEGORIES_CONFIG: { category: ConceptCategory; label: string; icon: string; part: PartOfSpeech }[] = [
  { category: 'ACTION_VERB', label: 'Verbos de Acción', icon: '🏃‍♂️', part: 'VERB' },
  { category: 'IDIOM_EXPRESSION', label: 'Modismo / Idiom', icon: '🎭', part: 'IDIOM' },
  { category: 'CONNECTOR_TRANSITION', label: 'Conector / Transición', icon: '🔗', part: 'CONJUNCTION' },
  { category: 'PHRASAL_VERB', label: 'Phrasal Verb', icon: '⚡', part: 'VERB' },
  { category: 'GRAMMAR_RULE', label: 'Regla Gramatical', icon: '📐', part: 'PHRASE' },
  { category: 'FALSE_FRIEND', label: 'Falso Amigo', icon: '⚠️', part: 'ADVERB' },
  { category: 'COLLOCATION_PHRASE', label: 'Colocación Habitual', icon: '💬', part: 'PHRASE' },
  { category: 'EMOTION_STATE', label: 'Estado Emocional', icon: '❤️', part: 'ADJECTIVE' },
  { category: 'ACTION_COGNITIVE', label: 'Acción Cognitiva', icon: '🧠', part: 'VERB' },
  { category: 'ADVERB_MODIFIER', label: 'Adverbio / Modificador', icon: '⏱️', part: 'ADVERB' },
  { category: 'QUALITY_PERSONALITY', label: 'Rasgo de Personalidad', icon: '🌟', part: 'ADJECTIVE' },
  { category: 'CONVERSATIONAL_FILLER', label: 'Muletilla Conversacional', icon: '🗣️', part: 'INTERJECTION' },
  { category: 'ABSTRACT_NOUN', label: 'Sustantivo Abstracto', icon: '💡', part: 'NOUN' },
];

export const AbstractCardModal: React.FC<AbstractCardModalProps> = ({
  visible,
  onClose,
  onCardCreated,
}) => {
  const { addCard } = useFlashcardStore();
  const [activeTab, setActiveTab] = useState<'VOICE_SPANISH' | 'MIXED_FORM'>('VOICE_SPANISH');

  // Modo Voz / Español Inteligente
  const [spanishVoiceInput, setSpanishVoiceInput] = useState('');
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [isProcessingVoice, setIsProcessingVoice] = useState(false);
  const [generatedPreviewCard, setGeneratedPreviewCard] = useState<Flashcard | null>(null);

  // Modo Formulario Asistido
  const [targetWord, setTargetWord] = useState('');
  const [nativeTranslation, setNativeTranslation] = useState('');
  const [phoneticInput, setPhoneticInput] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ConceptCategory>('IDIOM_EXPRESSION');
  const [mnemonicHint, setMnemonicHint] = useState('');
  const [contextSentence, setContextSentence] = useState('');
  const [contextTranslation, setContextTranslation] = useState('');
  const [grammarFormula, setGrammarFormula] = useState('');
  const [isAutoFilling, setIsAutoFilling] = useState(false);
  const [formImageUri, setFormImageUri] = useState<string | null>(null);
  const [formImageSource, setFormImageSource] = useState<'AUTO' | 'USER_UPLOAD' | 'AI_GENERATED'>('AUTO');

  const isIpaUnlocked = useRoadmapStore(state => state.isNodeCompleted('a1_node_9'));

  // Animación de pulso de grabación de voz
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    if (isRecordingVoice) {
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.25,
            duration: 500,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 500,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      );
      loop.start();
    } else {
      pulseAnim.setValue(1);
    }
    return () => loop?.stop();
  }, [isRecordingVoice, pulseAnim]);

  useEffect(() => {
    if (!visible) {
      speechToTextService.stopListening();
      setIsRecordingVoice(false);
    }
  }, [visible]);

  const handleStartVoiceRecording = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    if (isRecordingVoice) {
      speechToTextService.stopListening();
      setIsRecordingVoice(false);
      if (spanishVoiceInput.trim()) {
        handleProcessSpanishInput(spanishVoiceInput.trim());
      }
      return;
    }

    setSpanishVoiceInput('');
    setIsRecordingVoice(true);

    const started = await speechToTextService.startListening({
      language: 'es-ES',
      continuous: false,
      onResult: (transcript, isFinal) => {
        setSpanishVoiceInput(transcript);
        if (isFinal) {
          setIsRecordingVoice(false);
          handleProcessSpanishInput(transcript);
        }
      },
      onError: (err) => {
        setIsRecordingVoice(false);
        console.warn('Error reconocimiento de voz:', err);
      },
      onEnd: () => {
        setIsRecordingVoice(false);
      },
    });

    if (!started) {
      setIsRecordingVoice(false);
    }
  };

  const handleProcessSpanishInput = async (textToProcess?: string) => {
    const rawInput = (textToProcess || spanishVoiceInput).trim();
    if (!rawInput) {
      Alert.alert('Entrada Vacía', 'Escribe o di en español la palabra o modismo que deseas aprender.');
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsProcessingVoice(true);

    try {
      const generated = await cloudAbstractLinguisticService.generateAbstractCard(rawInput);
      const minLen = Math.min(...generated.acceptedTranslations.map(s => s.length));

      const resultCard: Flashcard = {
        id: `fc-voice-${Date.now()}`,
        targetWord: generated.targetWord,
        nativeTranslation: generated.primaryTranslation,
        primaryTranslation: generated.primaryTranslation,
        acceptedTranslations: generated.acceptedTranslations,
        minInputLength: minLen,
        displayTranslation: generated.primaryTranslation,
        cardType: 'ABSTRACT',
        partOfSpeech: generated.partOfSpeech,
        conceptCategory: generated.conceptCategory,
        facilitatedPhonetics: generated.facilitatedPhonetics,
        phoneticScript: generated.phoneticScript,
        contextSentence: generated.contextSentence,
        contextTranslation: generated.contextTranslation,
        mnemonicHint: generated.mnemonicHint,
        grammarFormula: generated.grammarFormula,
        verbForms: generated.verbForms || null,
        imageUrl: generated.imageUrl || CATEGORY_IMAGE_MAP[generated.conceptCategory],
        imageSource: 'AI_GENERATED',
        createdVia: 'VOICE_SPANISH',
        createdAt: new Date().toISOString(),
        repetitionNumber: 0,
        easeFactor: 2.5,
        intervalDays: 0,
        nextReviewAt: new Date().toISOString(),
      };

      setGeneratedPreviewCard(resultCard);
      setIsProcessingVoice(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Speech.speak(resultCard.targetWord, { language: 'en-US', rate: 0.9 });
    } catch (err) {
      console.warn('Error procesando entrada en español:', err);
      setIsProcessingVoice(false);
      Alert.alert('Error', 'No se pudo generar la tarjeta abstracta. Por favor intenta de nuevo.');
    }
  };

  const handleAutoFillWithAI = async () => {
    const inputWord = targetWord.trim() || nativeTranslation.trim();
    if (!inputWord) {
      Alert.alert('Escribe una palabra o frase', 'Ingresa primero el concepto o modismo en inglés o en español.');
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsAutoFilling(true);

    try {
      const generated = await cloudAbstractLinguisticService.generateAbstractCard(
        inputWord,
        'A1',
        selectedCategory
      );

      setTargetWord(generated.targetWord);
      setNativeTranslation(generated.primaryTranslation);
      setPhoneticInput(isIpaUnlocked ? generated.phoneticScript : generated.facilitatedPhonetics);
      setSelectedCategory(generated.conceptCategory);
      setContextSentence(generated.contextSentence);
      setContextTranslation(generated.contextTranslation);
      setMnemonicHint(generated.mnemonicHint);
      if (generated.grammarFormula) {
        setGrammarFormula(generated.grammarFormula);
      }

      // 🎨 Asignación inmediata de la ilustración autenticada con IA (FLUX) sin sobrescribir fotos propias
      if (formImageSource !== 'USER_UPLOAD') {
        const finalAiImage =
          generated.imageUrl ||
          imageGenerationService.getInstantFluxUrl(
            generated.targetWord,
            generated.conceptCategory,
            generated.visualScene,
            generated.contextSentence,
            generated.mnemonicHint
          );
        setFormImageUri(finalAiImage);
        setFormImageSource('AI_GENERATED');
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Speech.speak(generated.targetWord, { language: 'en-US', rate: 0.9 });
    } catch (err) {
      console.warn('Error completando con IA:', err);
      Alert.alert('Atención', 'No se pudo completar automáticamente. Puedes llenar los campos manualmente.');
    } finally {
      setIsAutoFilling(false);
    }
  };

  const handlePickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setFormImageUri(result.assets[0].uri);
        setFormImageSource('USER_UPLOAD');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (err) {
      console.warn('Error al seleccionar imagen:', err);
      Alert.alert('Error', 'No se pudo abrir la galería de imágenes del dispositivo.');
    }
  };

  const handleSaveMixedForm = () => {
    if (!targetWord.trim() || !nativeTranslation.trim()) {
      Alert.alert('Campos Incompletos', 'Por favor ingresa la palabra en inglés y su traducción.');
      return;
    }

    const config = SUBCATEGORIES_CONFIG.find(c => c.category === selectedCategory);
    const finalImg =
      formImageUri ||
      imageGenerationService.getInstantFluxUrl(
        targetWord.trim(),
        selectedCategory,
        undefined,
        contextSentence,
        mnemonicHint
      );

    const finalImageSource = formImageSource === 'USER_UPLOAD' ? 'CAMERA' : 'AI_GENERATED';

    const rawTranslation = nativeTranslation.trim();
    const acceptedList = rawTranslation
      .split(/[/,;()]+/)
      .map(s => s.trim().toLowerCase())
      .filter(Boolean);
    if (!acceptedList.includes(rawTranslation.toLowerCase())) {
      acceptedList.unshift(rawTranslation.toLowerCase());
    }
    const minLen = acceptedList.length > 0 ? Math.min(...acceptedList.map(s => s.length)) : 4;

    const savedFacilitated = !isIpaUnlocked
      ? (phoneticInput.trim() || nlpLinguisticService.toFacilitatedPhonetics(targetWord.trim()))
      : (nlpLinguisticService.toFacilitatedPhonetics(targetWord.trim()));

    const savedIpa = isIpaUnlocked
      ? (phoneticInput.trim() || `/${targetWord.toLowerCase().trim()}/`)
      : `/${targetWord.toLowerCase().trim()}/`;

    const newCard = addCard({
      targetWord: targetWord.trim(),
      primaryTranslation: acceptedList[0] || rawTranslation,
      acceptedTranslations: acceptedList,
      minInputLength: minLen,
      displayTranslation: rawTranslation,
      nativeTranslation: rawTranslation,
      facilitatedPhonetics: savedFacilitated,
      phoneticScript: savedIpa,
      cardType: 'ABSTRACT',
      partOfSpeech: config?.part || 'NOUN',
      conceptCategory: selectedCategory,
      contextSentence: contextSentence || `Example sentence with ${targetWord}.`,
      contextTranslation: contextTranslation || `Oración de ejemplo con ${targetWord}.`,
      mnemonicHint: mnemonicHint || undefined,
      grammarFormula: grammarFormula || undefined,
      imageUrl: finalImg,
      imageSource: finalImageSource,
      createdVia: formImageSource === 'USER_UPLOAD' ? 'CAMERA' : 'MANUAL',
    });

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (onCardCreated) onCardCreated(newCard);
    resetForm();
    onClose();
    Alert.alert('¡Tarjeta Creada!', `"${targetWord}" se ha guardado en tu mazo de estudio SRS con su imagen educativa.`);
  };

  const handleSaveVoicePreviewCard = () => {
    if (!generatedPreviewCard) return;

    const rawTrans = generatedPreviewCard.nativeTranslation.trim();
    const acceptedList = rawTrans
      .split(/[/,;()]+/)
      .map(s => s.trim().toLowerCase())
      .filter(Boolean);
    if (!acceptedList.includes(rawTrans.toLowerCase())) {
      acceptedList.unshift(rawTrans.toLowerCase());
    }
    const minLen = acceptedList.length > 0 ? Math.min(...acceptedList.map(s => s.length)) : 4;

    const saved = addCard({
      targetWord: generatedPreviewCard.targetWord,
      primaryTranslation: acceptedList[0] || rawTrans,
      acceptedTranslations: acceptedList,
      minInputLength: minLen,
      displayTranslation: rawTrans,
      nativeTranslation: rawTrans,
      facilitatedPhonetics: nlpLinguisticService.toFacilitatedPhonetics(generatedPreviewCard.targetWord.trim(), generatedPreviewCard.phoneticScript),
      cardType: 'ABSTRACT',
      partOfSpeech: generatedPreviewCard.partOfSpeech,
      conceptCategory: generatedPreviewCard.conceptCategory,
      phoneticScript: generatedPreviewCard.phoneticScript,
      contextSentence: generatedPreviewCard.contextSentence,
      contextTranslation: generatedPreviewCard.contextTranslation,
      mnemonicHint: generatedPreviewCard.mnemonicHint,
      grammarFormula: generatedPreviewCard.grammarFormula,
      verbForms:
        generatedPreviewCard.verbForms ||
        (isConjugatableVerbCard(generatedPreviewCard)
          ? (() => {
              const r = resolveVerbForms(generatedPreviewCard.verbForms, generatedPreviewCard.targetWord);
              return { base: r.base, past: r.past, participle: r.participle };
            })()
          : null),
      imageUrl: generatedPreviewCard.imageUrl,
      imageSource: 'AI_GENERATED',
      createdVia: 'VOICE_SPANISH',
    });

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (onCardCreated) onCardCreated(saved);
    resetForm();
    onClose();
    Alert.alert('¡Tarjeta Guardada!', `"${generatedPreviewCard.targetWord}" está lista en tu mazo SRS.`);
  };

  const resetForm = () => {
    setSpanishVoiceInput('');
    setGeneratedPreviewCard(null);
    setTargetWord('');
    setNativeTranslation('');
    setPhoneticInput('');
    setMnemonicHint('');
    setContextSentence('');
    setContextTranslation('');
    setGrammarFormula('');
    setFormImageUri(null);
    setFormImageSource('AUTO');
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Sparkles size={22} color="#765A00" />
              <Text style={styles.title}>Crear Concepto Abstracto</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={20} color="#5E5E5E" />
            </TouchableOpacity>
          </View>

          {/* Selector de Pestañas */}
          <View style={styles.tabSelector}>
            <TouchableOpacity
              onPress={() => setActiveTab('VOICE_SPANISH')}
              style={[styles.tabBtn, activeTab === 'VOICE_SPANISH' && styles.tabBtnActive]}
            >
              <Mic size={16} color={activeTab === 'VOICE_SPANISH' ? '#1C1B1B' : '#747878'} />
              <Text style={[styles.tabBtnText, activeTab === 'VOICE_SPANISH' && styles.tabBtnTextActive]}>
                Dictado en Español
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setActiveTab('MIXED_FORM')}
              style={[styles.tabBtn, activeTab === 'MIXED_FORM' && styles.tabBtnActive]}
            >
              <Layers size={16} color={activeTab === 'MIXED_FORM' ? '#1C1B1B' : '#747878'} />
              <Text style={[styles.tabBtnText, activeTab === 'MIXED_FORM' && styles.tabBtnTextActive]}>
                Formulario Asistido
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            {activeTab === 'VOICE_SPANISH' ? (
              // TAB 1: DICTADO EN ESPAÑOL / VOZ INTELIGENTE
              <View style={styles.voiceSection}>
                <Text style={styles.sectionSubtitle}>
                  {'Di o escribe una frase en español (ej. "me quedé sin dinero", "por si acaso").'}
                </Text>

                <View style={styles.voiceInputCard}>
                  <TextInput
                    style={styles.voiceTextInput}
                    placeholder="Escribe o presiona el micrófono..."
                    placeholderTextColor="#747878"
                    value={spanishVoiceInput}
                    onChangeText={setSpanishVoiceInput}
                    returnKeyType="search"
                    onSubmitEditing={() => handleProcessSpanishInput()}
                  />

                  {/* Micrófono Funcional con Animación */}
                  <TouchableOpacity
                    onPress={handleStartVoiceRecording}
                    disabled={isRecordingVoice || isProcessingVoice}
                    style={styles.micCircleWrapper}
                  >
                    <Animated.View
                      style={[
                        styles.micPulseCircle,
                        isRecordingVoice && styles.micPulseCircleActive,
                        { transform: [{ scale: pulseAnim }] },
                      ]}
                    >
                      <Mic size={26} color={isRecordingVoice ? '#FFFFFF' : '#1C1B1B'} />
                    </Animated.View>
                  </TouchableOpacity>

                  {isRecordingVoice && (
                    <Text style={styles.recordingLabel}>🎙️ Escuchando... Di tu frase en español</Text>
                  )}

                  {isProcessingVoice && (
                    <Text style={[styles.recordingLabel, { color: '#765A00', marginTop: 10 }]}>
                      ✨ Analizando expresión lingüística con IA...
                    </Text>
                  )}

                  {!isRecordingVoice && spanishVoiceInput.trim().length > 0 && !generatedPreviewCard && (
                    <TouchableOpacity
                      activeOpacity={0.85}
                      disabled={isProcessingVoice}
                      onPress={() => handleProcessSpanishInput()}
                      style={[
                        styles.processTextBtn,
                        isProcessingVoice && { opacity: 0.6 },
                      ]}
                    >
                      <Sparkles size={16} color="#1C1B1B" />
                      <Text style={styles.processTextBtnText}>
                        {isProcessingVoice ? 'Generando con IA...' : 'Generar Flashcard con IA'}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>

                {/* Vista Previa de Tarjeta Generada con Imagen Unsplash */}
                {generatedPreviewCard && (
                  <View style={styles.previewCardContainer}>
                    <View style={styles.previewCardHeader}>
                      <View style={styles.previewBadge}>
                        <Text style={styles.previewBadgeText}>{generatedPreviewCard.conceptCategory}</Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => Speech.speak(generatedPreviewCard.targetWord, { language: 'en-US' })}
                        style={styles.speakBtn}
                      >
                        <Volume2 size={18} color="#765A00" />
                      </TouchableOpacity>
                    </View>

                    {/* Ilustración IA o Educativa Asignada */}
                    {generatedPreviewCard.imageUrl && (
                      <View style={styles.unsplashImageWrapper}>
                        <Image
                          source={{ uri: generatedPreviewCard.imageUrl }}
                          style={styles.unsplashImage}
                          onError={() => {
                            const fallback =
                              CATEGORY_IMAGE_MAP[generatedPreviewCard.conceptCategory] ||
                              CATEGORY_IMAGE_MAP.IDIOM_EXPRESSION;
                            if (generatedPreviewCard.imageUrl !== fallback) {
                              setGeneratedPreviewCard(prev =>
                                prev ? { ...prev, imageUrl: fallback } : prev
                              );
                            }
                          }}
                        />
                        <View style={styles.unsplashBadge}>
                          <ImageIcon size={10} color="#FFFFFF" />
                          <Text style={styles.unsplashBadgeText}>✨ FLUX IA Educational</Text>
                        </View>
                      </View>
                    )}

                    <Text style={styles.previewWord}>{generatedPreviewCard.targetWord}</Text>
                    <Text style={styles.previewPhonetic}>
                      {!isIpaUnlocked && generatedPreviewCard.facilitatedPhonetics
                        ? `${generatedPreviewCard.facilitatedPhonetics} (habla fácil)`
                        : generatedPreviewCard.phoneticScript}
                    </Text>
                    <Text style={styles.previewTranslation}>{generatedPreviewCard.nativeTranslation}</Text>

                    {isConjugatableVerbCard(generatedPreviewCard) && (() => {
                      const vf = resolveVerbForms(generatedPreviewCard.verbForms, generatedPreviewCard.targetWord);
                      return (
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                          {[
                            { k: 'V1', v: vf.base },
                            { k: 'V2', v: vf.past },
                            { k: 'V3', v: vf.participle },
                          ].map((item) => (
                            <Text
                              key={item.k}
                              style={{
                                fontSize: 10,
                                fontWeight: '800',
                                color: '#1C1B1B',
                                backgroundColor: '#FFF8E1',
                                borderWidth: 1,
                                borderColor: '#1C1B1B',
                                borderRadius: 6,
                                paddingHorizontal: 6,
                                paddingVertical: 2,
                              }}
                            >
                              {item.k}: {item.v}
                            </Text>
                          ))}
                        </View>
                      );
                    })()}

                    {generatedPreviewCard.contextSentence && (
                      <View style={styles.previewSentenceBox}>
                        <Text style={styles.previewSentenceEn}>{generatedPreviewCard.contextSentence}</Text>
                        <Text style={styles.previewSentenceEs}>{generatedPreviewCard.contextTranslation}</Text>
                      </View>
                    )}

                    {generatedPreviewCard.mnemonicHint && (
                      <View style={styles.mnemonicBox}>
                        <Text style={styles.mnemonicLabel}>💡 Nemotécnica:</Text>
                        <Text style={styles.mnemonicText}>{generatedPreviewCard.mnemonicHint}</Text>
                      </View>
                    )}

                    <TouchableOpacity onPress={handleSaveVoicePreviewCard} style={styles.saveGeneratedBtn}>
                      <Check size={18} color="#1C1B1B" />
                      <Text style={styles.saveGeneratedBtnText}>GUARDAR EN MI MAZO SRS</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            ) : (
              // TAB 2: FORMULARIO ASISTIDO
              <View style={styles.formSection}>
                <Text style={styles.inputLabel}>Categoría Conceptual:</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoriesScroll}>
                  {SUBCATEGORIES_CONFIG.map(sub => {
                    const isSelected = selectedCategory === sub.category;
                    return (
                      <TouchableOpacity
                        key={sub.category}
                        onPress={() => setSelectedCategory(sub.category)}
                        style={[styles.categoryChip, isSelected && styles.categoryChipActive]}
                      >
                        <Text style={styles.categoryChipIcon}>{sub.icon}</Text>
                        <Text style={[styles.categoryChipText, isSelected && styles.categoryChipTextActive]}>
                          {sub.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                {/* 🎨 SECCIÓN DE IMAGEN: SUBIR FOTO PERSONALIZADA */}
                <Text style={styles.inputLabel}>Imagen de la Tarjeta:</Text>
                <View style={styles.formImagePreview}>
                  <Image
                    source={{
                      uri:
                        formImageUri ||
                        CATEGORY_IMAGE_MAP[selectedCategory] ||
                        CATEGORY_IMAGE_MAP.IDIOM_EXPRESSION,
                    }}
                    style={styles.formImage}
                    onError={() => {
                      const fallback =
                        CATEGORY_IMAGE_MAP[selectedCategory] ||
                        CATEGORY_IMAGE_MAP.IDIOM_EXPRESSION;
                      if (formImageUri && formImageUri !== fallback) {
                        setFormImageUri(fallback);
                      }
                    }}
                  />
                  {isAutoFilling && (
                    <View style={styles.imageLoadingOverlay}>
                      <ActivityIndicator size="large" color="#E8B400" />
                      <Text style={styles.imageLoadingText}>Generando ilustración con FLUX IA...</Text>
                    </View>
                  )}
                  <View style={styles.formImageBadge}>
                    <Text style={styles.formImageBadgeText}>
                      {formImageSource === 'USER_UPLOAD'
                        ? '📷 Foto Personalizada'
                        : formImageSource === 'AI_GENERATED'
                        ? '✨ Ilustración con FLUX IA'
                        : '🌐 Web Automática'}
                    </Text>
                  </View>
                </View>

                {/* Opción de Imagen: Subir personalizada */}
                <View style={styles.imageActionButtonsRow}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={handlePickImage}
                    style={styles.imageOptionBtn}
                  >
                    <Upload size={14} color="#1C1B1B" />
                    <Text style={styles.imageOptionBtnText}>Subir Foto Personalizada</Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.inputLabel}>Palabra / Expresión en Inglés:</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ej. Under the weather"
                  placeholderTextColor="#747878"
                  value={targetWord}
                  onChangeText={(text) => {
                    setTargetWord(text);
                    if (text.trim()) {
                      const fac = nlpLinguisticService.toFacilitatedPhonetics(text.trim());
                      setPhoneticInput(isIpaUnlocked ? `/${text.toLowerCase().trim()}/` : fac);
                    } else {
                      setPhoneticInput('');
                    }
                  }}
                />

                <Text style={styles.inputLabel}>
                  {isIpaUnlocked ? 'Fonética IPA:' : 'Pronunciación (habla fácil):'}
                </Text>
                <TextInput
                  style={styles.input}
                  placeholder={isIpaUnlocked ? 'Ej. /ˈæn.dər ðə ˈweð.ər/' : 'Ej. ánder de uéder'}
                  placeholderTextColor="#747878"
                  value={phoneticInput}
                  onChangeText={setPhoneticInput}
                />

                <Text style={styles.inputLabel}>Significado en Español:</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ej. Sentirse indispuesto / enfermo"
                  placeholderTextColor="#747878"
                  value={nativeTranslation}
                  onChangeText={setNativeTranslation}
                />

                <TouchableOpacity
                  activeOpacity={0.8}
                  disabled={isAutoFilling}
                  onPress={handleAutoFillWithAI}
                  style={[styles.autoGenerateBtn, isAutoFilling && { opacity: 0.6 }]}
                >
                  <Sparkles size={16} color="#765A00" />
                  <Text style={styles.autoGenerateBtnText}>
                    {isAutoFilling ? 'Completando con IA...' : 'Completar con IA ✨'}
                  </Text>
                </TouchableOpacity>

                <Text style={styles.inputLabel}>Oración en Contexto (Inglés):</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder="Ej. I am feeling a bit under the weather today."
                  placeholderTextColor="#747878"
                  value={contextSentence}
                  onChangeText={setContextSentence}
                  multiline
                />

                <Text style={styles.inputLabel}>Traducción de la Oración:</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder="Ej. Me siento un poco indispuesto hoy."
                  placeholderTextColor="#747878"
                  value={contextTranslation}
                  onChangeText={setContextTranslation}
                  multiline
                />

                <TouchableOpacity onPress={handleSaveMixedForm} style={styles.saveFormBtn}>
                  <Check size={18} color="#1C1B1B" />
                  <Text style={styles.saveFormBtnText}>CREAR FLASHCARD ABSTRACTA</Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: SPACING.lg,
    maxHeight: '92%',
    borderTopWidth: 1,
    borderColor: '#E0E0E0',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '900',
    color: '#1C1B1B',
  },
  closeBtn: {
    padding: 6,
    borderRadius: 16,
    backgroundColor: '#F1EDEC',
  },
  tabSelector: {
    flexDirection: 'row',
    backgroundColor: '#F1EDEC',
    borderRadius: 14,
    padding: 4,
    marginBottom: SPACING.md,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 11,
    gap: 6,
  },
  tabBtnActive: {
    backgroundColor: '#E8B400',
  },
  tabBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5E5E5E',
  },
  tabBtnTextActive: {
    color: '#1C1B1B',
    fontWeight: '800',
  },
  scrollContent: {
    paddingBottom: 40,
  },
  voiceSection: {
    marginTop: 4,
  },
  sectionSubtitle: {
    fontSize: 13,
    color: '#5E5E5E',
    lineHeight: 18,
    marginBottom: SPACING.md,
  },
  voiceInputCard: {
    backgroundColor: '#FDF8F8',
    borderRadius: 20,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  voiceTextInput: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: '#1C1B1B',
    marginBottom: SPACING.md,
  },
  micCircleWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 6,
  },
  micPulseCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#E8B400',
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.card,
  },
  micPulseCircleActive: {
    backgroundColor: '#EF4444',
  },
  recordingLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#EF4444',
    marginTop: 8,
  },
  previewCardContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: '#E8B400',
    ...SHADOWS.card,
  },
  previewCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  previewBadge: {
    backgroundColor: '#FFF8E1',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E8B400',
  },
  previewBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#765A00',
  },
  speakBtn: {
    padding: 6,
    borderRadius: 10,
    backgroundColor: '#FFF8E1',
  },
  unsplashImageWrapper: {
    width: '100%',
    height: 140,
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: SPACING.sm,
    position: 'relative',
  },
  unsplashImage: {
    width: '100%',
    height: '100%',
  },
  unsplashBadge: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    backgroundColor: 'rgba(0,0,0,0.65)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  unsplashBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
  },
  previewWord: {
    fontSize: 20,
    fontWeight: '900',
    color: '#1C1B1B',
    marginTop: 4,
  },
  previewPhonetic: {
    fontSize: 13,
    color: '#765A00',
    fontWeight: '700',
    marginTop: 2,
  },
  previewTranslation: {
    fontSize: 15,
    color: '#16A34A',
    fontWeight: '800',
    marginTop: 4,
  },
  previewSentenceBox: {
    backgroundColor: '#F7F3F2',
    padding: 10,
    borderRadius: 12,
    marginTop: 10,
  },
  previewSentenceEn: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1C1B1B',
  },
  previewSentenceEs: {
    fontSize: 12,
    color: '#5E5E5E',
    marginTop: 2,
  },
  mnemonicBox: {
    backgroundColor: '#FFF8E1',
    padding: 10,
    borderRadius: 12,
    marginTop: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#E8B400',
  },
  mnemonicLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#765A00',
  },
  mnemonicText: {
    fontSize: 12,
    color: '#1C1B1B',
    marginTop: 2,
  },
  saveGeneratedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E8B400',
    borderRadius: 14,
    paddingVertical: 13,
    marginTop: SPACING.md,
    gap: 6,
  },
  saveGeneratedBtnText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#1C1B1B',
  },
  formSection: {
    marginTop: 4,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1C1B1B',
    marginBottom: 6,
    marginTop: 10,
  },
  categoriesScroll: {
    marginBottom: SPACING.sm,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F7F3F2',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    gap: 6,
  },
  categoryChipActive: {
    backgroundColor: '#E8B400',
    borderColor: '#765A00',
  },
  categoryChipIcon: {
    fontSize: 14,
  },
  categoryChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5E5E5E',
  },
  categoryChipTextActive: {
    color: '#1C1B1B',
    fontWeight: '800',
  },
  formImagePreview: {
    width: '100%',
    height: 120,
    borderRadius: 14,
    overflow: 'hidden',
    marginVertical: SPACING.sm,
    position: 'relative',
  },
  formImage: {
    width: '100%',
    height: '100%',
  },
  formImageBadge: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  formImageBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
  },
  imageLoadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
    gap: 8,
  },
  imageLoadingText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  imageActionButtonsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: SPACING.sm,
  },
  imageOptionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  imageOptionBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1C1B1B',
  },
  imageOptionBtnAi: {
    backgroundColor: '#FFF9E6',
    borderColor: '#E8B400',
  },
  imageOptionBtnAiText: {
    color: '#765A00',
    fontWeight: '800',
  },
  input: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: '#1C1B1B',
    backgroundColor: '#FFFFFF',
  },
  textArea: {
    height: 54,
    textAlignVertical: 'top',
  },
  autoGenerateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#FFF8E1',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E8B400',
    marginTop: 8,
    gap: 6,
  },
  autoGenerateBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#765A00',
  },
  saveFormBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E8B400',
    borderRadius: 16,
    paddingVertical: 14,
    marginTop: SPACING.lg,
    gap: 8,
  },
  saveFormBtnText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#1C1B1B',
    letterSpacing: 0.5,
  },
  processTextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E8B400',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    gap: 8,
    marginTop: 12,
    alignSelf: 'center',
  },
  processTextBtnText: {
    color: '#1C1B1B',
    fontWeight: '800',
    fontSize: 13,
  },
});
