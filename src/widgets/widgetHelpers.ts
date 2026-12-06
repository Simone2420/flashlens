"use no memo";
import { NativeModules, Platform } from 'react-native';
import { INITIAL_FLASHCARDS } from '../data/mockData';
import { Flashcard, ReviewRating } from '../types';
import type { WidgetDeckMode } from './HardVocabularyWidget';

export type WidgetThemeMode = 'AUTO' | 'LIGHT' | 'DARK';

export const WIDGET_SHARED_DATA_KEY = '@flashlens_widget_shared_data';
export const WIDGET_HARD_INDEX_KEY = '@flashlens_widget_hard_index';
export const WIDGET_DECK_MODE_KEY = '@flashlens_widget_deck_mode';
export const WIDGET_THEME_MODE_KEY = '@flashlens_widget_theme_mode';
export const WIDGET_ACTIVE_USER_KEY = '@flashlens_widget_active_user_id';
export const WIDGET_FLIPPED_KEY = '@flashlens_widget_flipped';
export const WIDGET_FEEDBACK_KEY = '@flashlens_widget_feedback';
export const WIDGET_PENDING_REVIEWS_KEY = '@flashlens_widget_pending_reviews';

export interface PendingWidgetReview {
  userId: string;
  cardId: string;
  rating: ReviewRating;
  xpDelta: number;
  practicedDate: string;
  timestamp: string;
}

export function isWidgetSessionActive(
  state?: {
    isLoggedIn?: boolean;
    isOnboarded?: boolean;
    profile?: { id?: string } | null;
  } | null
): boolean {
  return Boolean(state?.isLoggedIn && state?.isOnboarded && state?.profile?.id);
}

export const DEFAULT_WIDGET_CARD: Flashcard = {
  id: 'w-default',
  targetWord: 'Piece of cake',
  nativeTranslation: 'Pan comido / Muy fácil',
  contextSentence: "Don't worry about the test, it is a piece of cake!",
  partOfSpeech: 'IDIOM',
  conceptCategory: 'IDIOM_EXPRESSION',
  primaryTranslation: 'Pan comido',
  acceptedTranslations: ['pan comido', 'muy facil'],
  cardType: 'ABSTRACT',
  minInputLength: 4,
  displayTranslation: 'Pan comido',
  facilitatedPhonetics: 'piis ov keik',
  phoneticScript: '/piːs əv keɪk/',
  imageUrl: '',
  imageSource: 'PRESET',
  createdVia: 'MANUAL',
  createdAt: '2026-01-01T00:00:00.000Z',
  repetitionNumber: 0,
  easeFactor: 2.5,
  intervalDays: 0,
  nextReviewAt: '2026-01-01T00:00:00.000Z',
};

export function cycleWidgetThemeMode(current: WidgetThemeMode): WidgetThemeMode {
  if (current === 'AUTO') return 'LIGHT';
  if (current === 'LIGHT') return 'DARK';
  return 'AUTO';
}

