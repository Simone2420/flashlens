"use no memo";
import React from 'react';
import {
  FlexWidget,
  SvgWidget,
  TextWidget,
  type ColorProp,
} from 'react-native-android-widget';
import {
  getBatchLimitForPace,
  TRACK_SHORT_LABEL,
  type WidgetThemeMode,
} from './widgetHelpers';
import {
  boltSvg,
  cameraSvg,
  contrastSvg,
  layersSvg,
  lockSvg,
  moonSvg,
  sunSvg,
} from './widgetIcons';

export interface QuickLauncherWidgetProps {
  dueCardsCount: number;
  learningPace?: string;
  careerTrack?: string;
  currentStreak?: number;
  isAuthenticated?: boolean;
  theme?: 'light' | 'dark';
  themeMode?: WidgetThemeMode;
  widgetWidth?: number;
  widgetHeight?: number;
}

const PALETTES: Record<
  'light' | 'dark',
  {
    bg: ColorProp;
    border: ColorProp;
    brand: ColorProp;
    textPrimary: ColorProp;
    textMuted: ColorProp;
    chipBg: ColorProp;
    chipBorder: ColorProp;
    chipText: ColorProp;
    secondaryBtnBg: ColorProp;
    secondaryBtnBorder: ColorProp;
    secondaryBtnText: ColorProp;
    dueBtnBg: ColorProp;
    dueBtnBorder: ColorProp;
    dueBtnText: ColorProp;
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
    textMuted: '#64748B',
    chipBg: '#FFFBEB',
    chipBorder: '#FDE68A',
    chipText: '#92400E',
    secondaryBtnBg: '#1C1B1B',
    secondaryBtnBorder: '#1C1B1B',
    secondaryBtnText: '#FFFFFF',
    dueBtnBg: '#ECFDF5',
    dueBtnBorder: '#A7F3D0',
    dueBtnText: '#047857',
    themeBtnBg: '#F1F5F9',
    themeBtnBorder: '#CBD5E1',
    themeIconColor: '#475569',
  },
  dark: {
    bg: '#14161A',
    border: '#2B303A',
    brand: '#FBBF24',
    textPrimary: '#F8FAFC',
    textMuted: '#94A3B8',
    chipBg: '#272012',
    chipBorder: '#78350F',
    chipText: '#FCD34D',
    secondaryBtnBg: '#232833',
    secondaryBtnBorder: '#3B4252',
    secondaryBtnText: '#F8FAFC',
    dueBtnBg: '#0F291A',
    dueBtnBorder: '#166534',
    dueBtnText: '#4ADE80',
    themeBtnBg: '#1F242D',
    themeBtnBorder: '#334155',
    themeIconColor: '#CBD5E1',
  },
};

