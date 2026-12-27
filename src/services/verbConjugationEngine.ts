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

const PHRASAL_PARTICLES = new Set([
  'out',
  'of',
  'up',
  'down',
  'in',
  'on',
  'off',
  'away',
  'back',
  'over',
  'after',
  'for',
  'with',
  'into',
  'through',
  'along',
  'around',
  'by',
  'about',
  'across',
  'apart',
  'aside',
  'forward',
  'ahead',
  'round',
  'to',
  'at',
  'from',
  'under',
  'upon',
  'together',
]);

const NON_CONJUGATABLE_CATEGORIES = new Set([
  'GRAMMAR_RULE',
  'IDIOM_EXPRESSION',
  'CONVERSATIONAL_FILLER',
  'FALSE_FRIEND',
  'CONNECTOR_TRANSITION',
]);

const FIXED_EXPRESSIONS_BLOCKLIST = new Set([
  'used to',
  'be used to',
  'get used to',
  'there is',
  'there are',
  'going to',
  'ought to',
  'had better',
  'would rather',
  'could you',
  'would you',
  'do you mind',
  'i am',
  'i am on my way',
  'on my way',
  'break the ice',
  'piece of cake',
  'under the weather',
  'once in a blue moon',
  'so far so good',
  'by the way',
  'just in case',
]);

/**
 * Diccionario de verbos irregulares esenciales (A1–B2): base -> [V2 past, V3 participle]
 */
export const IRREGULAR_VERBS: Record<string, [string, string]> = {
  arise: ['arose', 'arisen'],
  awake: ['awoke', 'awoken'],
  be: ['was/were', 'been'],
  bear: ['bore', 'borne'],
  beat: ['beat', 'beaten'],
  become: ['became', 'become'],
  begin: ['began', 'begun'],
  bend: ['bent', 'bent'],
  bet: ['bet', 'bet'],
  bind: ['bound', 'bound'],
  bite: ['bit', 'bitten'],
  bleed: ['bled', 'bled'],
  blow: ['blew', 'blown'],
  break: ['broke', 'broken'],
  breed: ['bred', 'bred'],
  bring: ['brought', 'brought'],
  broadcast: ['broadcast', 'broadcast'],
  build: ['built', 'built'],
  burn: ['burnt', 'burnt'],
  burst: ['burst', 'burst'],
  buy: ['bought', 'bought'],
  cast: ['cast', 'cast'],
  catch: ['caught', 'caught'],
  choose: ['chose', 'chosen'],
  cling: ['clung', 'clung'],
  come: ['came', 'come'],
  cost: ['cost', 'cost'],
  creep: ['crept', 'crept'],
  cut: ['cut', 'cut'],
  deal: ['dealt', 'dealt'],
  dig: ['dug', 'dug'],
  do: ['did', 'done'],
  draw: ['drew', 'drawn'],
  dream: ['dreamt', 'dreamt'],
  drink: ['drank', 'drunk'],
  drive: ['drove', 'driven'],
  eat: ['ate', 'eaten'],
  fall: ['fell', 'fallen'],
  feed: ['fed', 'fed'],
  feel: ['felt', 'felt'],
  fight: ['fought', 'fought'],
  find: ['found', 'found'],
  flee: ['fled', 'fled'],
  fly: ['flew', 'flown'],
  forbid: ['forbade', 'forbidden'],
  forecast: ['forecast', 'forecast'],
  forget: ['forgot', 'forgotten'],
  forgive: ['forgave', 'forgiven'],
  freeze: ['froze', 'frozen'],
  get: ['got', 'gotten'],
  give: ['gave', 'given'],
  go: ['went', 'gone'],
  grow: ['grew', 'grown'],
  hang: ['hung', 'hung'],
  have: ['had', 'had'],
  hear: ['heard', 'heard'],
  hide: ['hid', 'hidden'],
  hit: ['hit', 'hit'],
  hold: ['held', 'held'],
  hurt: ['hurt', 'hurt'],
  keep: ['kept', 'kept'],
  kneel: ['knelt', 'knelt'],
  knit: ['knit', 'knit'],
  know: ['knew', 'known'],
  lay: ['laid', 'laid'],
  lead: ['led', 'led'],
  lean: ['leant', 'leant'],
  leap: ['leapt', 'leapt'],
  learn: ['learnt', 'learnt'],
  leave: ['left', 'left'],
  lend: ['lent', 'lent'],
  let: ['let', 'let'],
  lie: ['lay', 'lain'],
  light: ['lit', 'lit'],
  lose: ['lost', 'lost'],
  make: ['made', 'made'],
  mean: ['meant', 'meant'],
  meet: ['met', 'met'],
  mistake: ['mistook', 'mistaken'],
  misunderstand: ['misunderstood', 'misunderstood'],
  overcome: ['overcame', 'overcome'],
  pay: ['paid', 'paid'],
  prove: ['proved', 'proven'],
  put: ['put', 'put'],
  quit: ['quit', 'quit'],
  read: ['read', 'read'],
  ride: ['rode', 'ridden'],
  ring: ['rang', 'rung'],
  rise: ['rose', 'risen'],
  run: ['ran', 'run'],
  say: ['said', 'said'],
  see: ['saw', 'seen'],
  seek: ['sought', 'sought'],
  sell: ['sold', 'sold'],
  send: ['sent', 'sent'],
  set: ['set', 'set'],
  sew: ['sewed', 'sewn'],
  shake: ['shook', 'shaken'],
  shine: ['shone', 'shone'],
  shoot: ['shot', 'shot'],
  show: ['showed', 'shown'],
  shrink: ['shrank', 'shrunk'],
  shut: ['shut', 'shut'],
  sing: ['sang', 'sung'],
  sink: ['sank', 'sunk'],
  sit: ['sat', 'sat'],
  sleep: ['slept', 'slept'],
  slide: ['slid', 'slid'],
  smell: ['smelt', 'smelt'],
  speak: ['spoke', 'spoken'],
  spell: ['spelt', 'spelt'],
  spend: ['spent', 'spent'],
  spill: ['spilt', 'spilt'],
  spin: ['spun', 'spun'],
  split: ['split', 'split'],
  spread: ['spread', 'spread'],
  stand: ['stood', 'stood'],
  steal: ['stole', 'stolen'],
  stick: ['stuck', 'stuck'],
  sting: ['stung', 'stung'],
  stink: ['stank', 'stunk'],
  strike: ['struck', 'struck'],
  strive: ['strove', 'striven'],
  swear: ['swore', 'sworn'],
  sweep: ['swept', 'swept'],
  swim: ['swam', 'swum'],
  swing: ['swung', 'swung'],
  take: ['took', 'taken'],
  teach: ['taught', 'taught'],
  tear: ['tore', 'torn'],
  tell: ['told', 'told'],
  think: ['thought', 'thought'],
  throw: ['threw', 'thrown'],
  undergo: ['underwent', 'undergone'],
  understand: ['understood', 'understood'],
  undo: ['undid', 'undone'],
  upset: ['upset', 'upset'],
  wake: ['woke', 'woken'],
  wear: ['wore', 'worn'],
  weep: ['wept', 'wept'],
  win: ['won', 'won'],
  wind: ['wound', 'wound'],
  withdraw: ['withdrew', 'withdrawn'],
  wring: ['wrung', 'wrung'],
  write: ['wrote', 'written'],
};

