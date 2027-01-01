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
  alertSvg,
  boltSvg,
  bookOpenSvg,
  checkSvg,
  contrastSvg,
  flameSvg,
  heartSvg,
  lockSvg,
  moonSvg,
  sunSvg,
  trophySvg,
} from './widgetIcons';

export interface StreakMasterWidgetProps {
  currentStreak: number;
  hasPracticedToday: boolean;
  livesCount: number;
  maxLives?: number;
  nextRegenTimeLabel?: string | null;
  dailyXp: number;
  dailyGoalXp?: number;
  dueCardsCount?: number;
  learningPace?: string;
  careerTrack?: string;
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
    livesSafeBg: ColorProp;
    livesSafeBorder: ColorProp;
    livesSafeText: ColorProp;
    livesDangerBg: ColorProp;
    livesDangerBorder: ColorProp;
    livesDangerText: ColorProp;
    heartColor: ColorProp;
    progressTrack: ColorProp;
    dueBg: ColorProp;
    dueBorder: ColorProp;
    dueText: ColorProp;
    statusGoalBg: ColorProp;
    statusGoalBorder: ColorProp;
    statusGoalText: ColorProp;
    statusSafeBg: ColorProp;
    statusSafeBorder: ColorProp;
    statusSafeText: ColorProp;
    statusDangerBg: ColorProp;
    statusDangerBorder: ColorProp;
    statusDangerText: ColorProp;
    statusStartBg: ColorProp;
    statusStartBorder: ColorProp;
    statusStartText: ColorProp;
    heroGoalColor: ColorProp;
    heroFlameColor: ColorProp;
    heroAlertColor: ColorProp;
    heroBoltColor: ColorProp;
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
    livesSafeBg: '#FFF1F2',
    livesSafeBorder: '#FECDD3',
    livesSafeText: '#E11D48',
    livesDangerBg: '#FEE2E2',
    livesDangerBorder: '#FCA5A5',
    livesDangerText: '#DC2626',
    heartColor: '#E11D48',
    progressTrack: '#E2E8F0',
    dueBg: '#EFF6FF',
    dueBorder: '#BFDBFE',
    dueText: '#1D4ED8',
    statusGoalBg: '#D1FAE5',
    statusGoalBorder: '#6EE7B7',
    statusGoalText: '#047857',
    statusSafeBg: '#ECFDF5',
    statusSafeBorder: '#86EFAC',
    statusSafeText: '#15803D',
    statusDangerBg: '#FEE2E2',
    statusDangerBorder: '#FCA5A5',
    statusDangerText: '#DC2626',
    statusStartBg: '#FEF3C7',
    statusStartBorder: '#FCD34D',
    statusStartText: '#B45309',
    heroGoalColor: '#059669',
    heroFlameColor: '#EA580C',
    heroAlertColor: '#DC2626',
    heroBoltColor: '#D97706',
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
    livesSafeBg: '#2D1418',
    livesSafeBorder: '#7F1D1D',
    livesSafeText: '#FDA4AF',
    livesDangerBg: '#3B1116',
    livesDangerBorder: '#991B1B',
    livesDangerText: '#FCA5A5',
    heartColor: '#FB7185',
    progressTrack: '#2B303A',
    dueBg: '#152238',
    dueBorder: '#1E40AF',
    dueText: '#93C5FD',
    statusGoalBg: '#063726',
    statusGoalBorder: '#059669',
    statusGoalText: '#34D399',
    statusSafeBg: '#0F291A',
    statusSafeBorder: '#166534',
    statusSafeText: '#4ADE80',
    statusDangerBg: '#2D1418',
    statusDangerBorder: '#7F1D1D',
    statusDangerText: '#FCA5A5',
    statusStartBg: '#2B200D',
    statusStartBorder: '#92400E',
    statusStartText: '#FCD34D',
    heroGoalColor: '#34D399',
    heroFlameColor: '#FB923C',
    heroAlertColor: '#F87171',
    heroBoltColor: '#FBBF24',
    themeBtnBg: '#1F242D',
    themeBtnBorder: '#334155',
    themeIconColor: '#CBD5E1',
  },
};