export const QuickLauncherWidget: React.FC<QuickLauncherWidgetProps> = ({
  dueCardsCount = 0,
  learningPace,
  careerTrack,
  currentStreak = 0,
  isAuthenticated = true,
  theme = 'light',
  themeMode = 'AUTO',
  widgetWidth = 280,
  widgetHeight = 76,
}) => {
  const palette = PALETTES[theme];
  const safeWidth = widgetWidth && widgetWidth > 0 ? widgetWidth : 280;
  const safeHeight = widgetHeight && widgetHeight > 0 ? widgetHeight : 76;
  const showHeader = safeHeight >= 86;
  const isNarrow = safeWidth < 245;

  const batchLimit = getBatchLimitForPace(learningPace);
  const trackLabel = careerTrack ? TRACK_SHORT_LABEL[careerTrack] || null : null;
  const dueText =
    dueCardsCount > 50
      ? '50+ hoy'
      : dueCardsCount > 0
      ? `${dueCardsCount} hoy`
      : 'Al día';

  const sm2Label =
    dueCardsCount > 0
      ? isNarrow
        ? `SM-2 (${dueCardsCount > 50 ? '50+' : dueCardsCount})`
        : `SM-2 · ${dueCardsCount > 50 ? '50+' : dueCardsCount}`
      : isNarrow
      ? `Lote ${batchLimit}`
      : `Lote ${batchLimit}`;

  const themeSvg =
    themeMode === 'LIGHT'
      ? sunSvg(palette.themeIconColor)
      : themeMode === 'DARK'
      ? moonSvg(palette.themeIconColor)
      : contrastSvg(palette.themeIconColor);

  if (!isAuthenticated) {
    return (
      <FlexWidget
        style={{
          height: 'match_parent',
          width: 'match_parent',
          backgroundColor: palette.bg,
          borderRadius: 18,
          paddingHorizontal: 12,
          paddingVertical: 10,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderColor: palette.border,
          borderWidth: 1,
        }}
      >
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
          <SvgWidget
            svg={lockSvg(palette.brand as string)}
            style={{ width: 16, height: 16, marginRight: 8 }}
          />
          <TextWidget
            text="Inicia sesión para accesos rápidos"
            maxLines={1}
            truncate="END"
            allowFontScaling={false}
            style={{
              color: palette.textPrimary,
              fontSize: 11,
              fontWeight: 'bold',
            }}
          />
        </FlexWidget>

        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', marginLeft: 8 }}>
          <FlexWidget clickAction="OPEN_APP" style={{ marginRight: 6 }}>
            <FlexWidget
              style={{
                backgroundColor: '#E8B400',
                paddingHorizontal: 12,
                paddingVertical: 7,
                borderRadius: 10,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <TextWidget
                text="Entrar"
                allowFontScaling={false}
                style={{
                  color: '#1C1B1B',
                  fontSize: 10,
                  fontWeight: 'bold',
                }}
              />
            </FlexWidget>
          </FlexWidget>

          <FlexWidget
            clickAction="TOGGLE_WIDGET_THEME"
            accessibilityLabel="Cambiar tema del widget"
          >
            <FlexWidget
              style={{
                width: 26,
                height: 26,
                backgroundColor: palette.themeBtnBg,
                borderColor: palette.themeBtnBorder,
                borderWidth: 1,
                borderRadius: 8,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <SvgWidget svg={themeSvg} style={{ width: 12, height: 12 }} />
            </FlexWidget>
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
        borderRadius: 18,
        paddingHorizontal: 10,
        paddingVertical: showHeader ? 9 : 8,
        flexDirection: 'column',
        justifyContent: showHeader ? 'space-between' : 'center',
        borderColor: palette.border,
        borderWidth: 1,
      }}
    >
      {showHeader ? (
        <FlexWidget
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            width: 'match_parent',
            marginBottom: 6,
          }}
        >
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
            <SvgWidget
              svg={boltSvg(palette.brand as string)}
              style={{ width: 11, height: 11, marginRight: 3 }}
            />
            <TextWidget
              text="FLASHLENS"
              allowFontScaling={false}
              style={{
                color: palette.brand,
                fontSize: 9,
                fontWeight: 'bold',
                letterSpacing: 0.4,
              }}
            />
            {trackLabel ? (
              <FlexWidget
                style={{
                  backgroundColor: palette.chipBg,
                  borderColor: palette.chipBorder,
                  borderWidth: 1,
                  paddingHorizontal: 5,
                  paddingVertical: 1,
                  borderRadius: 4,
                  marginLeft: 6,
                }}
              >
                <TextWidget
                  text={trackLabel}
                  allowFontScaling={false}
                  style={{
                    color: palette.chipText,
                    fontSize: 7.5,
                    fontWeight: 'bold',
                  }}
                />
              </FlexWidget>
            ) : null}
          </FlexWidget>

          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
            <TextWidget
              text={`${currentStreak}d · ${dueText}`}
              allowFontScaling={false}
              style={{
                color: palette.textMuted,
                fontSize: 8.5,
                fontWeight: 'bold',
                marginRight: 6,
              }}
            />
            <FlexWidget
              clickAction="TOGGLE_WIDGET_THEME"
              accessibilityLabel="Cambiar tema del widget"
            >
              <FlexWidget
                style={{
                  width: 22,
                  height: 20,
                  backgroundColor: palette.themeBtnBg,
                  borderColor: palette.themeBtnBorder,
                  borderWidth: 1,
                  borderRadius: 6,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <SvgWidget svg={themeSvg} style={{ width: 11, height: 11 }} />
              </FlexWidget>
            </FlexWidget>
          </FlexWidget>
        </FlexWidget>
      ) : null}

      <FlexWidget
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: 'match_parent',
          flexGap: 6,
        }}
      >
        {/* 1. Sprint 3 min */}
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'flashlens://srs/review?mode=SPRINT_3M' }}
          style={{ flex: 1 }}
        >
          <FlexWidget
            style={{
              width: 'match_parent',
              height: showHeader ? 38 : 42,
              flexDirection: 'row',
              backgroundColor: '#E8B400',
              borderRadius: 12,
              paddingHorizontal: 6,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <SvgWidget
              svg={boltSvg('#1C1B1B')}
              style={{ width: 13, height: 13, marginRight: 4 }}
            />
            <TextWidget
              text={isNarrow ? 'Sprint' : 'Sprint 3m'}
              maxLines={1}
              truncate="END"
              allowFontScaling={false}
              style={{
                color: '#1C1B1B',
                fontSize: isNarrow ? 9.5 : 10.5,
                fontWeight: 'bold',
              }}
            />
          </FlexWidget>
        </FlexWidget>

        {/* 2. Lens Camera */}
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'flashlens://lens' }}
          style={{ flex: 1 }}
        >
          <FlexWidget
            style={{
              width: 'match_parent',
              height: showHeader ? 38 : 42,
              flexDirection: 'row',
              backgroundColor: palette.secondaryBtnBg,
              borderColor: palette.secondaryBtnBorder,
              borderWidth: 1,
              borderRadius: 12,
              paddingHorizontal: 6,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <SvgWidget
              svg={cameraSvg(palette.secondaryBtnText as string)}
              style={{ width: 13, height: 13, marginRight: 4 }}
            />
            <TextWidget
              text="Lens"
              maxLines={1}
              truncate="END"
              allowFontScaling={false}
              style={{
                color: palette.secondaryBtnText,
                fontSize: isNarrow ? 9.5 : 10.5,
                fontWeight: 'bold',
              }}
            />
          </FlexWidget>
        </FlexWidget>

        {/* 3. Lote SM-2 */}
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'flashlens://srs/review?mode=DUE' }}
          style={{ flex: 1 }}
        >
          <FlexWidget
            style={{
              width: 'match_parent',
              height: showHeader ? 38 : 42,
              flexDirection: 'row',
              backgroundColor: palette.dueBtnBg,
              borderColor: palette.dueBtnBorder,
              borderWidth: 1,
              borderRadius: 12,
              paddingHorizontal: 6,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <SvgWidget
              svg={layersSvg(palette.dueBtnText as string)}
              style={{ width: 13, height: 13, marginRight: 4 }}
            />
            <TextWidget
              text={sm2Label}
              maxLines={1}
              truncate="END"
              allowFontScaling={false}
              style={{
                color: palette.dueBtnText,
                fontSize: isNarrow ? 9 : 10,
                fontWeight: 'bold',
              }}
            />
          </FlexWidget>
        </FlexWidget>

        {!showHeader ? (
          <FlexWidget
            clickAction="TOGGLE_WIDGET_THEME"
            accessibilityLabel="Cambiar tema del widget"
          >
            <FlexWidget
              style={{
                width: 30,
                height: 42,
                backgroundColor: palette.themeBtnBg,
                borderColor: palette.themeBtnBorder,
                borderWidth: 1,
                borderRadius: 10,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <SvgWidget svg={themeSvg} style={{ width: 12, height: 12 }} />
            </FlexWidget>
          </FlexWidget>
        ) : null}
      </FlexWidget>
    </FlexWidget>
  );
};

export function buildQuickLauncherWidgetPair(
  props: Omit<QuickLauncherWidgetProps, 'theme'>,
  themeMode: WidgetThemeMode = 'AUTO'
) {
  const lightEl = (
    <QuickLauncherWidget {...props} theme="light" themeMode={themeMode} />
  );
  const darkEl = (
    <QuickLauncherWidget {...props} theme="dark" themeMode={themeMode} />
  );

  if (themeMode === 'LIGHT') {
    return { light: lightEl, dark: lightEl };
  }
  if (themeMode === 'DARK') {
    return { light: darkEl, dark: darkEl };
  }
  return { light: lightEl, dark: darkEl };
}
