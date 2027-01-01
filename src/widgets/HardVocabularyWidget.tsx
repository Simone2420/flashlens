"use no memo";
import React from 'react';
import {
  FlexWidget,
  ImageWidget,
  SvgWidget,
  TextWidget,
  type ImageWidgetSource,
  type ColorProp,
} from 'react-native-android-widget';
import { Flashcard } from '../types';
import {
  TRACK_SHORT_LABEL,
  type EffectiveWidgetFrontMode,
  type WidgetThemeMode,
} from './widgetHelpers';
import {
  arrowRightSvg,
  boltSvg,
  bookOpenSvg,
  briefcaseSvg,
  bulbSvg,
  checkSvg,
  contrastSvg,
  eyeSvg,
  flameSvg,
  heartSvg,
  imageSvg,
  lockSvg,
  messageSquareSvg,
  moonSvg,
  plusCircleSvg,
  refreshSvg,
  rotateCcwSvg,
  starSvg,
  sunSvg,
  volumeSvg,
} from './widgetIcons';

export type WidgetDeckMode =
  | 'DUE'
  | 'CAREER'
  | 'PHRASES'
  | 'HARD'
  | 'FAVORITES'
  | 'ALL';

export interface HardVocabularyWidgetProps {
  card: Flashcard;
  currentStreak?: number;
  hasPracticedToday?: boolean;
  currentIndex?: number;
  totalCards?: number;
  isHardMode?: boolean;
  deckMode?: WidgetDeckMode;
  frontMode?: EffectiveWidgetFrontMode;
  minimalMode?: boolean;
  careerTrack?: string;
  livesCount?: number;
  maxLives?: number;
  nextRegenTimeLabel?: string | null;
  isFlipped?: boolean;
  thumbnailUrl?: string | null;
  isAuthenticated?: boolean;
  hasCards?: boolean;
  theme?: 'light' | 'dark';
  themeMode?: WidgetThemeMode;
  widgetWidth?: number;
  widgetHeight?: number;
  lastFeedback?: string | null;
}

const PALETTES: Record<
  'light' | 'dark',
  {
    bg: ColorProp;
    border: ColorProp;
    brand: ColorProp;
    textPrimary: ColorProp;
    textSecondary: ColorProp;
    textMuted: ColorProp;
    translationText: ColorProp;
    posBg: ColorProp;
    posBorder: ColorProp;
    posText: ColorProp;
    btnBg: ColorProp;
    btnBorder: ColorProp;
    btnText: ColorProp;
    streakOkBg: ColorProp;
    streakOkBorder: ColorProp;
    streakOkText: ColorProp;
    streakWarnBg: ColorProp;
    streakWarnBorder: ColorProp;
    streakWarnText: ColorProp;
    heartColor: ColorProp;
    flameOkColor: ColorProp;
    flameWarnColor: ColorProp;
    feedbackBg: ColorProp;
    feedbackBorder: ColorProp;
    feedbackText: ColorProp;
    repeatBg: ColorProp;
    repeatBorder: ColorProp;
    repeatText: ColorProp;
    goodBg: ColorProp;
    goodBorder: ColorProp;
    goodText: ColorProp;
    hintBg: ColorProp;
    themeBtnBg: ColorProp;
    themeBtnBorder: ColorProp;
    themeIconColor: ColorProp;
  }
> = {
  light: {
    bg: '#FFFFFF',
    border: '#E2E8F0',
    brand: '#B45309',
    textPrimary: '#18181B',
    textSecondary: '#3F3F46',
    textMuted: '#64748B',
    translationText: '#92400E',
    posBg: '#FFFBEB',
    posBorder: '#FDE68A',
    posText: '#B45309',
    btnBg: '#F8FAFC',
    btnBorder: '#CBD5E1',
    btnText: '#18181B',
    streakOkBg: '#ECFDF5',
    streakOkBorder: '#A7F3D0',
    streakOkText: '#047857',
    streakWarnBg: '#FEF2F2',
    streakWarnBorder: '#FECACA',
    streakWarnText: '#DC2626',
    heartColor: '#E11D48',
    flameOkColor: '#EA580C',
    flameWarnColor: '#DC2626',
    feedbackBg: '#ECFDF5',
    feedbackBorder: '#A7F3D0',
    feedbackText: '#047857',
    repeatBg: '#FEF2F2',
    repeatBorder: '#FECACA',
    repeatText: '#B91C1C',
    goodBg: '#ECFDF5',
    goodBorder: '#A7F3D0',
    goodText: '#047857',
    hintBg: '#F8FAFC',
    themeBtnBg: '#F1F5F9',
    themeBtnBorder: '#CBD5E1',
    themeIconColor: '#475569',
  },
  dark: {
    bg: '#14161A',
    border: '#2B303A',
    brand: '#FBBF24',
    textPrimary: '#F8FAFC',
    textSecondary: '#CBD5E1',
    textMuted: '#94A3B8',
    translationText: '#FCD34D',
    posBg: '#272012',
    posBorder: '#78350F',
    posText: '#FBBF24',
    btnBg: '#1F242D',
    btnBorder: '#334155',
    btnText: '#F8FAFC',
    streakOkBg: '#0F291A',
    streakOkBorder: '#166534',
    streakOkText: '#4ADE80',
    streakWarnBg: '#2D1418',
    streakWarnBorder: '#7F1D1D',
    streakWarnText: '#FCA5A5',
    heartColor: '#FB7185',
    flameOkColor: '#FB923C',
    flameWarnColor: '#F87171',
    feedbackBg: '#0F291A',
    feedbackBorder: '#166534',
    feedbackText: '#4ADE80',
    repeatBg: '#2D1418',
    repeatBorder: '#7F1D1D',
    repeatText: '#FCA5A5',
    goodBg: '#0F291A',
    goodBorder: '#166534',
    goodText: '#4ADE80',
    hintBg: '#1C2028',
    themeBtnBg: '#1F242D',
    themeBtnBorder: '#334155',
    themeIconColor: '#CBD5E1',
  },
};