export function splitPhrasalVerb(raw: string): { head: string; particle: string; full: string } {
  const cleaned = (raw || '')
    .replace(/\([^)]*\)/g, '')
    .replace(/[.?!,;]+$/g, '')
    .trim()
    .replace(/^to\s+/i, '')
    .trim()
    .toLowerCase();
  if (!cleaned) return { head: '', particle: '', full: '' };
  const parts = cleaned.split(/\s+/).filter(Boolean);
  const head = parts[0] || '';
  const particle = parts.slice(1).join(' ');
  return {
    head,
    particle,
    full: particle ? `${head} ${particle}` : head,
  };
}

function attachParticle(form: string, particle: string): string {
  const clean = form.trim().toLowerCase();
  if (!particle) return clean;
  if (clean.endsWith(` ${particle}`)) return clean;
  return `${clean} ${particle}`;
}

export function normalizeBaseVerb(raw: string): string {
  return splitPhrasalVerb(raw).head;
}

export function isRecognizedPhrasalVerb(raw: string): boolean {
  const { head, particle } = splitPhrasalVerb(raw);
  if (!head || !particle) return false;
  const tail = particle.split(/\s+/).filter(Boolean);
  if (tail.length === 0 || tail.length > 3) return false;
  return tail.every((w) => PHRASAL_PARTICLES.has(w));
}

