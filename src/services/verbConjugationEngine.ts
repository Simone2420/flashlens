import type { Flashcard } from '../types';

export interface VerbFormsInput {
  base?: string;
  past?: string;
  participle?: string;
}

export interface ConjugationRow {
  tense: string;
  formula: string;
  exampleEn: string;
  exampleEs: string;
}

export interface VerbConjugationTable {
  base: string;
  past: string;
  participle: string;
  thirdPerson: string;
  gerund: string;
  isIrregular: boolean;
  rows: ConjugationRow[];
}

export interface VerbQuizQuestion {
  id: string;
  cardId: string;
  base: string;
  past: string;
  participle: string;
  translation: string;
  targetSlot: 'past' | 'participle';
  correctAnswer: string;
  options: string[];
  isIrregular: boolean;
}

const VOWELS = new Set(['a', 'e', 'i', 'o', 'u']);
const SHORT_CVC_DOUBLE_EXCEPTIONS = new Set([
  'open',
  'listen',
  'visit',
  'happen',
  'enter',
  'offer',
  'order',
  'remember',
  'deliver',
  'develop',
  'cover',
  'follow',
  'allow',
  'enjoy',
  'play',
  'stay',
  'fix',
  'mix',
  'box',
]);

export function normalizeBaseVerb(raw: string): string {
  const cleaned = (raw || '')
    .replace(/\([^)]*\)/g, '')
    .trim()
    .replace(/^to\s+/i, '')
    .trim();
  return cleaned.split(/\s+/)[0]?.toLowerCase() || cleaned.toLowerCase();
}

export function buildThirdPersonSingular(base: string): string {
  const v = normalizeBaseVerb(base);
  if (!v) return '';
  if (v === 'be') return 'is';
  if (v === 'have') return 'has';
  if (v === 'do') return 'does';
  if (v === 'go') return 'goes';
  if (/(s|sh|ch|x|z|o)$/i.test(v)) return `${v}es`;
  if (v.length >= 2 && v.endsWith('y') && !VOWELS.has(v[v.length - 2])) {
    return `${v.slice(0, -1)}ies`;
  }
  return `${v}s`;
}

export function buildGerund(base: string): string {
  const v = normalizeBaseVerb(base);
  if (!v) return '';
  if (v === 'be') return 'being';
  if (v === 'see') return 'seeing';
  if (v.endsWith('ie')) return `${v.slice(0, -2)}ying`;
  if (v.endsWith('e') && !v.endsWith('ee') && !v.endsWith('oe') && !v.endsWith('ye')) {
    return `${v.slice(0, -1)}ing`;
  }
  if (
    v.length >= 3 &&
    v.length <= 4 &&
    !SHORT_CVC_DOUBLE_EXCEPTIONS.has(v) &&
    !VOWELS.has(v[v.length - 1]) &&
    VOWELS.has(v[v.length - 2]) &&
    !VOWELS.has(v[v.length - 3]) &&
    !['w', 'x', 'y'].includes(v[v.length - 1])
  ) {
    return `${v}${v[v.length - 1]}ing`;
  }
  return `${v}ing`;
}

export function buildRegularPast(base: string): string {
  const v = normalizeBaseVerb(base);
  if (!v) return '';
  if (v.endsWith('e')) return `${v}d`;
  if (v.length >= 2 && v.endsWith('y') && !VOWELS.has(v[v.length - 2])) {
    return `${v.slice(0, -1)}ied`;
  }
  if (
    v.length >= 3 &&
    v.length <= 4 &&
    !SHORT_CVC_DOUBLE_EXCEPTIONS.has(v) &&
    !VOWELS.has(v[v.length - 1]) &&
    VOWELS.has(v[v.length - 2]) &&
    !VOWELS.has(v[v.length - 3]) &&
    !['w', 'x', 'y'].includes(v[v.length - 1])
  ) {
    return `${v}${v[v.length - 1]}ed`;
  }
  return `${v}ed`;
}