export const HardVocabularyWidget: React.FC<HardVocabularyWidgetProps> = ({
  card,
  currentStreak = 0,
  hasPracticedToday = false,
  currentIndex = 1,
  totalCards = 1,
  isHardMode = true,
  deckMode = isHardMode ? 'HARD' : 'ALL',
  frontMode = 'ENGLISH_IMAGE',
  minimalMode = false,
  careerTrack,
  livesCount = 5,
  maxLives = 5,
  nextRegenTimeLabel = null,
  isFlipped = false,
  thumbnailUrl = null,
  isAuthenticated = true,
  hasCards = true,
  theme = 'light',
  themeMode = 'AUTO',
  widgetWidth = 280,
  widgetHeight = 140,
  lastFeedback = null,
}) => {
  const palette = PALETTES[theme];
  const safeWidth = widgetWidth && widgetWidth > 0 ? widgetWidth : 280;
  const safeHeight = widgetHeight && widgetHeight > 0 ? widgetHeight : 140;
  const isCompactHeight = safeHeight < 115;
  const isTallHeight = safeHeight >= 185;
  const isNarrowWidth = safeWidth < 295;

  // Invariante v1.2: nunca activar minimalMode cuando la cara es IMAGE_ONLY
  const safeMinimal = frontMode === 'IMAGE_ONLY' ? false : Boolean(minimalMode);
  const showThumbnail =
    Boolean(thumbnailUrl) &&
    !isCompactHeight &&
    safeWidth >= 225 &&
    !safeMinimal;
  const showImageOnlyHero =
    frontMode === 'IMAGE_ONLY' && Boolean(thumbnailUrl) && safeWidth >= 190;

  const targetWord = card?.targetWord || 'Piece of cake';
  const translation =
    card?.nativeTranslation || card?.primaryTranslation || 'Pan comido / Muy fácil';
  const phonetics =
    card?.facilitatedPhonetics || card?.phoneticScript || null;
  const sentence = card?.contextSentence ? `"${card.contextSentence}"` : null;
  const sentenceTranslation = card?.contextTranslation
    ? `"${card.contextTranslation}"`
    : null;
  const hintText = card?.mnemonicHint || card?.contextTranslation || null;
  const partOfSpeech =
    card?.partOfSpeech ||
    (card?.conceptCategory === 'IDIOM_EXPRESSION' ? 'IDIOM' : 'VOCAB');
  const levelAreaParts: string[] = [];
  if (card?.cefrLevel) levelAreaParts.push(card.cefrLevel);
  if (card?.subCategory) levelAreaParts.push(card.subCategory);
  const levelAreaLabel = levelAreaParts.join(' · ');

  const verbFormsPast = card?.verbForms?.past?.trim();
  const verbLine = verbFormsPast
    ? `${card?.verbForms?.base || targetWord} → ${verbFormsPast}${
        card?.verbForms?.participle
          ? ` → ${card.verbForms.participle}`
          : ''
      }`
    : null;

  const reviewUri = `flashlens://srs/review?mode=${deckMode}`;

  const careerLabel =
    (careerTrack && TRACK_SHORT_LABEL[careerTrack]) || 'ÁREA';

  const modeLabel =
    deckMode === 'DUE'
      ? `HOY ${currentIndex}/${totalCards}`
      : deckMode === 'CAREER'
      ? `${careerLabel} ${currentIndex}/${totalCards}`
      : deckMode === 'PHRASES'
      ? `FRASES ${currentIndex}/${totalCards}`
      : deckMode === 'FAVORITES'
      ? `FAV ${currentIndex}/${totalCards}`
      : deckMode === 'HARD'
      ? `DIFÍCIL ${currentIndex}/${totalCards}`
      : `TODO ${currentIndex}/${totalCards}`;

  const modeBadgeBg: ColorProp =
    deckMode === 'DUE'
      ? theme === 'dark'
        ? '#14291D'
        : '#ECFDF5'
      : deckMode === 'CAREER'
      ? theme === 'dark'
        ? '#1F213B'
        : '#EEF2FF'
      : deckMode === 'PHRASES'
      ? theme === 'dark'
        ? '#26183A'
        : '#F5F3FF'
      : deckMode === 'FAVORITES'
      ? theme === 'dark'
        ? '#2B200D'
        : '#FEF3C7'
      : deckMode === 'HARD'
      ? theme === 'dark'
        ? '#2D1418'
        : '#FEE2E2'
      : theme === 'dark'
      ? '#152238'
      : '#EFF6FF';

  const modeBadgeBorder: ColorProp =
    deckMode === 'DUE'
      ? theme === 'dark'
        ? '#166534'
        : '#A7F3D0'
      : deckMode === 'CAREER'
      ? theme === 'dark'
        ? '#4338CA'
        : '#C7D2FE'
      : deckMode === 'PHRASES'
      ? theme === 'dark'
        ? '#6D28D9'
        : '#DDD6FE'
      : deckMode === 'FAVORITES'
      ? theme === 'dark'
        ? '#92400E'
        : '#FDE68A'
      : deckMode === 'HARD'
      ? theme === 'dark'
        ? '#7F1D1D'
        : '#FECDD3'
      : theme === 'dark'
      ? '#1E40AF'
      : '#DBEAFE';

  const modeBadgeColor: ColorProp =
    deckMode === 'DUE'
      ? theme === 'dark'
        ? '#4ADE80'
        : '#047857'
      : deckMode === 'CAREER'
      ? theme === 'dark'
        ? '#A5B4FC'
        : '#4338CA'
      : deckMode === 'PHRASES'
      ? theme === 'dark'
        ? '#C4B5FD'
        : '#6D28D9'
      : deckMode === 'FAVORITES'
      ? theme === 'dark'
        ? '#FBBF24'
        : '#D97706'
      : deckMode === 'HARD'
      ? theme === 'dark'
        ? '#FCA5A5'
        : '#DC2626'
      : theme === 'dark'
      ? '#93C5FD'
      : '#2563EB';

  const frontChipLabel =
    frontMode === 'SPANISH_IMAGE'
      ? 'ES'
      : frontMode === 'IMAGE_ONLY'
      ? 'FOTO'
      : 'EN';

  const safeLives = Math.max(0, Math.min(maxLives, livesCount));
  const livesLabel =
    !isNarrowWidth && safeLives < maxLives && nextRegenTimeLabel
      ? `${safeLives}/${maxLives} · ${nextRegenTimeLabel}`
      : `${safeLives}/${maxLives}`;

  const themeSvg =
    themeMode === 'LIGHT'
      ? sunSvg(palette.themeIconColor)
      : themeMode === 'DARK'
      ? moonSvg(palette.themeIconColor)
      : contrastSvg(palette.themeIconColor);

  const cleanFeedback = lastFeedback
    ? lastFeedback.replace(/[^\p{L}\p{N}\s+·•.%!-]/gu, '').trim()
    : null;

  if (!isAuthenticated) {
    return (
      <FlexWidget
        style={{
          height: 'match_parent',
          width: 'match_parent',
          backgroundColor: palette.bg,
          borderRadius: 20,
          paddingHorizontal: 14,
          paddingVertical: isCompactHeight ? 9 : 12,
          flexDirection: 'column',
          justifyContent: 'space-between',
          borderColor: palette.border,
          borderWidth: 1,
        }}
      >
        <FlexWidget
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            width: 'match_parent',
          }}
        >
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
            <SvgWidget
              svg={boltSvg(palette.brand)}
              style={{ width: 12, height: 12, marginRight: 4 }}
            />
            <TextWidget
              text="FLASHLENS"
              allowFontScaling={false}
              style={{
                color: palette.brand,
                fontSize: 9.5,
                fontWeight: 'bold',
                letterSpacing: 0.4,
              }}
            />
          </FlexWidget>

          <FlexWidget
            clickAction="TOGGLE_WIDGET_THEME"
            accessibilityLabel="Cambiar tema del widget"
          >
            <FlexWidget
              style={{
                width: 24,
                height: 22,
                backgroundColor: palette.themeBtnBg,
                borderColor: palette.themeBtnBorder,
                borderWidth: 1,
                borderRadius: 6,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <SvgWidget svg={themeSvg} style={{ width: 12, height: 12 }} />
            </FlexWidget>
          </FlexWidget>
        </FlexWidget>

        <FlexWidget
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            width: 'match_parent',
            marginVertical: 4,
          }}
        >
          <FlexWidget
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              backgroundColor: palette.posBg,
              borderColor: palette.posBorder,
              borderWidth: 1,
              alignItems: 'center',
              justifyContent: 'center',
              marginRight: 10,
            }}
          >
            <SvgWidget
              svg={lockSvg(palette.brand as string)}
              style={{ width: 20, height: 20 }}
            />
          </FlexWidget>
          <FlexWidget style={{ flex: 1, flexDirection: 'column' }}>
            <TextWidget
              text="Inicia sesión para repasar"
              maxLines={1}
              truncate="END"
              allowFontScaling={false}
              style={{
                color: palette.textPrimary,
                fontSize: 14,
                fontWeight: 'bold',
              }}
            />
            {!isCompactHeight ? (
              <TextWidget
                text="Tus tarjetas, audio y progreso aparecerán aquí"
                maxLines={2}
                truncate="END"
                allowFontScaling={false}
                style={{
                  color: palette.textMuted,
                  fontSize: 10,
                  marginTop: 2,
                }}
              />
            ) : null}
          </FlexWidget>
        </FlexWidget>

        <FlexWidget clickAction="OPEN_APP" style={{ width: 'match_parent' }}>
          <FlexWidget
            style={{
              width: 'match_parent',
              height: 32,
              flexDirection: 'row',
              backgroundColor: '#E8B400',
              borderRadius: 8,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <SvgWidget
              svg={lockSvg('#1C1B1B')}
              style={{ width: 13, height: 13, marginRight: 6 }}
            />
            <TextWidget
              text="Iniciar sesión"
              allowFontScaling={false}
              style={{
                color: '#1C1B1B',
                fontSize: 10.5,
                fontWeight: 'bold',
              }}
            />
          </FlexWidget>
        </FlexWidget>
      </FlexWidget>
    );
  }

  if (!hasCards) {
    return (
      <FlexWidget
        style={{
          height: 'match_parent',
          width: 'match_parent',
          backgroundColor: palette.bg,
          borderRadius: 20,
          paddingHorizontal: 14,
          paddingVertical: isCompactHeight ? 9 : 12,
          flexDirection: 'column',
          justifyContent: 'space-between',
          borderColor: palette.border,
          borderWidth: 1,
        }}
      >
        <FlexWidget
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            width: 'match_parent',
          }}
        >
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
            <SvgWidget
              svg={boltSvg(palette.brand)}
              style={{ width: 12, height: 12, marginRight: 4 }}
            />
            <TextWidget
              text="FLASHLENS"
              allowFontScaling={false}
              style={{
                color: palette.brand,
                fontSize: 9.5,
                fontWeight: 'bold',
                letterSpacing: 0.4,
              }}
            />
          </FlexWidget>

          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
            <FlexWidget clickAction="REFRESH_WIDGET">
              <FlexWidget
                style={{
                  backgroundColor: hasPracticedToday
                    ? palette.streakOkBg
                    : palette.streakWarnBg,
                  borderColor: hasPracticedToday
                    ? palette.streakOkBorder
                    : palette.streakWarnBorder,
                  borderWidth: 1,
                  paddingHorizontal: 6,
                  paddingVertical: 2,
                  borderRadius: 6,
                  flexDirection: 'row',
                  alignItems: 'center',
                }}
              >
                <SvgWidget
                  svg={flameSvg(
                    (hasPracticedToday
                      ? palette.flameOkColor
                      : palette.flameWarnColor) as string
                  )}
                  style={{ width: 9.5, height: 9.5, marginRight: 3 }}
                />
                <TextWidget
                  text={`${currentStreak}d ·`}
                  allowFontScaling={false}
                  style={{
                    color: hasPracticedToday
                      ? palette.streakOkText
                      : palette.streakWarnText,
                    fontSize: 8,
                    fontWeight: 'bold',
                  }}
                />
                <SvgWidget
                  svg={heartSvg(palette.heartColor as string, true)}
                  style={{ width: 9, height: 9, marginHorizontal: 3 }}
                />
                <TextWidget
                  text={livesLabel}
                  allowFontScaling={false}
                  style={{
                    color: hasPracticedToday
                      ? palette.streakOkText
                      : palette.streakWarnText,
                    fontSize: 8,
                    fontWeight: 'bold',
                  }}
                />
              </FlexWidget>
            </FlexWidget>

            <FlexWidget
              clickAction="TOGGLE_WIDGET_THEME"
              accessibilityLabel="Cambiar tema del widget"
              style={{ marginLeft: 5 }}
            >
              <FlexWidget
                style={{
                  width: 24,
                  height: 22,
                  backgroundColor: palette.themeBtnBg,
                  borderColor: palette.themeBtnBorder,
                  borderWidth: 1,
                  borderRadius: 6,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <SvgWidget svg={themeSvg} style={{ width: 12, height: 12 }} />
              </FlexWidget>
            </FlexWidget>
          </FlexWidget>
        </FlexWidget>

        <FlexWidget
          style={{
            flex: 1,
            flexDirection: 'column',
            justifyContent: 'center',
            width: 'match_parent',
            marginVertical: 4,
          }}
        >
          <TextWidget
            text="Aún no tienes tarjetas"
            maxLines={1}
            truncate="END"
            allowFontScaling={false}
            style={{
              color: palette.textPrimary,
              fontSize: 15,
              fontWeight: 'bold',
            }}
          />
          {!isCompactHeight ? (
            <TextWidget
              text="Escanea un objeto o guarda tu primera palabra para repasar aquí"
              maxLines={2}
              truncate="END"
              allowFontScaling={false}
              style={{
                color: palette.textMuted,
                fontSize: 10,
                marginTop: 3,
              }}
            />
          ) : null}
        </FlexWidget>

        <FlexWidget clickAction="OPEN_APP" style={{ width: 'match_parent' }}>
          <FlexWidget
            style={{
              width: 'match_parent',
              height: 32,
              flexDirection: 'row',
              backgroundColor: '#E8B400',
              borderRadius: 8,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <SvgWidget
              svg={plusCircleSvg('#1C1B1B')}
              style={{ width: 14, height: 14, marginRight: 6 }}
            />
            <TextWidget
              text="Crear primera tarjeta"
              allowFontScaling={false}
              style={{
                color: '#1C1B1B',
                fontSize: 10.5,
                fontWeight: 'bold',
              }}
            />
          </FlexWidget>
        </FlexWidget>
      </FlexWidget>
    );
  }

  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: palette.bg,
        borderRadius: 20,
        paddingHorizontal: 14,
        paddingVertical: isCompactHeight ? 9 : 12,
        flexDirection: 'column',
        justifyContent: 'space-between',
        borderColor: palette.border,
        borderWidth: 1,
      }}
    >
      {/* Barra Superior */}
      <FlexWidget
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          width: 'match_parent',
        }}
      >
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
          <SvgWidget
            svg={boltSvg(palette.brand)}
            style={{ width: 12, height: 12, marginRight: isNarrowWidth ? 2 : 4 }}
          />
          {!isNarrowWidth ? (
            <TextWidget
              text="FLASHLENS"
              allowFontScaling={false}
              style={{
                color: palette.brand,
                fontSize: 9.5,
                fontWeight: 'bold',
                letterSpacing: 0.4,
              }}
            />
          ) : null}
          <FlexWidget
            clickAction="TOGGLE_WIDGET_DECK_MODE"
            style={{ marginLeft: isNarrowWidth ? 3 : 6 }}
          >
            <FlexWidget
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: modeBadgeBg,
                borderColor: modeBadgeBorder,
                borderWidth: 1,
                paddingHorizontal: 6,
                paddingVertical: 2,
                borderRadius: 6,
              }}
            >
              {deckMode === 'FAVORITES' ? (
                <SvgWidget
                  svg={starSvg(modeBadgeColor as string)}
                  style={{ width: 9, height: 9, marginRight: 3 }}
                />
              ) : deckMode === 'CAREER' ? (
                <SvgWidget
                  svg={briefcaseSvg(modeBadgeColor as string)}
                  style={{ width: 9, height: 9, marginRight: 3 }}
                />
              ) : deckMode === 'PHRASES' ? (
                <SvgWidget
                  svg={messageSquareSvg(modeBadgeColor as string)}
                  style={{ width: 9, height: 9, marginRight: 3 }}
                />
              ) : null}
              <TextWidget
                text={modeLabel}
                allowFontScaling={false}
                style={{
                  color: modeBadgeColor,
                  fontSize: 8,
                  fontWeight: 'bold',
                }}
              />
              <SvgWidget
                svg={refreshSvg(modeBadgeColor as string)}
                style={{ width: 8.5, height: 8.5, marginLeft: 3 }}
              />
            </FlexWidget>
          </FlexWidget>
        </FlexWidget>

        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
          {/* Selector rápido de cara (EN / ES / FOTO) */}
          <FlexWidget
            clickAction="TOGGLE_WIDGET_FRONT_MODE"
            accessibilityLabel="Cambiar cara frontal del widget"
            style={{ marginRight: 4 }}
          >
            <FlexWidget
              style={{
                height: 22,
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: palette.themeBtnBg,
                borderColor: palette.themeBtnBorder,
                borderWidth: 1,
                paddingHorizontal: 5,
                borderRadius: 6,
              }}
            >
              {frontMode === 'IMAGE_ONLY' ? (
                <SvgWidget
                  svg={imageSvg(palette.brand as string)}
                  style={{ width: 9, height: 9, marginRight: 2 }}
                />
              ) : null}
              <TextWidget
                text={frontChipLabel}
                allowFontScaling={false}
                style={{
                  color:
                    frontMode === 'IMAGE_ONLY'
                      ? palette.brand
                      : palette.textSecondary,
                  fontSize: 7.5,
                  fontWeight: 'bold',
                }}
              />
            </FlexWidget>
          </FlexWidget>

          {/* Toggle rápido minimalista (oculto/inaplicable en FOTO) */}
          {frontMode !== 'IMAGE_ONLY' ? (
            <FlexWidget
              clickAction="TOGGLE_WIDGET_MINIMAL_MODE"
              accessibilityLabel="Activar o desactivar modo minimalista"
              style={{ marginRight: 4 }}
            >
              <FlexWidget
                style={{
                  height: 22,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: safeMinimal
                    ? '#E8B400'
                    : palette.themeBtnBg,
                  borderColor: safeMinimal
                    ? '#B45309'
                    : palette.themeBtnBorder,
                  borderWidth: 1,
                  paddingHorizontal: 5,
                  borderRadius: 6,
                }}
              >
                <TextWidget
                  text="MIN"
                  allowFontScaling={false}
                  style={{
                    color: safeMinimal ? '#1C1B1B' : palette.textMuted,
                    fontSize: 7.5,
                    fontWeight: 'bold',
                  }}
                />
              </FlexWidget>
            </FlexWidget>
          ) : null}

          <FlexWidget clickAction="REFRESH_WIDGET">
            <FlexWidget
              style={{
                backgroundColor: hasPracticedToday
                  ? palette.streakOkBg
                  : palette.streakWarnBg,
                borderColor: hasPracticedToday
                  ? palette.streakOkBorder
                  : palette.streakWarnBorder,
                borderWidth: 1,
                paddingHorizontal: isNarrowWidth ? 5 : 6,
                paddingVertical: 2,
                borderRadius: 6,
                flexDirection: 'row',
                alignItems: 'center',
              }}
            >
              <SvgWidget
                svg={flameSvg(
                  (hasPracticedToday
                    ? palette.flameOkColor
                    : palette.flameWarnColor) as string
                )}
                style={{ width: 9.5, height: 9.5, marginRight: 2 }}
              />
              <TextWidget
                text={isNarrowWidth ? `${currentStreak}d` : `${currentStreak}d ·`}
                allowFontScaling={false}
                style={{
                  color: hasPracticedToday
                    ? palette.streakOkText
                    : palette.streakWarnText,
                  fontSize: 8,
                  fontWeight: 'bold',
                }}
              />
              {!isNarrowWidth ? (
                <SvgWidget
                  svg={heartSvg(palette.heartColor as string, true)}
                  style={{ width: 9, height: 9, marginHorizontal: 3 }}
                />
              ) : null}
              {!isNarrowWidth ? (
                <TextWidget
                  text={livesLabel}
                  allowFontScaling={false}
                  style={{
                    color: hasPracticedToday
                      ? palette.streakOkText
                      : palette.streakWarnText,
                    fontSize: 8,
                    fontWeight: 'bold',
                  }}
                />
              ) : null}
            </FlexWidget>
          </FlexWidget>

          <FlexWidget
            clickAction="TOGGLE_WIDGET_THEME"
            accessibilityLabel="Cambiar tema del widget"
            style={{ marginLeft: 4 }}
          >
            <FlexWidget
              style={{
                width: 23,
                height: 22,
                backgroundColor: palette.themeBtnBg,
                borderColor: palette.themeBtnBorder,
                borderWidth: 1,
                borderRadius: 6,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <SvgWidget
                svg={themeSvg}
                style={{ width: 11.5, height: 11.5 }}
              />
            </FlexWidget>
          </FlexWidget>
        </FlexWidget>
      </FlexWidget>

      {/* Cuerpo Central */}
      {!isFlipped ? (
        frontMode === 'IMAGE_ONLY' ? (
          <FlexWidget
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: 'match_parent',
              marginVertical: 4,
            }}
          >
            <FlexWidget
              style={{
                flex: 1,
                flexDirection: 'column',
                justifyContent: 'center',
                paddingRight: showImageOnlyHero ? 12 : 0,
              }}
            >
              <FlexWidget
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  marginBottom: 4,
                }}
              >
                <FlexWidget
                  style={{
                    backgroundColor: palette.posBg,
                    paddingHorizontal: 5,
                    paddingVertical: 1.5,
                    borderRadius: 4,
                    borderColor: palette.posBorder,
                    borderWidth: 1,
                  }}
                >
                  <TextWidget
                    text={levelAreaLabel || 'SOLO FOTO'}
                    maxLines={1}
                    truncate="END"
                    allowFontScaling={false}
                    style={{
                      color: palette.posText,
                      fontSize: 7.5,
                      fontWeight: 'bold',
                    }}
                  />
                </FlexWidget>
                {cleanFeedback ? (
                  <FlexWidget
                    style={{
                      backgroundColor: palette.feedbackBg,
                      borderColor: palette.feedbackBorder,
                      borderWidth: 1,
                      paddingHorizontal: 5,
                      paddingVertical: 1.5,
                      borderRadius: 4,
                      marginLeft: 5,
                    }}
                  >
                    <TextWidget
                      text={cleanFeedback}
                      allowFontScaling={false}
                      style={{
                        color: palette.feedbackText,
                        fontSize: 7.5,
                        fontWeight: 'bold',
                      }}
                    />
                  </FlexWidget>
                ) : null}
              </FlexWidget>
              {showImageOnlyHero ? (
                <TextWidget
                  text="¿Cómo se dice en inglés?"
                  maxLines={2}
                  truncate="END"
                  allowFontScaling={false}
                  style={{
                    color: palette.textPrimary,
                    fontSize: isCompactHeight ? 13.5 : 15,
                    fontWeight: 'bold',
                  }}
                />
              ) : (
                <FlexWidget style={{ flexDirection: 'column' }}>
                  <TextWidget
                    text="Sin foto · Español"
                    allowFontScaling={false}
                    style={{
                      color: palette.textMuted,
                      fontSize: 8.5,
                      fontWeight: 'bold',
                    }}
                  />
                  <TextWidget
                    text={translation}
                    maxLines={2}
                    truncate="END"
                    allowFontScaling={false}
                    style={{
                      color: palette.textPrimary,
                      fontSize: isCompactHeight ? 15 : 17,
                      fontWeight: 'bold',
                      marginTop: 1,
                    }}
                  />
                </FlexWidget>
              )}
              {!isCompactHeight && showImageOnlyHero ? (
                <TextWidget
                  text="Toca «Ver respuesta» para comprobar"
                  maxLines={1}
                  truncate="END"
                  allowFontScaling={false}
                  style={{
                    color: palette.textMuted,
                    fontSize: 9,
                    marginTop: 3,
                  }}
                />
              ) : null}
            </FlexWidget>

            {showImageOnlyHero && thumbnailUrl ? (
              <ImageWidget
                image={thumbnailUrl as ImageWidgetSource}
                imageWidth={isCompactHeight ? 54 : 68}
                imageHeight={isCompactHeight ? 54 : 68}
                radius={12}
                resizeMode="cover"
              />
            ) : null}
          </FlexWidget>
        ) : (
          <FlexWidget
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: 'match_parent',
              marginVertical: 4,
            }}
          >
            <FlexWidget
              style={{
                flex: 1,
                flexDirection: 'column',
                justifyContent: 'center',
                paddingRight: showThumbnail ? 12 : 0,
              }}
            >
              {!safeMinimal ? (
                <FlexWidget
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    marginBottom: 3,
                  }}
                >
                  <FlexWidget
                    style={{
                      backgroundColor: palette.posBg,
                      paddingHorizontal: 5,
                      paddingVertical: 1.5,
                      borderRadius: 4,
                      borderColor: palette.posBorder,
                      borderWidth: 1,
                    }}
                  >
                    <TextWidget
                      text={partOfSpeech.toUpperCase()}
                      allowFontScaling={false}
                      style={{
                        color: palette.posText,
                        fontSize: 7.5,
                        fontWeight: 'bold',
                      }}
                    />
                  </FlexWidget>
                  {levelAreaLabel ? (
                    <FlexWidget
                      style={{
                        backgroundColor: palette.hintBg,
                        borderColor: palette.border,
                        borderWidth: 1,
                        paddingHorizontal: 5,
                        paddingVertical: 1.5,
                        borderRadius: 4,
                        marginLeft: 4,
                      }}
                    >
                      <TextWidget
                        text={levelAreaLabel}
                        maxLines={1}
                        truncate="END"
                        allowFontScaling={false}
                        style={{
                          color: palette.textSecondary,
                          fontSize: 7.2,
                          fontWeight: 'bold',
                        }}
                      />
                    </FlexWidget>
                  ) : null}
                  {cleanFeedback ? (
                    <FlexWidget
                      style={{
                        backgroundColor: palette.feedbackBg,
                        borderColor: palette.feedbackBorder,
                        borderWidth: 1,
                        paddingHorizontal: 5,
                        paddingVertical: 1.5,
                        borderRadius: 4,
                        marginLeft: 4,
                      }}
                    >
                      <TextWidget
                        text={cleanFeedback}
                        allowFontScaling={false}
                        style={{
                          color: palette.feedbackText,
                          fontSize: 7.5,
                          fontWeight: 'bold',
                        }}
                      />
                    </FlexWidget>
                  ) : null}
                </FlexWidget>
              ) : null}

              <TextWidget
                text={frontMode === 'SPANISH_IMAGE' ? translation : targetWord}
                maxLines={safeMinimal ? 2 : 1}
                truncate="END"
                allowFontScaling={false}
                style={{
                  color: palette.textPrimary,
                  fontSize: safeMinimal
                    ? isCompactHeight
                      ? 18
                      : 21
                    : isCompactHeight
                    ? 16
                    : 18,
                  fontWeight: 'bold',
                }}
              />
              {!safeMinimal && frontMode === 'ENGLISH_IMAGE' && phonetics ? (
                <TextWidget
                  text={phonetics}
                  maxLines={1}
                  truncate="END"
                  allowFontScaling={false}
                  style={{
                    color: palette.translationText,
                    fontSize: 10.5,
                    fontWeight: '600',
                    marginTop: 1,
                  }}
                />
              ) : null}
              {!safeMinimal && !isCompactHeight
                ? frontMode === 'SPANISH_IMAGE'
                  ? sentenceTranslation
                    ? (
                      <TextWidget
                        text={sentenceTranslation}
                        maxLines={2}
                        truncate="END"
                        allowFontScaling={false}
                        style={{
                          color: palette.textMuted,
                          fontSize: 9.5,
                          marginTop: 2,
                        }}
                      />
                    )
                    : null
                  : sentence
                  ? (
                    <TextWidget
                      text={sentence}
                      maxLines={2}
                      truncate="END"
                      allowFontScaling={false}
                      style={{
                        color: palette.textMuted,
                        fontSize: 9.5,
                        marginTop: 2,
                      }}
                    />
                  )
                  : null
                : null}
            </FlexWidget>

            {showThumbnail && thumbnailUrl ? (
              <ImageWidget
                image={thumbnailUrl as ImageWidgetSource}
                imageWidth={58}
                imageHeight={58}
                radius={12}
                resizeMode="cover"
              />
            ) : null}
          </FlexWidget>
        )
      ) : (
        <FlexWidget
          style={{
            flex: 1,
            flexDirection: 'column',
            justifyContent: 'center',
            width: 'match_parent',
            marginVertical: 4,
          }}
        >
          <TextWidget
            text={
              !safeMinimal && phonetics
                ? `${targetWord} · ${phonetics}`
                : targetWord
            }
            maxLines={1}
            truncate="END"
            allowFontScaling={false}
            style={{
              color: palette.textMuted,
              fontSize: 10.5,
              fontWeight: 'bold',
            }}
          />
          <TextWidget
            text={translation}
            maxLines={2}
            truncate="END"
            allowFontScaling={false}
            style={{
              color: palette.translationText,
              fontSize: isCompactHeight ? 15 : 17,
              fontWeight: 'bold',
              marginTop: 1,
            }}
          />
          {verbLine ? (
            <FlexWidget
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: palette.posBg,
                borderColor: palette.posBorder,
                borderWidth: 1,
                paddingHorizontal: 6,
                paddingVertical: 2,
                borderRadius: 5,
                marginTop: 3,
                width: 'wrap_content',
              }}
            >
              <TextWidget
                text={verbLine}
                maxLines={1}
                truncate="END"
                allowFontScaling={false}
                style={{
                  color: palette.posText,
                  fontSize: 8.5,
                  fontWeight: 'bold',
                }}
              />
            </FlexWidget>
          ) : null}
          {!safeMinimal && !isCompactHeight && sentence ? (
            <TextWidget
              text={sentence}
              maxLines={2}
              truncate="END"
              allowFontScaling={false}
              style={{
                color: palette.textSecondary,
                fontSize: 9.5,
                marginTop: 2,
              }}
            />
          ) : null}
          {!safeMinimal && isTallHeight && hintText ? (
            <FlexWidget
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: palette.hintBg,
                paddingHorizontal: 7,
                paddingVertical: 4,
                borderRadius: 6,
                marginTop: 4,
              }}
            >
              <SvgWidget
                svg={bulbSvg(palette.brand as string)}
                style={{ width: 11, height: 11, marginRight: 5 }}
              />
              <TextWidget
                text={hintText}
                maxLines={2}
                truncate="END"
                allowFontScaling={false}
                style={{
                  color: palette.textMuted,
                  fontSize: 9,
                }}
              />
            </FlexWidget>
          ) : null}
        </FlexWidget>
      )}

      {/* Barra Inferior de Acciones (clickAction siempre separado de borderRadius) */}
      {!isFlipped ? (
        <FlexWidget
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            width: 'match_parent',
            flexGap: 8,
          }}
        >
          <FlexWidget
            clickAction="SPEAK_WIDGET_WORD"
            clickActionData={{ word: targetWord, lang: 'en-US' }}
            accessibilityLabel="Escuchar pronunciación"
          >
            <FlexWidget
              style={{
                width: 36,
                height: 32,
                backgroundColor: palette.btnBg,
                borderColor: palette.btnBorder,
                borderWidth: 1,
                borderRadius: 8,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <SvgWidget
                svg={volumeSvg(palette.btnText as string)}
                style={{ width: 15, height: 15 }}
              />
            </FlexWidget>
          </FlexWidget>

          <FlexWidget
            clickAction="FLIP_WIDGET_CARD"
            style={{ flex: 1 }}
          >
            <FlexWidget
              style={{
                width: 'match_parent',
                height: 32,
                flexDirection: 'row',
                backgroundColor: '#E8B400',
                paddingHorizontal: 10,
                borderRadius: 8,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <SvgWidget
                svg={eyeSvg('#1C1B1B')}
                style={{ width: 14, height: 14, marginRight: 6 }}
              />
              <TextWidget
                text="Ver respuesta"
                allowFontScaling={false}
                style={{
                  color: '#1C1B1B',
                  fontSize: 10.5,
                  fontWeight: 'bold',
                }}
              />
            </FlexWidget>
          </FlexWidget>

          <FlexWidget
            clickAction="NEXT_HARD_WORD"
            accessibilityLabel="Siguiente palabra"
          >
            <FlexWidget
              style={{
                width: 36,
                height: 32,
                backgroundColor: palette.btnBg,
                borderColor: palette.btnBorder,
                borderWidth: 1,
                borderRadius: 8,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <SvgWidget
                svg={arrowRightSvg(palette.btnText as string)}
                style={{ width: 15, height: 15 }}
              />
            </FlexWidget>
          </FlexWidget>
        </FlexWidget>
      ) : (
        <FlexWidget
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            width: 'match_parent',
            flexGap: 6,
          }}
        >
          <FlexWidget
            clickAction="SPEAK_WIDGET_WORD"
            clickActionData={{ word: targetWord, lang: 'en-US' }}
            accessibilityLabel="Escuchar pronunciación"
          >
            <FlexWidget
              style={{
                width: 34,
                height: 32,
                backgroundColor: palette.btnBg,
                borderColor: palette.btnBorder,
                borderWidth: 1,
                borderRadius: 8,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <SvgWidget
                svg={volumeSvg(palette.btnText as string)}
                style={{ width: 14, height: 14 }}
              />
            </FlexWidget>
          </FlexWidget>

          <FlexWidget
            clickAction="RATE_WIDGET_CARD"
            clickActionData={{ cardId: card?.id || 'default', rating: 'HARD' }}
            style={{ flex: 1 }}
          >
            <FlexWidget
              style={{
                width: 'match_parent',
                height: 32,
                flexDirection: 'row',
                backgroundColor: palette.repeatBg,
                borderColor: palette.repeatBorder,
                borderWidth: 1,
                paddingHorizontal: 6,
                borderRadius: 8,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <SvgWidget
                svg={rotateCcwSvg(palette.repeatText as string)}
                style={{ width: 12, height: 12, marginRight: 4 }}
              />
              <TextWidget
                text="Repetir"
                allowFontScaling={false}
                style={{
                  color: palette.repeatText,
                  fontSize: 9.5,
                  fontWeight: 'bold',
                }}
              />
            </FlexWidget>
          </FlexWidget>

          <FlexWidget
            clickAction="RATE_WIDGET_CARD"
            clickActionData={{ cardId: card?.id || 'default', rating: 'GOOD' }}
            style={{ flex: 1 }}
          >
            <FlexWidget
              style={{
                width: 'match_parent',
                height: 32,
                flexDirection: 'row',
                backgroundColor: palette.goodBg,
                borderColor: palette.goodBorder,
                borderWidth: 1,
                paddingHorizontal: 6,
                borderRadius: 8,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <SvgWidget
                svg={checkSvg(palette.goodText as string)}
                style={{ width: 12, height: 12, marginRight: 4 }}
              />
              <TextWidget
                text="La sé +10"
                allowFontScaling={false}
                style={{
                  color: palette.goodText,
                  fontSize: 9.5,
                  fontWeight: 'bold',
                }}
              />
            </FlexWidget>
          </FlexWidget>

          <FlexWidget
            clickAction="OPEN_URI"
            clickActionData={{ uri: reviewUri }}
            accessibilityLabel="Abrir repaso completo"
          >
            <FlexWidget
              style={{
                width: 34,
                height: 32,
                backgroundColor: palette.btnBg,
                borderColor: palette.btnBorder,
                borderWidth: 1,
                borderRadius: 8,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <SvgWidget
                svg={bookOpenSvg(palette.btnText as string)}
                style={{ width: 14, height: 14 }}
              />
            </FlexWidget>
          </FlexWidget>
        </FlexWidget>
      )}
    </FlexWidget>
  );
};

export function buildHardVocabularyWidgetPair(
  props: Omit<HardVocabularyWidgetProps, 'theme'>,
  themeMode: WidgetThemeMode = 'AUTO'
) {
  const lightEl = (
    <HardVocabularyWidget {...props} theme="light" themeMode={themeMode} />
  );
  const darkEl = (
    <HardVocabularyWidget {...props} theme="dark" themeMode={themeMode} />
  );

  if (themeMode === 'LIGHT') {
    return { light: lightEl, dark: lightEl };
  }
  if (themeMode === 'DARK') {
    return { light: darkEl, dark: darkEl };
  }
  return { light: lightEl, dark: darkEl };
}
