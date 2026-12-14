import type { Golden } from './golden.sunni';
import type { IraqiOptions } from '../iraqi';

// Ja'fari worked examples from the booklet.
export const JAFARI_GOLDEN: Golden[] = [
  { name: 'أم وأخ شقيق', lesson: 2, case: { mother: 1, fullBrother: 1 }, baseAsl: 3, kind: 'radd', finalAsl: 1, sihaam: { mother: 1 }, blocked: ['fullBrother'] },
  { name: 'زوج وابن بنت وأخ شقيق', lesson: 5, case: { husband: 1, daughtersSon: 1, fullBrother: 1 }, finalAsl: 4, sihaam: { husband: 1, daughtersSon: 3 }, blocked: ['fullBrother'] },
  { name: 'زوج وبنت', lesson: 6, case: { husband: 1, daughter: 1 }, baseAsl: 4, kind: 'radd', finalAsl: 4, sihaam: { husband: 1, daughter: 3 } },
  { name: 'بنت وأخ شقيق', lesson: 6, case: { daughter: 1, fullBrother: 1 }, finalAsl: 1, sihaam: { daughter: 1 }, blocked: ['fullBrother'] },
  { name: 'زوجة وبنت ابن', lesson: 7, case: { wife: 1, sonsDaughter: 1 }, baseAsl: 8, kind: 'adila', finalAsl: 8, sihaam: { wife: 1, sonsDaughter: 7 } },
  { name: 'زوجة وبنت وبنت ابن', lesson: 7, case: { wife: 1, daughter: 1, sonsDaughter: 1 }, baseAsl: 8, kind: 'radd', finalAsl: 8, sihaam: { wife: 1, daughter: 7 }, blocked: ['sonsDaughter'] },
  { name: 'زوجة وبنت ابن وبنت ابن ابن', lesson: 7, case: { wife: 1, sonsDaughter: 1, sonsSonsDaughter: 1 }, finalAsl: 8, sihaam: { wife: 1, sonsDaughter: 7 }, blocked: ['sonsSonsDaughter'] },
  { name: 'زوجة وأب وابنان', lesson: 9, case: { wife: 1, father: 1, son: 2 }, baseAsl: 24, kind: 'adila', finalAsl: 48, sihaam: { wife: 6, father: 8, son: 34 } },
  { name: 'أب وبنت (رد)', lesson: 9, case: { father: 1, daughter: 1 }, baseAsl: 6, kind: 'radd', finalAsl: 4, sihaam: { father: 1, daughter: 3 } },
  { name: 'زوجة وأخوان شقيقان وأب وأم', lesson: 10, case: { wife: 1, fullBrother: 2, father: 1, mother: 1 }, baseAsl: 12, kind: 'adila', finalAsl: 12, sihaam: { wife: 3, mother: 2, father: 7 }, blocked: ['fullBrother'] },
  // Booklet writes this one on أصل 12 (3 و 9); the minimal أصل is 4 (1 و 3) — same shares.
  { name: 'زوجة و4 أخوات وأم', lesson: 10, case: { wife: 1, fullSister: 4, mother: 1 }, baseAsl: 12, kind: 'radd', finalAsl: 4, sihaam: { wife: 1, mother: 3 }, blocked: ['fullSister'] },
  { name: 'أم وأب وأخوان شقيقان', lesson: 10, case: { mother: 1, father: 1, fullBrother: 2 }, baseAsl: 6, kind: 'adila', finalAsl: 6, sihaam: { mother: 1, father: 5 } },
  { name: 'زوج وأم وأب (لا عمرية)', lesson: 10, case: { husband: 1, mother: 1, father: 1 }, baseAsl: 6, kind: 'adila', finalAsl: 6, sihaam: { husband: 3, mother: 2, father: 1 } },
  { name: 'أب الأب وأب الأم', lesson: 11, case: { fathersFather: 1, mothersFather: 1 }, baseAsl: 3, kind: 'adila', finalAsl: 3, sihaam: { fathersFather: 2, mothersFather: 1 } },
  { name: 'أب الأب و5 إخوة وأب الأم و3 إخوة لأم', lesson: 11, case: { fathersFather: 1, fullBrother: 5, mothersFather: 1, matBrother: 3 }, finalAsl: 36, sihaam: { fathersFather: 4, fullBrother: 20, mothersFather: 3, matBrother: 9 } },
  { name: 'زوجة وأم أم وأم أب', lesson: 12, case: { wife: 1, mothersMother: 1, fathersMother: 1 }, baseAsl: 12, kind: 'adila', finalAsl: 12, sihaam: { wife: 3, mothersMother: 4, fathersMother: 5 } },
  { name: 'زوج وأم أب وأب أب', lesson: 12, case: { husband: 1, fathersMother: 1, fathersFather: 1 }, baseAsl: 2, kind: 'adila', finalAsl: 6, sihaam: { husband: 3, fathersMother: 1, fathersFather: 2 } },
  { name: 'زوجة وأم أم وأب أم', lesson: 12, case: { wife: 1, mothersMother: 1, mothersFather: 1 }, finalAsl: 8, sihaam: { wife: 2, mothersMother: 3, mothersFather: 3 } },
  { name: 'ابن وأب وأجداد', lesson: 12, case: { son: 1, father: 1, mothersFather: 1, fathersMother: 1, fathersFather: 1 }, baseAsl: 6, kind: 'adila', finalAsl: 6, sihaam: { father: 1, son: 5 }, blocked: ['mothersFather', 'fathersMother', 'fathersFather'] },
  { name: 'زوج وأم أم وأم أم الأم', lesson: 12, case: { husband: 1, mothersMother: 1, mothersMothersMother: 1 }, finalAsl: 2, sihaam: { husband: 1, mothersMother: 1 }, blocked: ['mothersMothersMother'] },
  { name: 'زوجة وأختان شقيقتان وابن أخ شقيق', lesson: 13, case: { wife: 1, fullSister: 2, fullNephew: 1 }, baseAsl: 12, kind: 'radd', finalAsl: 8, sihaam: { wife: 2, fullSister: 6 }, blocked: ['fullNephew'] },
  { name: 'زوج وأخت شقيقة وعم', lesson: 13, case: { husband: 1, fullSister: 1, fullUncle: 1 }, baseAsl: 2, kind: 'adila', finalAsl: 2, sihaam: { husband: 1, fullSister: 1 }, blocked: ['fullUncle'] },
  { name: 'زوج وأخت شقيقة وابن', lesson: 13, case: { husband: 1, fullSister: 1, son: 1 }, baseAsl: 4, kind: 'adila', finalAsl: 4, sihaam: { husband: 1, son: 3 }, blocked: ['fullSister'] },
  { name: 'زوجة وأختان لأب', lesson: 14, case: { wife: 1, patSister: 2 }, kind: 'radd', finalAsl: 8, sihaam: { wife: 2, patSister: 6 } },
  { name: 'زوجة وأخت لأب وأم', lesson: 14, case: { wife: 1, patSister: 1, mother: 1 }, kind: 'radd', finalAsl: 4, sihaam: { wife: 1, mother: 3 }, blocked: ['patSister'] },
  { name: 'زوجة وأخت شقيقة وأخت لأب', lesson: 14, case: { wife: 1, fullSister: 1, patSister: 1 }, baseAsl: 4, kind: 'radd', finalAsl: 4, sihaam: { wife: 1, fullSister: 3 }, blocked: ['patSister'] },
  { name: 'زوجة وأخ لأم وأم', lesson: 15, case: { wife: 1, matBrother: 1, mother: 1 }, kind: 'radd', finalAsl: 4, sihaam: { wife: 1, mother: 3 }, blocked: ['matBrother'] },
  { name: 'زوجة و3 إخوة لأم وبنت بنت', lesson: 15, case: { wife: 1, matBrother: 3, daughtersDaughter: 1 }, finalAsl: 8, sihaam: { wife: 1, daughtersDaughter: 7 }, blocked: ['matBrother'] },
  { name: 'تمرين 2: أب وأم وبنت وبنت ابن وأختان', lesson: 19, case: { father: 1, mother: 1, daughter: 1, sonsDaughter: 1, fullSister: 2 }, baseAsl: 6, kind: 'radd', finalAsl: 5, sihaam: { father: 1, mother: 1, daughter: 3 }, blocked: ['sonsDaughter', 'fullSister'] },
  { name: 'تمرين 3: زوجة وبنت وبنت ابن وأخت لأم وأب الأب وعم لأب وابن عم', lesson: 19, case: { wife: 1, daughter: 1, sonsDaughter: 1, matSister: 1, fathersFather: 1, patUncle: 1, fullCousin: 1 }, baseAsl: 8, kind: 'radd', finalAsl: 8, sihaam: { wife: 1, daughter: 7 }, blocked: ['sonsDaughter', 'matSister', 'fathersFather', 'patUncle', 'fullCousin'] },
  { name: 'تمرين 8: زوج وبنت وأخوان لأم وأخت شقيقة وأب الأب', lesson: 20, case: { husband: 1, daughter: 1, matBrother: 2, fullSister: 1, fathersFather: 1 }, baseAsl: 4, kind: 'radd', finalAsl: 4, sihaam: { husband: 1, daughter: 3 }, blocked: ['matBrother', 'fullSister', 'fathersFather'], estate: 48_000_000, amounts: { husband: 12_000_000, daughter: 36_000_000 } },
];