export function buildConjugationTable(
  verbForms?: VerbFormsInput | null,
  fallbackWord?: string
): VerbConjugationTable {
  const base = normalizeBaseVerb(verbForms?.base || fallbackWord || '');
  const regularPast = buildRegularPast(base);
  const past = (verbForms?.past || regularPast).trim().toLowerCase();
  const participle = (verbForms?.participle || past || regularPast).trim().toLowerCase();
  const thirdPerson = buildThirdPersonSingular(base);
  const gerund = buildGerund(base);
  const isIrregular = Boolean(base) && (past !== regularPast || participle !== regularPast);

  const presentSimpleEn =
    base === 'be'
      ? 'I am ready. / She is ready.'
      : `I ${base} every day. / She ${thirdPerson} every day.`;
  const presentSimpleEs = 'Acciones habituales o rutinas diarias.';

  const presentContEn = `I am ${gerund} right now. / They are ${gerund}.`;
  const presentContEs = 'Acción ocurriendo en este momento.';

  const pastSimpleEn =
    base === 'be' ? 'I was there yesterday. / They were ready.' : `I ${past} yesterday.`;
  const pastSimpleEs = 'Acción terminada en el pasado.';

  const futureWillEn = `I will ${base} tomorrow.`;
  const futureWillEs = 'Decisión rápida o predicción futura.';

  const futureGoingToEn = `I am going to ${base} later.`;
  const futureGoingToEs = 'Plan o intención ya decidida.';

  const presentPerfectEn = `I have ${participle} before. / She has ${participle}.`;
  const presentPerfectEs = 'Experiencia o acción conectada al presente.';

  return {
    base,
    past,
    participle,
    thirdPerson,
    gerund,
    isIrregular,
    rows: [
      {
        tense: 'Present Simple',
        formula: base === 'be' ? 'am / is / are' : `I/You/We/They ${base} · He/She/It ${thirdPerson}`,
        exampleEn: presentSimpleEn,
        exampleEs: presentSimpleEs,
      },
      {
        tense: 'Present Continuous',
        formula: `am / is / are + ${gerund}`,
        exampleEn: presentContEn,
        exampleEs: presentContEs,
      },
      {
        tense: 'Past Simple (V2)',
        formula: base === 'be' ? 'was / were' : `Sujeto + ${past}`,
        exampleEn: pastSimpleEn,
        exampleEs: pastSimpleEs,
      },
      {
        tense: 'Future (Will)',
        formula: `will + ${base}`,
        exampleEn: futureWillEn,
        exampleEs: futureWillEs,
      },
      {
        tense: 'Future (Going to)',
        formula: `am / is / are going to + ${base}`,
        exampleEn: futureGoingToEn,
        exampleEs: futureGoingToEs,
      },
      {
        tense: 'Present Perfect (V3)',
        formula: `have / has + ${participle}`,
        exampleEn: presentPerfectEn,
        exampleEs: presentPerfectEs,
      },
    ],
  };
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getCompleteVerbCards(cards: Flashcard[]): Flashcard[] {
  return cards.filter((c) => {
    const vf = c.verbForms;
    return Boolean(vf?.base?.trim() && vf?.past?.trim() && vf?.participle?.trim());
  });
}

function buildOverRegularizedDistractors(base: string, correct: string): string[] {
  const candidates: string[] = [];
  const naiveEd = `${base}ed`;
  const naiveD = `${base}d`;
  const smartReg = buildRegularPast(base);

  if (smartReg !== correct) candidates.push(smartReg);
  if (naiveEd !== correct && naiveEd !== smartReg) candidates.push(naiveEd);
  if (naiveD !== correct && base.endsWith('e') && naiveD !== smartReg) candidates.push(naiveD);
  if (!base.endsWith('en') && `${base}en` !== correct) candidates.push(`${base}en`);
  if (`${base}n` !== correct && base.endsWith('e')) candidates.push(`${base}n`);
  return candidates;
}

export function buildVerbQuizSession(cards: Flashcard[], count = 8): VerbQuizQuestion[] {
  const eligible = getCompleteVerbCards(cards);
  if (eligible.length < 4) return [];

  const decorated = eligible.map((card) => {
    const base = normalizeBaseVerb(card.verbForms?.base || card.targetWord);
    const past = (card.verbForms?.past || '').trim().toLowerCase();
    const participle = (card.verbForms?.participle || '').trim().toLowerCase();
    const reg = buildRegularPast(base);
    const isIrregular = past !== reg || participle !== reg;
    return { card, base, past, participle, isIrregular };
  });

  const irregulars = shuffle(decorated.filter((d) => d.isIrregular));
  const regulars = shuffle(decorated.filter((d) => !d.isIrregular));
  const orderedPool = [...irregulars, ...regulars].slice(0, Math.min(count, decorated.length));

  const otherFormsPool = decorated.flatMap((d) => [d.past, d.participle, d.base]);

  return orderedPool.map((item, idx) => {
    const targetSlot: 'past' | 'participle' = idx % 2 === 0 ? 'past' : 'participle';
    const correctAnswer = targetSlot === 'past' ? item.past : item.participle;
    const optionSet = new Set<string>([correctAnswer]);

    const overReg = buildOverRegularizedDistractors(item.base, correctAnswer);
    for (const d of shuffle(overReg)) {
      if (optionSet.size >= 3) break;
      if (d && d !== item.base) optionSet.add(d);
    }

    const otherSlotForm = targetSlot === 'past' ? item.participle : item.past;
    if (optionSet.size < 4 && otherSlotForm && otherSlotForm !== correctAnswer && item.isIrregular) {
      optionSet.add(otherSlotForm);
    }

    for (const f of shuffle(otherFormsPool)) {
      if (optionSet.size >= 4) break;
      if (f && f !== correctAnswer) optionSet.add(f);
    }

    return {
      id: `${item.card.id}_${targetSlot}`,
      cardId: item.card.id,
      base: item.base,
      past: item.past,
      participle: item.participle,
      translation: item.card.primaryTranslation || item.card.nativeTranslation || '',
      targetSlot,
      correctAnswer,
      options: shuffle(Array.from(optionSet)),
      isIrregular: item.isIrregular,
    };
  });
}
