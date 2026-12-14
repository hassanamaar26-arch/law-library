import type { Case, HeirKey, Kind, ResultKey } from '../heirs';

export interface Golden {
  name: string;
  lesson: number;
  case: Case;
  /** Omitted when the booklet does not state it. */
  baseAsl?: number;
  kind?: Kind;
  finalAsl: number;
  /** Total sihām for each inheriting group, out of finalAsl. */
  sihaam: Partial<Record<ResultKey, number>>;
  blocked?: HeirKey[];
  /** Optional estate (IQD) and expected group amounts. */
  estate?: number;
  amounts?: Partial<Record<ResultKey, number>>;
}

// Every Sunni worked example in the booklet «الميراث — شرح مبسط في عشرين درساً».
export const SUNNI_GOLDEN: Golden[] = [
  // L2
  { name: 'ابن وبنت', lesson: 2, case: { son: 1, daughter: 1 }, baseAsl: 3, kind: 'adila', finalAsl: 3, sihaam: { son: 2, daughter: 1 } },
  { name: 'بنت وأخت شقيقة', lesson: 2, case: { daughter: 1, fullSister: 1 }, baseAsl: 2, kind: 'adila', finalAsl: 2, sihaam: { daughter: 1, fullSister: 1 } },
  { name: 'أم وأخ شقيق', lesson: 2, case: { mother: 1, fullBrother: 1 }, baseAsl: 3, kind: 'adila', finalAsl: 3, sihaam: { mother: 1, fullBrother: 2 } },
  // L4
  { name: 'زوج وأخ شقيق', lesson: 4, case: { husband: 1, fullBrother: 1 }, baseAsl: 2, kind: 'adila', finalAsl: 2, sihaam: { husband: 1, fullBrother: 1 } },
  { name: 'زوجة وأم وأخ شقيق', lesson: 4, case: { wife: 1, mother: 1, fullBrother: 1 }, baseAsl: 12, kind: 'adila', finalAsl: 12, sihaam: { wife: 3, mother: 4, fullBrother: 5 } },
  { name: 'زوجة وأم وبنت وأب', lesson: 4, case: { wife: 1, mother: 1, daughter: 1, father: 1 }, baseAsl: 24, kind: 'adila', finalAsl: 24, sihaam: { wife: 3, mother: 4, daughter: 12, father: 5 } },
  { name: '3 أبناء و6 بنات', lesson: 4, case: { son: 3, daughter: 6 }, baseAsl: 12, kind: 'adila', finalAsl: 12, sihaam: { son: 6, daughter: 6 } },
  { name: 'بنت وأم (رد)', lesson: 4, case: { daughter: 1, mother: 1 }, baseAsl: 6, kind: 'radd', finalAsl: 4, sihaam: { daughter: 3, mother: 1 } },
  { name: 'زوج وأختان شقيقتان (عول)', lesson: 4, case: { husband: 1, fullSister: 2 }, baseAsl: 6, kind: 'awl', finalAsl: 7, sihaam: { husband: 3, fullSister: 4 } },
  { name: 'زوجة وأب وابنان', lesson: 4, case: { wife: 1, father: 1, son: 2 }, baseAsl: 24, kind: 'adila', finalAsl: 48, sihaam: { wife: 6, father: 8, son: 34 } },
  // L5
  { name: 'زوج وابن', lesson: 5, case: { husband: 1, son: 1 }, baseAsl: 4, kind: 'adila', finalAsl: 4, sihaam: { husband: 1, son: 3 } },
  { name: 'زوجة وأخ شقيق', lesson: 5, case: { wife: 1, fullBrother: 1 }, baseAsl: 4, kind: 'adila', finalAsl: 4, sihaam: { wife: 1, fullBrother: 3 } },
  { name: 'زوجتان وابن', lesson: 5, case: { wife: 2, son: 1 }, baseAsl: 8, kind: 'adila', finalAsl: 16, sihaam: { wife: 2, son: 14 } },
  { name: 'زوج وابن بنت وأخ شقيق', lesson: 5, case: { husband: 1, daughtersSon: 1, fullBrother: 1 }, baseAsl: 2, kind: 'adila', finalAsl: 2, sihaam: { husband: 1, fullBrother: 1 } },
  { name: 'زوج وأم (رد)', lesson: 5, case: { husband: 1, mother: 1 }, baseAsl: 6, kind: 'radd', finalAsl: 2, sihaam: { husband: 1, mother: 1 } },
  // L6
  { name: 'بنت وعم شقيق', lesson: 6, case: { daughter: 1, fullUncle: 1 }, baseAsl: 2, kind: 'adila', finalAsl: 2, sihaam: { daughter: 1, fullUncle: 1 } },
  { name: 'بنتان وعم شقيق', lesson: 6, case: { daughter: 2, fullUncle: 1 }, baseAsl: 3, kind: 'adila', finalAsl: 3, sihaam: { daughter: 2, fullUncle: 1 } },
  { name: 'زوجة وابن وبنتان', lesson: 6, case: { wife: 1, son: 1, daughter: 2 }, baseAsl: 8, kind: 'adila', finalAsl: 32, sihaam: { wife: 4, son: 14, daughter: 14 } },
  // L7
  { name: 'زوج وبنت و5 بنات ابن', lesson: 7, case: { husband: 1, daughter: 1, sonsDaughter: 5 }, baseAsl: 12, kind: 'radd', finalAsl: 80, sihaam: { husband: 20, daughter: 45, sonsDaughter: 15 } },
  { name: 'زوجة و5 بنات ابن', lesson: 7, case: { wife: 1, sonsDaughter: 5 }, baseAsl: 24, kind: 'radd', finalAsl: 40, sihaam: { wife: 5, sonsDaughter: 35 } },
  { name: 'زوج وبنت ابن وابن ابن', lesson: 7, case: { husband: 1, sonsDaughter: 1, sonsSon: 1 }, baseAsl: 4, kind: 'adila', finalAsl: 4, sihaam: { husband: 1, sonsSon: 2, sonsDaughter: 1 } },
  // L8
  { name: 'زوجة و3 أبناء', lesson: 8, case: { wife: 1, son: 3 }, baseAsl: 8, kind: 'adila', finalAsl: 24, sihaam: { wife: 3, son: 21 } },
  { name: 'زوجة وابن وبنت', lesson: 8, case: { wife: 1, son: 1, daughter: 1 }, baseAsl: 8, kind: 'adila', finalAsl: 24, sihaam: { wife: 3, son: 14, daughter: 7 } },
  // L9
  { name: 'زوج وبنت ابن وأب', lesson: 9, case: { husband: 1, sonsDaughter: 1, father: 1 }, baseAsl: 12, kind: 'adila', finalAsl: 12, sihaam: { husband: 3, sonsDaughter: 6, father: 3 } },
  { name: 'زوجة وأب', lesson: 9, case: { wife: 1, father: 1 }, baseAsl: 4, kind: 'adila', finalAsl: 4, sihaam: { wife: 1, father: 3 } },
  { name: 'بنتان وأم وأب', lesson: 9, case: { daughter: 2, mother: 1, father: 1 }, baseAsl: 6, kind: 'adila', finalAsl: 6, sihaam: { daughter: 4, mother: 1, father: 1 } },
  { name: 'أب وأخ شقيق', lesson: 9, case: { father: 1, fullBrother: 1 }, baseAsl: 1, kind: 'adila', finalAsl: 1, sihaam: { father: 1 }, blocked: ['fullBrother'] },
  // L10
  { name: 'زوج وأخ شقيق وأم', lesson: 10, case: { husband: 1, fullBrother: 1, mother: 1 }, baseAsl: 6, kind: 'adila', finalAsl: 6, sihaam: { husband: 3, mother: 2, fullBrother: 1 } },
  { name: 'زوج وأخوان لأب وأم', lesson: 10, case: { husband: 1, patBrother: 2, mother: 1 }, baseAsl: 6, kind: 'adila', finalAsl: 6, sihaam: { husband: 3, mother: 1, patBrother: 2 } },
  { name: 'العمرية الأولى', lesson: 10, case: { wife: 1, mother: 1, father: 1 }, baseAsl: 4, kind: 'adila', finalAsl: 4, sihaam: { wife: 1, mother: 1, father: 2 } },
  { name: 'العمرية الثانية', lesson: 10, case: { husband: 1, mother: 1, father: 1 }, baseAsl: 2, kind: 'adila', finalAsl: 6, sihaam: { husband: 3, mother: 1, father: 2 } },
  { name: 'أم وأب وأخوان شقيقان', lesson: 10, case: { mother: 1, father: 1, fullBrother: 2 }, baseAsl: 6, kind: 'adila', finalAsl: 6, sihaam: { mother: 1, father: 5 }, blocked: ['fullBrother'] },
  // L11
  { name: 'زوجة وأم وجد', lesson: 11, case: { wife: 1, mother: 1, fathersFather: 1 }, baseAsl: 12, kind: 'adila', finalAsl: 12, sihaam: { wife: 3, mother: 4, fathersFather: 5 } },
  { name: 'زوج وأم وجد', lesson: 11, case: { husband: 1, mother: 1, fathersFather: 1 }, baseAsl: 6, kind: 'adila', finalAsl: 6, sihaam: { husband: 3, mother: 2, fathersFather: 1 } },
  { name: 'جد و9 إخوة أشقاء', lesson: 11, case: { fathersFather: 1, fullBrother: 9 }, baseAsl: 6, kind: 'adila', finalAsl: 54, sihaam: { fathersFather: 9, fullBrother: 45 } },
  // L12
  { name: 'زوجة وأم أم وأب وابن', lesson: 12, case: { wife: 1, mothersMother: 1, father: 1, son: 1 }, baseAsl: 24, kind: 'adila', finalAsl: 24, sihaam: { wife: 3, mothersMother: 4, father: 4, son: 13 } },
  { name: 'زوجة وأم وأم أم وأم أب', lesson: 12, case: { wife: 1, mother: 1, mothersMother: 1, fathersMother: 1 }, baseAsl: 12, kind: 'radd', finalAsl: 4, sihaam: { wife: 1, mother: 3 }, blocked: ['mothersMother', 'fathersMother'] },
  { name: 'زوجة وأم أم وأم أب وأب', lesson: 12, case: { wife: 1, mothersMother: 1, fathersMother: 1, father: 1 }, baseAsl: 12, kind: 'adila', finalAsl: 12, sihaam: { wife: 3, mothersMother: 2, father: 7 }, blocked: ['fathersMother'] },
  { name: 'زوجة وجدتان (رد)', lesson: 12, case: { wife: 1, mothersMother: 1, fathersMother: 1 }, baseAsl: 12, kind: 'radd', finalAsl: 8, sihaam: { wife: 2, mothersMother: 3, fathersMother: 3 } },
  // L13
  { name: 'زوج وأخت شقيقة وأم (عول 8)', lesson: 13, case: { husband: 1, fullSister: 1, mother: 1 }, baseAsl: 6, kind: 'awl', finalAsl: 8, sihaam: { husband: 3, fullSister: 3, mother: 2 } },
  { name: 'زوجة وأختان شقيقتان وأم (عول 13)', lesson: 13, case: { wife: 1, fullSister: 2, mother: 1 }, baseAsl: 12, kind: 'awl', finalAsl: 13, sihaam: { wife: 3, fullSister: 8, mother: 2 } },
  { name: 'زوج وأخت شقيقة وأخ شقيق', lesson: 13, case: { husband: 1, fullSister: 1, fullBrother: 1 }, baseAsl: 2, kind: 'adila', finalAsl: 6, sihaam: { husband: 3, fullBrother: 2, fullSister: 1 } },
  { name: 'زوج و3 أخوات شقيقات وبنت', lesson: 13, case: { husband: 1, fullSister: 3, daughter: 1 }, baseAsl: 4, kind: 'adila', finalAsl: 12, sihaam: { husband: 3, daughter: 6, fullSister: 3 } },
  { name: 'المسألة المشتركة', lesson: 13, case: { husband: 1, mother: 1, matBrother: 3, fullBrother: 1, fullSister: 1 }, baseAsl: 6, kind: 'adila', finalAsl: 30, sihaam: { husband: 15, mother: 5, matBrother: 6, fullBrother: 2, fullSister: 2 } },
  // L14
  { name: 'زوجة وأختان لأب (رد)', lesson: 14, case: { wife: 1, patSister: 2 }, baseAsl: 12, kind: 'radd', finalAsl: 8, sihaam: { wife: 2, patSister: 6 } },
  { name: 'زوج وأخت شقيقة وأخت لأب (عول 7)', lesson: 14, case: { husband: 1, fullSister: 1, patSister: 1 }, baseAsl: 6, kind: 'awl', finalAsl: 7, sihaam: { husband: 3, fullSister: 3, patSister: 1 } },
  { name: 'زوجة و4 بنات و3 أخوات لأب', lesson: 14, case: { wife: 1, daughter: 4, patSister: 3 }, baseAsl: 24, kind: 'adila', finalAsl: 72, sihaam: { wife: 9, daughter: 48, patSister: 15 } },
  { name: 'بنت وأخت شقيقة وأخت لأب', lesson: 14, case: { daughter: 1, fullSister: 1, patSister: 1 }, baseAsl: 2, kind: 'adila', finalAsl: 2, sihaam: { daughter: 1, fullSister: 1 }, blocked: ['patSister'] },
  // L15
  { name: 'زوجة وأخ لأم وأم (رد)', lesson: 15, case: { wife: 1, matBrother: 1, mother: 1 }, baseAsl: 12, kind: 'radd', finalAsl: 4, sihaam: { wife: 1, matBrother: 1, mother: 2 } },
  { name: 'زوجة و3 إخوة لأم وبنت بنت', lesson: 15, case: { wife: 1, matBrother: 3, daughtersDaughter: 1 }, baseAsl: 12, kind: 'radd', finalAsl: 4, sihaam: { wife: 1, matBrother: 3 } },
  { name: 'أخ لأم وعم شقيق', lesson: 15, case: { matBrother: 1, fullUncle: 1 }, baseAsl: 6, kind: 'adila', finalAsl: 6, sihaam: { matBrother: 1, fullUncle: 5 } },
  { name: 'أختان لأم وأخ شقيق', lesson: 15, case: { matSister: 2, fullBrother: 1 }, baseAsl: 3, kind: 'adila', finalAsl: 6, sihaam: { matSister: 2, fullBrother: 4 } },
  // L16 العول
  { name: 'عول إلى 9', lesson: 16, case: { husband: 1, fullSister: 2, mother: 1, matBrother: 1 }, baseAsl: 6, kind: 'awl', finalAsl: 9, sihaam: { husband: 3, fullSister: 4, mother: 1, matBrother: 1 } },
  { name: 'عول إلى 10', lesson: 16, case: { husband: 1, fullSister: 2, mother: 1, matBrother: 2 }, baseAsl: 6, kind: 'awl', finalAsl: 10, sihaam: { husband: 3, fullSister: 4, mother: 1, matBrother: 2 } },
  { name: 'عول إلى 15', lesson: 16, case: { wife: 1, fullSister: 2, mother: 1, matSister: 1 }, baseAsl: 12, kind: 'awl', finalAsl: 15, sihaam: { wife: 3, fullSister: 8, mother: 2, matSister: 2 } },
  { name: 'عول إلى 17', lesson: 16, case: { wife: 1, fullSister: 2, mother: 1, matSister: 2 }, baseAsl: 12, kind: 'awl', finalAsl: 17, sihaam: { wife: 3, fullSister: 8, mother: 2, matSister: 4 } },
  { name: 'المنبرية (عول 27)', lesson: 16, case: { wife: 1, daughter: 2, mother: 1, father: 1 }, baseAsl: 24, kind: 'awl', finalAsl: 27, sihaam: { wife: 3, daughter: 16, mother: 4, father: 4 } },
  { name: 'زوج وأختان بمبلغ', lesson: 16, case: { husband: 1, fullSister: 2 }, baseAsl: 6, kind: 'awl', finalAsl: 7, sihaam: { husband: 3, fullSister: 4 }, estate: 21_000_000, amounts: { husband: 9_000_000, fullSister: 12_000_000 } },
  // L17 الرد
  { name: 'بنت ابن وأم أب', lesson: 17, case: { sonsDaughter: 1, fathersMother: 1 }, baseAsl: 6, kind: 'radd', finalAsl: 4, sihaam: { sonsDaughter: 3, fathersMother: 1 } },
  { name: 'بنت وبنت ابن', lesson: 17, case: { daughter: 1, sonsDaughter: 1 }, baseAsl: 6, kind: 'radd', finalAsl: 4, sihaam: { daughter: 3, sonsDaughter: 1 } },
  { name: 'زوجة وبنت وأم (الجامع 32)', lesson: 17, case: { wife: 1, daughter: 1, mother: 1 }, baseAsl: 24, kind: 'radd', finalAsl: 32, sihaam: { wife: 4, daughter: 21, mother: 7 } },
  // L18 المبالغ
  { name: 'زوجة وأب وابنان بمبلغ', lesson: 18, case: { wife: 1, father: 1, son: 2 }, baseAsl: 24, kind: 'adila', finalAsl: 48, sihaam: { wife: 6, father: 8, son: 34 }, estate: 48_000_000, amounts: { wife: 6_000_000, father: 8_000_000, son: 34_000_000 } },
  { name: 'زوجة وجد وأخ وأخت لأب وإخوة لأم', lesson: 18, case: { wife: 1, fathersFather: 1, patBrother: 1, patSister: 1, matBrother: 1, matSister: 1 }, baseAsl: 4, kind: 'adila', finalAsl: 20, sihaam: { wife: 5, fathersFather: 6, patBrother: 6, patSister: 3 }, blocked: ['matBrother', 'matSister'], estate: 12_000_000, amounts: { wife: 3_000_000, fathersFather: 3_600_000, patBrother: 3_600_000, patSister: 1_800_000 } },
  // Booklet p.72 corrects to 24 (×4 heads). Minimal correct تصحيح is 12: الثلث = 2 سهمان على 4 رؤوس → توافق بالنصف → ×2.
  // Amounts are identical either way. Reported to Hasan.
  { name: 'المشتركة بمبلغ', lesson: 18, case: { husband: 1, mother: 1, matBrother: 2, fullBrother: 1, fullSister: 1 }, baseAsl: 6, kind: 'adila', finalAsl: 12, sihaam: { husband: 6, mother: 2, matBrother: 2, fullBrother: 1, fullSister: 1 }, estate: 96_000_000, amounts: { husband: 48_000_000, mother: 16_000_000, matBrother: 16_000_000, fullBrother: 8_000_000, fullSister: 8_000_000 } },
  // L19–20 التمارين
  { name: 'تمرين 4: بنت وأم وابن ابن وأخت شقيقة', lesson: 19, case: { daughter: 1, mother: 1, sonsSon: 1, fullSister: 1 }, baseAsl: 6, kind: 'adila', finalAsl: 6, sihaam: { daughter: 3, mother: 1, sonsSon: 2 }, blocked: ['fullSister'] },
  { name: 'تمرين 5: زوجتان وأب وأم و3 أبناء و5 بنات', lesson: 20, case: { wife: 2, father: 1, mother: 1, son: 3, daughter: 5 }, baseAsl: 24, kind: 'adila', finalAsl: 528, sihaam: { wife: 66, father: 88, mother: 88, son: 156, daughter: 130 }, estate: 120_000_000, amounts: { wife: 15_000_000, father: 20_000_000, mother: 20_000_000 } },
  { name: 'تمرين 6: زوج وبنت ابن وأب وجدتان وابن ابن ابن', lesson: 20, case: { husband: 1, sonsDaughter: 1, father: 1, mothersMother: 1, fathersMother: 1, sonsSonsSon: 1 }, baseAsl: 12, kind: 'awl', finalAsl: 13, sihaam: { husband: 3, sonsDaughter: 6, father: 2, mothersMother: 2, sonsSonsSon: 0 }, blocked: ['fathersMother'] },
  { name: 'تمرين 7: أم وجد وأخت شقيقة وأختان لأب وأختان لأم وابن أخ', lesson: 20, case: { mother: 1, fathersFather: 1, fullSister: 1, patSister: 2, matSister: 2, fullNephew: 1 }, baseAsl: 6, kind: 'adila', finalAsl: 6, sihaam: { mother: 1, fathersFather: 2, fullSister: 3, patSister: 0 }, blocked: ['matSister', 'fullNephew'], estate: 60_000_000, amounts: { mother: 10_000_000, fathersFather: 20_000_000, fullSister: 30_000_000, patSister: 0 } },
];