export interface IraqiGolden extends Golden { opts?: IraqiOptions }

// Iraqi-law worked examples from the booklet.
export const IRAQI_GOLDEN: IraqiGolden[] = [
  { name: 'زوج وبنت (م 91/2)', lesson: 6, case: { husband: 1, daughter: 1 }, baseAsl: 4, kind: 'adila', finalAsl: 4, sihaam: { husband: 1, daughter: 3 } },
  { name: 'بنت وأخ شقيق (م 91/2)', lesson: 6, case: { daughter: 1, fullBrother: 1 }, finalAsl: 1, sihaam: { daughter: 1 }, blocked: ['fullBrother'] },
  { name: 'زوجة وأخت شقيقة وأخ وأخت لأب وابن أخ (م 89/4)', lesson: 13, case: { wife: 1, fullSister: 1, patBrother: 1, patSister: 1, fullNephew: 1 }, baseAsl: 4, kind: 'radd', finalAsl: 4, sihaam: { wife: 1, fullSister: 3 }, blocked: ['patBrother', 'patSister', 'fullNephew'] },
  { name: 'زوج وأخت شقيقة وعم وابن عم (م 89/4)', lesson: 13, case: { husband: 1, fullSister: 1, fullUncle: 1, fullCousin: 1 }, baseAsl: 2, kind: 'adila', finalAsl: 2, sihaam: { husband: 1, fullSister: 1 }, blocked: ['fullUncle', 'fullCousin'] },
  { name: 'وصية واجبة 1: زوجة وبنت و4 أبناء ابن', lesson: 8, case: { wife: 1, daughter: 1 }, opts: { wajiba: { parent: 'son', sons: 4, daughters: 0 } }, finalAsl: 24, sihaam: { wife: 2, daughter: 14, wajibaSon: 8 } },
  { name: 'وصية واجبة 2: زوج وبنت وابنا ابن بمبلغ', lesson: 8, case: { husband: 1, daughter: 1 }, opts: { wajiba: { parent: 'son', sons: 2, daughters: 0 } }, finalAsl: 12, sihaam: { husband: 2, daughter: 6, wajibaSon: 4 }, estate: 12_000_000, amounts: { husband: 2_000_000, daughter: 6_000_000, wajibaSon: 4_000_000 } },
  { name: 'تمرين 1: زوج و3 بنات وبنتا بنت متوفاة', lesson: 19, case: { husband: 1, daughter: 3 }, opts: { wajiba: { parent: 'daughter', sons: 0, daughters: 2 } }, finalAsl: 64, sihaam: { husband: 13, daughter: 39, wajibaDaughter: 12 } },
  { name: 'تمرين 4: بنت وأم وأخت شقيقة وابن ابن متوفى', lesson: 19, case: { daughter: 1, mother: 1, fullSister: 1 }, opts: { wajiba: { parent: 'son', sons: 1, daughters: 0 } }, finalAsl: 18, sihaam: { wajibaSon: 6, mother: 2, daughter: 10 }, blocked: ['fullSister'] },
  { name: 'تمرين 6 (الحل الثاني): بنت الابن بحكم البنت', lesson: 20, case: { husband: 1, sonsDaughter: 1, father: 1, mothersMother: 1, fathersMother: 1, sonsSonsSon: 1 }, opts: { grandDaughterAsDaughter: true }, baseAsl: 12, kind: 'adila', finalAsl: 12, sihaam: { husband: 3, father: 2, sonsDaughter: 7 }, blocked: ['mothersMother', 'fathersMother', 'sonsSonsSon'], estate: 36_000_000, amounts: { husband: 9_000_000, father: 6_000_000, sonsDaughter: 21_000_000 } },
  { name: 'تمرين 7: أم وجد وأخت شقيقة وأختان لأب وأختان لأم وابن أخ', lesson: 20, case: { mother: 1, fathersFather: 1, fullSister: 1, patSister: 2, matSister: 2, fullNephew: 1 }, finalAsl: 18, sihaam: { mother: 3, fathersFather: 10, fullSister: 5 }, blocked: ['patSister', 'matSister', 'fullNephew'], estate: 60_000_000, amounts: { mother: 10_000_000, fathersFather: 33_333_333, fullSister: 16_666_667 } },
];