export function getLocalDateStr(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getYesterdayDateStr(now: Date = new Date()): string {
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  return getLocalDateStr(yesterday);
}

export function formatLocalClockTime(timestampMs: number): string | null {
  if (!timestampMs || timestampMs <= Date.now()) {
    return null;
  }
  const d = new Date(timestampMs);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function getNextLocalMidnightMs(): number {
  const d = new Date();
  d.setHours(24, 0, 5, 0);
  return d.getTime();
}

export function buildSafeWidgetThumbnail(url?: string | null): string | null {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('content://') ||
    lower.startsWith('ph://')
  ) {
    return null;
  }

  if (lower.startsWith('data:image') || lower.startsWith('file://')) {
    return trimmed;
  }

  if (lower.includes('pollinations.ai')) {
    return trimmed
      .replace(/([?&])width=\d+/i, '$1width=256')
      .replace(/([?&])height=\d+/i, '$1height=256');
  }

  if (lower.includes('res.cloudinary.com') && trimmed.includes('/upload/')) {
    if (trimmed.includes('w_160,h_160')) return trimmed;
    return trimmed.replace('/upload/', '/upload/w_160,h_160,c_fill,q_auto,f_jpg/');
  }

  if (lower.includes('images.unsplash.com')) {
    const base = trimmed.split('?')[0];
    return `${base}?auto=format&fit=crop&w=200&q=75`;
  }

  if (lower.startsWith('https://') || lower.startsWith('http://')) {
    return trimmed;
  }

  return null;
}

export async function resolveCachedWidgetThumbnail(
  url?: string | null
): Promise<string | null> {
  const normalized = buildSafeWidgetThumbnail(url);
  if (!normalized) return null;

  if (
    normalized.startsWith('file://') ||
    normalized.startsWith('data:image')
  ) {
    return normalized;
  }

  if (Platform.OS === 'android') {
    const helper = NativeModules.FlashLensWidgetHelper;
    if (helper?.resolveThumbnail) {
      try {
        const cachedLocalUri = await helper.resolveThumbnail(normalized);
        if (typeof cachedLocalUri === 'string' && cachedLocalUri.length > 0) {
          return cachedLocalUri;
        }
      } catch {}
    }
  }

  return normalized;
}

export function getDeckBuckets(
  cards: Flashcard[] | null | undefined,
  now: Date = new Date(),
  allowFallbackMock: boolean = false
) {
  const allCards =
    cards && cards.length > 0
      ? cards
      : allowFallbackMock
      ? INITIAL_FLASHCARDS
      : [];
  const dueCards = allCards.filter((c) => {
    if (!c.nextReviewAt) return true;
    const t = new Date(c.nextReviewAt).getTime();
    return Number.isNaN(t) || t <= now.getTime();
  });
  const hardCards = allCards.filter(
    (c) => c.lastRating === 'HARD' || c.lastRating === 'AGAIN'
  );
  const favoriteCards = allCards.filter((c) => Boolean(c.isFavorite));

  return { allCards, dueCards, hardCards, favoriteCards };
}

export function cycleDeckMode(
  currentMode: WidgetDeckMode,
  buckets: ReturnType<typeof getDeckBuckets>
): WidgetDeckMode {
  const order: WidgetDeckMode[] = ['DUE', 'HARD', 'FAVORITES', 'ALL'];
  const startIdx = order.indexOf(currentMode);
  for (let offset = 1; offset <= order.length; offset++) {
    const candidate = order[(startIdx + offset) % order.length];
    if (candidate === 'DUE' && buckets.dueCards.length > 0) return 'DUE';
    if (candidate === 'HARD' && buckets.hardCards.length > 0) return 'HARD';
    if (candidate === 'FAVORITES' && buckets.favoriteCards.length > 0) return 'FAVORITES';
    if (candidate === 'ALL') return 'ALL';
  }
  return 'ALL';
}

export function resolveEffectiveDeck(
  requestedMode: WidgetDeckMode,
  buckets: ReturnType<typeof getDeckBuckets>
): { effectiveMode: WidgetDeckMode; targetDeck: Flashcard[] } {
  if (requestedMode === 'DUE' && buckets.dueCards.length > 0) {
    return { effectiveMode: 'DUE', targetDeck: buckets.dueCards };
  }
  if (requestedMode === 'HARD' && buckets.hardCards.length > 0) {
    return { effectiveMode: 'HARD', targetDeck: buckets.hardCards };
  }
  if (requestedMode === 'FAVORITES' && buckets.favoriteCards.length > 0) {
    return { effectiveMode: 'FAVORITES', targetDeck: buckets.favoriteCards };
  }

  if (buckets.dueCards.length > 0 && requestedMode !== 'ALL') {
    return { effectiveMode: 'DUE', targetDeck: buckets.dueCards };
  }
  if (buckets.hardCards.length > 0 && requestedMode !== 'ALL') {
    return { effectiveMode: 'HARD', targetDeck: buckets.hardCards };
  }
  if (buckets.favoriteCards.length > 0 && requestedMode !== 'ALL') {
    return { effectiveMode: 'FAVORITES', targetDeck: buckets.favoriteCards };
  }

  return { effectiveMode: 'ALL', targetDeck: buckets.allCards };
}