export function isConjugatableVerbCard(card?: Partial<Flashcard> | null): boolean {
  if (!card) return false;
  const vf = card.verbForms;
  if (vf?.base?.trim() && vf?.past?.trim() && vf?.participle?.trim()) {
    return true;
  }

  const category = String(card.conceptCategory || '').toUpperCase();
  const pos = String(card.partOfSpeech || '').toUpperCase();
  const rawTarget = (card.targetWord || '').trim();
  if (!rawTarget || /[?!]$/.test(rawTarget)) return false;

  const { full, particle } = splitPhrasalVerb(rawTarget);
  if (!full || FIXED_EXPRESSIONS_BLOCKLIST.has(full)) return false;

  // Permitir verbos marcados como VERB aunque la IA/legacy haya guardado concept_category='GRAMMAR_RULE' (ej. "To eat")
  if (NON_CONJUGATABLE_CATEGORIES.has(category)) {
    if (pos !== 'VERB' || category !== 'GRAMMAR_RULE') return false;
  }

  const words = full.split(/\s+/).filter(Boolean);
  if (words.length >= 4) {
    return category === 'PHRASAL_VERB' && isRecognizedPhrasalVerb(full);
  }

  if (category === 'PHRASAL_VERB') {
    return words.length === 1 || isRecognizedPhrasalVerb(full);
  }

  if (pos === 'VERB') {
    if (words.length === 1) return true;
    return Boolean(particle) && isRecognizedPhrasalVerb(full);
  }

  return false;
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

export function resolveVerbForms(
  verbForms?: VerbFormsInput | null,
  fallbackWord?: string
): { base: string; past: string; participle: string; head: string; particle: string; isIrregular: boolean } {
  const rawBase = (verbForms?.base || fallbackWord || '').trim();
  const { head, particle, full } = splitPhrasalVerb(rawBase);
  const regularHead = buildRegularPast(head);
  const dictEntry = IRREGULAR_VERBS[head];

  const resolvedPastHead = verbForms?.past?.trim()
    ? splitPhrasalVerb(verbForms.past).full
    : dictEntry
    ? dictEntry[0]
    : regularHead;
  const resolvedParticipleHead = verbForms?.participle?.trim()
    ? splitPhrasalVerb(verbForms.participle).full
    : dictEntry
    ? dictEntry[1]
    : resolvedPastHead;

  const past = attachParticle(resolvedPastHead, particle);
  const participle = attachParticle(resolvedParticipleHead, particle);

  const regularFull = attachParticle(regularHead, particle);
  const isIrregular = Boolean(head) && (past !== regularFull || participle !== regularFull);

  return {
    base: full,
    past,
    participle,
    head,
    particle,
    isIrregular,
  };
}

export function buildConjugationTable(
  verbForms?: VerbFormsInput | null,
  fallbackWord?: string
): VerbConjugationTable {
  const resolved = resolveVerbForms(verbForms, fallbackWord);
  const { base, past, participle, head, particle, isIrregular } = resolved;
  const thirdPerson = attachParticle(buildThirdPersonSingular(head), particle);
  const gerund = attachParticle(buildGerund(head), particle);

  const presentSimpleEn =
    head === 'be' && !particle
      ? 'I am ready. / She is ready.'
      : `I ${base} every day. / She ${thirdPerson} every day.`;
  const presentSimpleEs = 'Acciones habituales o rutinas diarias.';

  const presentContEn = `I am ${gerund} right now. / They are ${gerund}.`;
  const presentContEs = 'Acción ocurriendo en este momento.';

  const pastSimpleEn =
    head === 'be' && !particle
      ? 'I was there yesterday. / They were ready.'
      : `I ${past} yesterday.`;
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
        formula:
          head === 'be' && !particle
            ? 'am / is / are'
            : `I/You/We/They ${base} · He/She/It ${thirdPerson}`,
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
        formula: head === 'be' && !particle ? 'was / were' : `Sujeto + ${past}`,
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
    if (vf?.base?.trim() && vf?.past?.trim() && vf?.participle?.trim()) return true;
    return isConjugatableVerbCard(c);
  });
}

function buildOverRegularizedDistractors(head: string, particle: string, correct: string): string[] {
  const candidates: string[] = [];
  const naiveEd = attachParticle(`${head}ed`, particle);
  const naiveD = attachParticle(`${head}d`, particle);
  const smartReg = attachParticle(buildRegularPast(head), particle);
  const enForm = attachParticle(`${head}en`, particle);
  const nForm = attachParticle(`${head}n`, particle);

  if (smartReg !== correct) candidates.push(smartReg);
  if (naiveEd !== correct && naiveEd !== smartReg) candidates.push(naiveEd);
  if (naiveD !== correct && head.endsWith('e') && naiveD !== smartReg) candidates.push(naiveD);
  if (!head.endsWith('en') && enForm !== correct) candidates.push(enForm);
  if (head.endsWith('e') && nForm !== correct) candidates.push(nForm);
  return candidates;
}

export function buildVerbQuizSession(cards: Flashcard[], count = 8): VerbQuizQuestion[] {
  const eligible = getCompleteVerbCards(cards);
  if (eligible.length < 4) return [];

  const decorated = eligible.map((card) => {
    const resolved = resolveVerbForms(card.verbForms, card.targetWord);
    return { card, ...resolved };
  });

  const irregulars = shuffle(decorated.filter((d) => d.isIrregular));
  const regulars = shuffle(decorated.filter((d) => !d.isIrregular));
  const orderedPool = [...irregulars, ...regulars].slice(0, Math.min(count, decorated.length));

  const otherFormsPool = decorated.flatMap((d) => [d.past, d.participle, d.base]);

  return orderedPool.map((item, idx) => {
    const targetSlot: 'past' | 'participle' = idx % 2 === 0 ? 'past' : 'participle';
    const correctAnswer = targetSlot === 'past' ? item.past : item.participle;
    const optionSet = new Set<string>([correctAnswer]);

    const overReg = buildOverRegularizedDistractors(item.head, item.particle, correctAnswer);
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
