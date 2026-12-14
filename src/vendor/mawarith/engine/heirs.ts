import type { Fraction } from './fraction';

export type School = 'sunni' | 'jafari' | 'iraqi';

/** Heir keys. Descendants through sons go to depth 3 (ابن، ابن ابن، ابن ابن ابن). */
export const HEIR_KEYS = [
  'husband', 'wife',
  'son', 'daughter', 'sonsSon', 'sonsDaughter', 'sonsSonsSon', 'sonsSonsDaughter',
  'daughtersSon', 'daughtersDaughter',
  'father', 'mother',
  'fathersFather', 'fathersMother', 'mothersMother', 'mothersFather', 'mothersMothersMother',
  'fullBrother', 'fullSister', 'patBrother', 'patSister', 'matBrother', 'matSister',
  'fullNephew', 'patNephew',
  'fullUncle', 'patUncle', 'fullCousin', 'patCousin',
] as const;
export type HeirKey = (typeof HEIR_KEYS)[number];

export const LABEL_AR: Record<HeirKey, string> = {
  husband: 'زوج', wife: 'زوجة',
  son: 'ابن', daughter: 'بنت', sonsSon: 'ابن ابن', sonsDaughter: 'بنت ابن',
  sonsSonsSon: 'ابن ابن ابن', sonsSonsDaughter: 'بنت ابن ابن',
  daughtersSon: 'ابن بنت', daughtersDaughter: 'بنت بنت',
  father: 'أب', mother: 'أم',
  fathersFather: 'أب الأب (جد)', fathersMother: 'أم الأب', mothersMother: 'أم الأم',
  mothersFather: 'أب الأم', mothersMothersMother: 'أم أم الأم',
  fullBrother: 'أخ شقيق', fullSister: 'أخت شقيقة', patBrother: 'أخ لأب', patSister: 'أخت لأب',
  matBrother: 'أخ لأم', matSister: 'أخت لأم',
  fullNephew: 'ابن أخ شقيق', patNephew: 'ابن أخ لأب',
  fullUncle: 'عم شقيق', patUncle: 'عم لأب', fullCousin: 'ابن عم شقيق', patCousin: 'ابن عم لأب',
};

export const WAJIBA_KEYS = ['wajibaSon', 'wajibaDaughter'] as const;
export type WajibaKey = (typeof WAJIBA_KEYS)[number];
/** Keys that can appear in a result: heirs + grandchildren taking الوصية الواجبة (م 74). */
export type ResultKey = HeirKey | WajibaKey;
export const RESULT_LABEL_AR: Record<ResultKey, string> = {
  ...LABEL_AR, wajibaSon: 'حفيد (وصية واجبة)', wajibaDaughter: 'حفيدة (وصية واجبة)',
};

export const MALE: ReadonlySet<HeirKey> = new Set<HeirKey>([
  'husband', 'son', 'sonsSon', 'sonsSonsSon', 'daughtersSon', 'father', 'fathersFather', 'mothersFather',
  'fullBrother', 'patBrother', 'matBrother', 'fullNephew', 'patNephew', 'fullUncle', 'patUncle', 'fullCousin', 'patCousin',
]);

export type Case = Partial<Record<HeirKey, number>>;

export type Status = 'fard' | 'asaba' | 'fard+asaba' | 'blocked' | 'excluded';

export interface HeirResult {
  key: ResultKey;
  count: number;
  status: Status;
  /** Fard fraction for the whole group (before awl/radd), if any. */
  fard?: Fraction;
  /** Fard of the whole class when shared with other groups (e.g. الثلث للإخوة لأم، السدس للجدات). */
  classFard?: Fraction;
  /** Short Arabic reason: الفرض أو نوع التعصيب أو الحاجب. */
  basis: string;
  blockedBy?: ResultKey[];
  /** Final share of the whole estate for the whole group. */
  share: Fraction;
  /** Final sihām for the group out of finalAsl. */
  sihaam: bigint;
}

export type Kind = 'adila' | 'awl' | 'radd';

export interface Solution {
  school: School;
  heirs: HeirResult[];
  baseAsl: bigint;
  kind: Kind;
  /** أصل after عول أو رد (equals baseAsl when عادلة). */
  aslAfter: bigint;
  finalAsl: bigint;
  /** Share that goes to nobody listed (بيت المال / ذوو الأرحام). */
  unassigned: Fraction;
  notes: string[];
}

export const errCase = (msg: string) => new RangeError(`Invalid case: ${msg}`);

export function validateCase(c: Case, deceased?: 'male' | 'female'): void {
  for (const [k, v] of Object.entries(c)) {
    if (!(HEIR_KEYS as readonly string[]).includes(k)) throw errCase(`unknown heir ${k}`);
    if (v === undefined) continue;
    if (!Number.isInteger(v) || v < 0) throw errCase(`${k} count must be a non-negative integer`);
    if (v > 100) throw errCase(`${k} count too large`);
  }
  const one = ['husband', 'father', 'mother', 'fathersFather', 'fathersMother', 'mothersMother', 'mothersFather', 'mothersMothersMother'] as const;
  for (const k of one) if ((c[k] ?? 0) > 1) throw errCase(`only one ${k}`);
  if ((c.wife ?? 0) > 4) throw errCase('at most 4 wives');
  if ((c.husband ?? 0) > 0 && (c.wife ?? 0) > 0) throw errCase('husband and wife together');
  if (deceased === 'male' && c.husband) throw errCase('male deceased cannot leave a husband');
  if (deceased === 'female' && c.wife) throw errCase('female deceased cannot leave a wife');
}