export const StreakMasterWidget: React.FC<StreakMasterWidgetProps> = ({
  currentStreak = 0,
  hasPracticedToday = false,
  livesCount = 5,
  maxLives = 5,
  nextRegenTimeLabel = null,
  dailyXp = 0,
  dailyGoalXp = 50,
  dueCardsCount = 0,
  learningPace,
  careerTrack,
  isAuthenticated = true,
  theme = 'light',
  themeMode = 'AUTO',
  widgetWidth = 150,
  widgetHeight = 140,
}) => {
  const palette = PALETTES[theme];
  const safeWidth = widgetWidth && widgetWidth > 0 ? widgetWidth : 150;
  const safeHeight = widgetHeight && widgetHeight > 0 ? widgetHeight : 140;
  const safeLives = Math.max(0, Math.min(maxLives, livesCount));
  const isRecovering = safeLives < maxLives && Boolean(nextRegenTimeLabel);
  const livesText = isRecovering
    ? `${safeLives}/${maxLives} · ${nextRegenTimeLabel}`
    : `${safeLives}/${maxLives}`;

  const goal = Math.max(10, dailyGoalXp || 50);
  const ratio = Math.max(0, Math.min(1, dailyXp / goal));
  const fillSteps = ratio === 0 ? 0 : Math.max(8, Math.round(ratio * 100));
  const emptySteps = 100 - fillSteps;

  const isWideLayout = safeWidth >= 200;
  const isTallLayout = safeHeight >= 150;
  const batchLimit = getBatchLimitForPace(learningPace);
  const isAntiAvalanche = dueCardsCount > 50;
  const trackBadge = careerTrack ? TRACK_SHORT_LABEL[careerTrack] || null : null;

  let heroSvgStr = boltSvg(palette.heroBoltColor as string);
  let statusIconStr = boltSvg(palette.statusStartText as string);
  let statusText = 'Empieza hoy';
  let statusBg = palette.statusStartBg;
  let statusBorder = palette.statusStartBorder;
  let statusColor = palette.statusStartText;

  if (hasPracticedToday && dailyXp >= goal) {
    heroSvgStr = trophySvg(palette.heroGoalColor as string);
    statusIconStr = checkSvg(palette.statusGoalText as string);
    statusText = 'Meta cumplida';
    statusBg = palette.statusGoalBg;
    statusBorder = palette.statusGoalBorder;
    statusColor = palette.statusGoalText;
  } else if (hasPracticedToday) {
    heroSvgStr = flameSvg(palette.heroFlameColor as string);
    statusIconStr = checkSvg(palette.statusSafeText as string);
    statusText = 'Racha activa';
    statusBg = palette.statusSafeBg;
    statusBorder = palette.statusSafeBorder;
    statusColor = palette.statusSafeText;
  } else if (currentStreak > 0) {
    heroSvgStr = alertSvg(palette.heroAlertColor as string);
    statusIconStr = alertSvg(palette.statusDangerText as string);
    statusText = 'Salva tu racha';
    statusBg = palette.statusDangerBg;
    statusBorder = palette.statusDangerBorder;
    statusColor = palette.statusDangerText;
  }

  const themeSvg =
    themeMode === 'LIGHT'
      ? sunSvg(palette.themeIconColor)
      : themeMode === 'DARK'
      ? moonSvg(palette.themeIconColor)
      : contrastSvg(palette.themeIconColor);

  if (!isAuthenticated) {
    return (
      <FlexWidget
        clickAction="OPEN_APP"
        style={{
          height: 'match_parent',
          width: 'match_parent',
        }}
      >
        <FlexWidget
          style={{
            height: 'match_parent',
            width: 'match_parent',
            backgroundColor: palette.bg,
            borderRadius: 20,
            paddingHorizontal: 12,
            paddingVertical: 12,
            flexDirection: 'column',
            justifyContent: 'space-between',
            alignItems: 'center',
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
                svg={boltSvg(palette.brand as string)}
                style={{ width: 12, height: 12 }}
              />
              {isWideLayout ? (
                <TextWidget
                  text="FLASHLENS"
                  allowFontScaling={false}
                  style={{
                    color: palette.brand,
                    fontSize: 9.5,
                    fontWeight: 'bold',
                    marginLeft: 3,
                  }}
                />
              ) : null}
            </FlexWidget>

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

          <FlexWidget
            style={{
              flex: 1,
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              width: 'match_parent',
            }}
          >
            <SvgWidget
              svg={lockSvg(palette.brand as string)}
              style={{ width: 24, height: 24, marginBottom: 4 }}
            />
            <TextWidget
              text="Sin sesión"
              allowFontScaling={false}
              style={{
                color: palette.textPrimary,
                fontSize: 13.5,
                fontWeight: 'bold',
              }}
            />
            <TextWidget
              text="Tu racha y meta"
              allowFontScaling={false}
              style={{
                color: palette.textMuted,
                fontSize: 9.5,
                marginTop: 2,
              }}
            />
          </FlexWidget>

          <FlexWidget
            style={{
              backgroundColor: '#E8B400',
              paddingHorizontal: 14,
              paddingVertical: 5,
              borderRadius: 8,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <TextWidget
              text="Entrar"
              allowFontScaling={false}
              style={{
                color: '#1C1B1B',
                fontSize: 9.5,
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
      clickAction="OPEN_APP"
      style={{
        height: 'match_parent',
        width: 'match_parent',
      }}
    >
      <FlexWidget
        style={{
          height: 'match_parent',
          width: 'match_parent',
          backgroundColor: palette.bg,
          borderRadius: 20,
          paddingHorizontal: 12,
          paddingVertical: 12,
          flexDirection: 'column',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderColor: palette.border,
          borderWidth: 1,
        }}
      >
        {/* Encabezado: Marca + Selector de Tema + Vidas */}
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
              svg={boltSvg(palette.brand as string)}
              style={{ width: 12, height: 12 }}
            />
            {isWideLayout ? (
              <TextWidget
                text="FLASHLENS"
                allowFontScaling={false}
                style={{
                  color: palette.brand,
                  fontSize: 9.5,
                  fontWeight: 'bold',
                  marginLeft: 3,
                }}
              />
            ) : null}
            <FlexWidget
              clickAction="TOGGLE_WIDGET_THEME"
              accessibilityLabel="Cambiar tema del widget"
              style={{ marginLeft: 5 }}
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
                <SvgWidget
                  svg={themeSvg}
                  style={{ width: 11, height: 11 }}
                />
              </FlexWidget>
            </FlexWidget>
          </FlexWidget>

          <FlexWidget clickAction="REFRESH_WIDGET">
            <FlexWidget
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor:
                  safeLives > 1 ? palette.livesSafeBg : palette.livesDangerBg,
                paddingHorizontal: 6,
                paddingVertical: 2,
                borderRadius: 6,
                borderColor:
                  safeLives > 1
                    ? palette.livesSafeBorder
                    : palette.livesDangerBorder,
                borderWidth: 1,
              }}
            >
              <SvgWidget
                svg={heartSvg(palette.heartColor as string, true)}
                style={{ width: 9.5, height: 9.5, marginRight: 3 }}
              />
              <TextWidget
                text={livesText}
                allowFontScaling={false}
                style={{
                  color:
                    safeLives > 1 ? palette.livesSafeText : palette.livesDangerText,
                  fontSize: isRecovering ? 8 : 9,
                  fontWeight: 'bold',
                }}
              />
            </FlexWidget>
          </FlexWidget>
        </FlexWidget>

        {/* Centro Hero: Icono Vectorial, Días de Racha, Meta XP y Barra */}
        <FlexWidget
          style={{
            flex: 1,
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            width: 'match_parent',
          }}
        >
          <SvgWidget
            svg={heroSvgStr}
            style={{ width: 26, height: 26, marginBottom: 2 }}
          />
          <TextWidget
            text={`${currentStreak} ${currentStreak === 1 ? 'DÍA' : 'DÍAS'}`}
            allowFontScaling={false}
            style={{
              color: palette.textPrimary,
              fontSize: 15,
              fontWeight: 'bold',
            }}
          />
          <TextWidget
            text={
              isAntiAvalanche
                ? `${dailyXp}/${goal} XP · Lote ${batchLimit}`
                : `${dailyXp} / ${goal} XP · Lote ${batchLimit}`
            }
            allowFontScaling={false}
            style={{
              color: isAntiAvalanche ? palette.heroAlertColor : palette.textMuted,
              fontSize: 8.5,
              fontWeight: 'bold',
              marginTop: 1,
            }}
          />
          {trackBadge ? (
            <FlexWidget
              style={{
                backgroundColor: palette.themeBtnBg,
                borderColor: palette.themeBtnBorder,
                borderWidth: 1,
                paddingHorizontal: 5,
                paddingVertical: 1,
                borderRadius: 4,
                marginTop: 3,
              }}
            >
              <TextWidget
                text={trackBadge}
                allowFontScaling={false}
                style={{
                  color: palette.brand,
                  fontSize: 7,
                  fontWeight: 'bold',
                }}
              />
            </FlexWidget>
          ) : null}

          {/* Barra de progreso visual */}
          <FlexWidget
            style={{
              flexDirection: 'row',
              width: 'match_parent',
              height: 6,
              backgroundColor: palette.progressTrack,
              borderRadius: 4,
              marginTop: 5,
              marginHorizontal: 4,
              overflow: 'hidden',
            }}
          >
            {fillSteps > 0 ? (
              <FlexWidget
                style={{
                  flex: fillSteps,
                  height: 6,
                  backgroundColor: dailyXp >= goal ? '#10B981' : '#E8B400',
                }}
              />
            ) : null}
            {emptySteps > 0 ? (
              <FlexWidget
                style={{
                  flex: emptySteps,
                  height: 6,
                }}
              />
            ) : null}
          </FlexWidget>
        </FlexWidget>

        {/* Pie: Tarjetas pendientes + Estado dinámico de Racha */}
        <FlexWidget
          style={{
            flexDirection: 'column',
            alignItems: 'center',
            width: 'match_parent',
          }}
        >
          {dueCardsCount > 0 && isTallLayout ? (
            <FlexWidget
              clickAction="OPEN_URI"
              clickActionData={{ uri: 'flashlens://srs/review?mode=DUE' }}
              style={{ marginBottom: 4 }}
            >
              <FlexWidget
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: isAntiAvalanche
                    ? palette.statusDangerBg
                    : palette.dueBg,
                  borderColor: isAntiAvalanche
                    ? palette.statusDangerBorder
                    : palette.dueBorder,
                  borderWidth: 1,
                  paddingHorizontal: 6,
                  paddingVertical: 2,
                  borderRadius: 6,
                }}
              >
                <SvgWidget
                  svg={
                    isAntiAvalanche
                      ? alertSvg(palette.statusDangerText as string)
                      : bookOpenSvg(palette.dueText as string)
                  }
                  style={{ width: 9.5, height: 9.5, marginRight: 4 }}
                />
                <TextWidget
                  text={
                    isAntiAvalanche
                      ? `50+ hoy · Lote ${batchLimit}`
                      : `${dueCardsCount} por repasar`
                  }
                  allowFontScaling={false}
                  style={{
                    color: isAntiAvalanche
                      ? palette.statusDangerText
                      : palette.dueText,
                    fontSize: 8,
                    fontWeight: 'bold',
                  }}
                />
              </FlexWidget>
            </FlexWidget>
          ) : isTallLayout ? (
            <FlexWidget
              clickAction="OPEN_URI"
              clickActionData={{ uri: 'flashlens://srs/review?mode=SPRINT_3M' }}
              style={{ marginBottom: 4 }}
            >
              <FlexWidget
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: palette.statusStartBg,
                  borderColor: palette.statusStartBorder,
                  borderWidth: 1,
                  paddingHorizontal: 6,
                  paddingVertical: 2,
                  borderRadius: 6,
                }}
              >
                <SvgWidget
                  svg={boltSvg(palette.statusStartText as string)}
                  style={{ width: 9.5, height: 9.5, marginRight: 3 }}
                />
                <TextWidget
                  text="Sprint 3 min"
                  allowFontScaling={false}
                  style={{
                    color: palette.statusStartText,
                    fontSize: 8,
                    fontWeight: 'bold',
                  }}
                />
              </FlexWidget>
            </FlexWidget>
          ) : null}

          <FlexWidget
            style={{
              flexDirection: 'row',
              backgroundColor: statusBg,
              borderColor: statusBorder,
              borderWidth: 1,
              paddingHorizontal: 7,
              paddingVertical: 3.5,
              borderRadius: 8,
              width: 'wrap_content',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <SvgWidget
              svg={statusIconStr}
              style={{ width: 10, height: 10, marginRight: 4 }}
            />
            <TextWidget
              text={statusText}
              allowFontScaling={false}
              style={{
                color: statusColor,
                fontSize: 8.5,
                fontWeight: 'bold',
                textAlign: 'center',
              }}
            />
          </FlexWidget>
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
};

export function buildStreakMasterWidgetPair(
  props: Omit<StreakMasterWidgetProps, 'theme'>,
  themeMode: WidgetThemeMode = 'AUTO'
) {
  const lightEl = (
    <StreakMasterWidget {...props} theme="light" themeMode={themeMode} />
  );
  const darkEl = (
    <StreakMasterWidget {...props} theme="dark" themeMode={themeMode} />
  );

  if (themeMode === 'LIGHT') {
    return { light: lightEl, dark: lightEl };
  }
  if (themeMode === 'DARK') {
    return { light: darkEl, dark: darkEl };
  }
  return { light: lightEl, dark: darkEl };
}
