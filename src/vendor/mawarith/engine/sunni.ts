// Sunni (جمهور) solver, following the booklet's rulings.
// Grandfather with siblings: the booklet's method (best of السدس and المقاسمة, with المعادّة).
// Option `jadThird` adds the jumhur «ثلث الكل / ثلث الباقي» option, which the booklet mentions as a note.

import { Fraction, F } from './fraction';
import { type Case, type HeirKey, type HeirResult, type Solution, LABEL_AR, validateCase } from './heirs';
import { finalize, type Role } from './finalize';

export interface SunniOptions {
  jadThird?: boolean;
  /** Iraqi law, booklet ex.6 «الحل الثاني»: بنت الابن بحكم البنت في م 91. */
  grandDaughterAsDaughter?: boolean;
  /** Teaching view «قبل التشريك»: do not apply المسألة المشتركة. */
  noMushtaraka?: boolean;
}
type Mode = 'sunni' | 'iraqi';

const SIBS: HeirKey[] = ['fullBrother', 'fullSister', 'patBrother', 'patSister', 'matBrother', 'matSister'];

export function solveSunni(c: Case, opts: SunniOptions = {}): Solution {
  return solveSunniLike(c, opts, 'sunni');
}

/** Shared core. mode 'iraqi' applies Iraqi Personal Status Law arts. 89/4 and 91/2 (wajiba is in iraqi.ts). */
export function solveSunniLike(c: Case, opts: SunniOptions, mode: Mode): Solution {
  validateCase(c);
  const n = (k: HeirKey) => c[k] ?? 0;
  const roles = new Map<HeirKey, Role>();
  const set = (k: HeirKey, r: Role) => { if (n(k) > 0) roles.set(k, r); };
  const block = (k: HeirKey, by: HeirKey[], basis = 'محجوب') => set(k, { blockedBy: by, basis });
  const notes: string[] = [];

  // ── Non-heirs (ذوو الأرحام) ──
  for (const k of ['daughtersSon', 'daughtersDaughter', 'mothersFather'] as HeirKey[])
    set(k, { excluded: true, basis: 'من ذوي الأرحام — لا يرث مع أصحاب الفروض والعصبات' });

  // ── Descendants through sons ──
  const levels: [HeirKey, HeirKey][] = [['son', 'daughter'], ['sonsSon', 'sonsDaughter'], ['sonsSonsSon', 'sonsSonsDaughter']];
  const minM = levels.findIndex(([m]) => n(m) > 0); // -1 = none
  const maleDescKey = minM >= 0 ? levels[minM]![0] : undefined;
  let taken: 'none' | 'half' | 'full' = 'none';
  const femaleFardHolders: HeirKey[] = [];
  levels.forEach(([m, f], i) => {
    if (minM >= 0 && i > minM) {
      block(m, [maleDescKey!]);
      block(f, [maleDescKey!]);
      return;
    }
    if (i === minM) {
      set(m, { asaba: { rank: 1, weight: 2 }, basis: 'عصبة بالنفس' });
      set(f, { asaba: { rank: 1, weight: 1 }, basis: 'عصبة بالغير (للذكر مثل حظ الأنثيين)' });
      return;
    }
    if (n(f) === 0) return;
    if (taken === 'none') {
      const one = n(f) === 1;
      set(f, { fard: one ? F(1, 2) : F(2, 3), basis: one ? 'النصف: انفرادها وعدم المعصّب' : 'الثلثان: التعدد وعدم المعصّب' });
      taken = one ? 'half' : 'full';
      femaleFardHolders.push(f);
    } else if (taken === 'half') {
      set(f, { fard: F(1, 6), basis: 'السدس تكملة للثلثين' });
      taken = 'full';
      femaleFardHolders.push(f);
    } else if (maleDescKey) {
      set(f, { asaba: { rank: 1, weight: 1 }, basis: 'عصبة بالغير مع من هو أنزل منها (القريب المبارك)' });
    } else {
      block(f, [...femaleFardHolders], 'محجوبة باستكمال الثلثين');
    }
  });
  const hasMaleDesc = !!maleDescKey;
  const hasFemaleDesc = femaleFardHolders.length > 0;
  const hasDesc = hasMaleDesc || hasFemaleDesc;

  // ── Iraqi law art. 91/2: daughter(s) with no son take the remainder like a son ──
  let art91: HeirKey | undefined;
  if (mode === 'iraqi' && !n('son')) {
    const topF: HeirKey | undefined = n('daughter') ? 'daughter' : opts.grandDaughterAsDaughter && !n('sonsSon') && n('sonsDaughter') ? 'sonsDaughter' : undefined;
    if (topF) {
      art91 = topF;
      set(topF, { asaba: { rank: 1, weight: 1 }, basis: 'م 91/2: تأخذ الباقي بعد الأبوين والزوج كما يأخذه الابن' });
      for (const k of ['sonsSon', 'sonsDaughter', 'sonsSonsSon', 'sonsSonsDaughter'] as HeirKey[])
        if (k !== topF) block(k, [topF], 'م 91/2: البنت بمنزلة الابن تحجب من دونها');
      notes.push('القانون العراقي م 91/2: البنت عند عدم الابن تأخذ الباقي بمنزلة الابن');
    }
  }

  // ── Spouses ──
  set('husband', { fard: hasDesc ? F(1, 4) : F(1, 2), basis: hasDesc ? 'الربع لوجود الفرع الوارث' : 'النصف لعدم الفرع الوارث', spouse: true });
  set('wife', { fard: hasDesc ? F(1, 8) : F(1, 4), basis: hasDesc ? 'الثمن لوجود الفرع الوارث' : 'الربع لعدم الفرع الوارث', spouse: true });
  const spouseKey: HeirKey | undefined = n('husband') ? 'husband' : n('wife') ? 'wife' : undefined;

  // ── Father / grandfather ──
  const asl = n('father') ? 'father' : n('fathersFather') ? 'fathersFather' : undefined; // الأصل الذكر
  if (n('father') && n('fathersFather')) block('fathersFather', ['father']);
  if (asl) {
    const r: Role = hasMaleDesc || art91
      ? { fard: F(1, 6), basis: art91 ? 'السدس فقط (م 91/2: البنت تأخذ الباقي)' : 'السدس فرضاً لوجود الفرع الوارث المذكر' }
      : hasFemaleDesc
        ? { fard: F(1, 6), asaba: { rank: 2, weight: 1 }, basis: 'السدس فرضاً والباقي تعصيباً (فرع وارث مؤنث)' }
        : { asaba: { rank: 2, weight: 1 }, basis: 'الباقي تعصيباً لعدم الفرع الوارث' };
    set(asl, r);
  }

  // ── Mother & grandmothers ──
  const sibCount = SIBS.reduce((s, k) => s + n(k), 0);
  const umariyya = n('mother') && n('father') && spouseKey && !hasDesc && sibCount < 2;
  if (n('mother')) {
    if (umariyya) {
      const sp = roles.get(spouseKey!)!.fard!;
      set('mother', { fard: Fraction.ONE.sub(sp).divInt(3), inBase: false, basis: 'ثلث الباقي بعد فرض الزوج (العمرية)' });
      notes.push(spouseKey === 'husband' ? 'العمرية الثانية: زوج وأم وأب' : 'العمرية الأولى: زوجة وأم وأب');
    } else {
      const sixth = hasDesc || sibCount >= 2;
      set('mother', {
        fard: sixth ? F(1, 6) : F(1, 3),
        basis: sixth ? (hasDesc ? 'السدس لوجود الفرع الوارث' : 'السدس لوجود جمع من الإخوة (ولو كانوا محجوبين)') : 'الثلث لعدم الفرع الوارث وجمع الإخوة',
      });
    }
  }
  const grannies: HeirKey[] = [];
  if (n('mother')) {
    for (const g of ['mothersMother', 'fathersMother', 'mothersMothersMother'] as HeirKey[]) block(g, ['mother'], 'الأم تحجب كل الجدات');
  } else {
    if (n('mothersMother') && art91 && n('father')) block('mothersMother', ['father'], 'م 89: الأبوان (الطبقة الأولى) يحجبان الجدات');
    else if (n('mothersMother')) { grannies.push('mothersMother'); block('mothersMothersMother', ['mothersMother'], 'القربى تحجب البعدى'); }
    else if (n('mothersMothersMother')) grannies.push('mothersMothersMother');
    if (n('fathersMother')) {
      if (n('father')) block('fathersMother', ['father'], 'الأب يحجب أمه (من أدلى بواسطة حجبته)');
      else grannies.push('fathersMother');
    }
  }
  if (grannies.length) {
    const each = F(1, 6).divInt(grannies.length);
    for (const g of grannies) set(g, { fard: each, baseDen: 6n, classFard: F(1, 6), basis: grannies.length > 1 ? 'السدس مشتركاً بين الجدات' : 'السدس' });
  }

  // ── Uterine siblings ──
  const u = n('matBrother') + n('matSister');
  const uterineBlockers: HeirKey[] = [
    ...(levels.flat() as HeirKey[]).filter((k) => roles.get(k) && !roles.get(k)!.blockedBy),
    ...(asl ? [asl as HeirKey] : []),
  ];
  const uterine: HeirKey[] = ['matBrother', 'matSister'];
  if (u) {
    if (uterineBlockers.length) for (const k of uterine) block(k, uterineBlockers, 'يُحجب الإخوة لأم بالفرع الوارث والأصل الوارث المذكر');
    else for (const k of uterine) set(k, { fard: (u === 1 ? F(1, 6) : F(1, 3)).mulInt(n(k)).divInt(u), baseDen: u === 1 ? 6n : 3n, classFard: u === 1 ? F(1, 6) : F(1, 3), basis: u === 1 ? 'السدس لانفراده' : 'الثلث بالتساوي بين الذكر والأنثى' });
  }

  // ── Full / paternal siblings ──
  const fullPat: HeirKey[] = ['fullBrother', 'fullSister', 'patBrother', 'patSister'];
  const others: HeirKey[] = ['fullNephew', 'patNephew', 'fullUncle', 'patUncle', 'fullCousin', 'patCousin'];
  const jadWithSiblings = !n('father') && n('fathersFather') > 0 && !hasMaleDesc && !art91 && fullPat.some((k) => n(k) > 0);

  if (n('father')) for (const k of fullPat) block(k, ['father'], 'الأب يحجب الإخوة');
  else if (hasMaleDesc || art91) for (const k of fullPat) block(k, [(art91 ?? maleDescKey)!], art91 ? 'م 91/2: البنت بمنزلة الابن تحجب الإخوة' : 'الفرع الوارث المذكر يحجب الإخوة');
  else if (jadWithSiblings) {
    // handled after other fards are known
  } else {
    if (n('fullBrother')) {
      set('fullBrother', { asaba: { rank: 4, weight: 2 }, basis: 'عصبة بالنفس' });
      set('fullSister', { asaba: { rank: 4, weight: 1 }, basis: 'عصبة بالغير مع الأخ الشقيق' });
      block('patBrother', ['fullBrother']);
      block('patSister', ['fullBrother']);
    } else if (n('fullSister')) {
      if (hasFemaleDesc) {
        set('fullSister', { asaba: { rank: 4, weight: 1 }, basis: 'عصبة مع الغير (الأخوات مع البنات عصبات)' });
        block('patBrother', ['fullSister'], 'الشقيقة العصبة مع الغير تحجب ما يحجبه الأخ الشقيق');
        block('patSister', ['fullSister'], 'الشقيقة العصبة مع الغير تحجب ما يحجبه الأخ الشقيق');
      } else {
        const one = n('fullSister') === 1;
        set('fullSister', { fard: one ? F(1, 2) : F(2, 3), basis: one ? 'النصف' : 'الثلثان' });
        if (mode === 'iraqi') {
          block('patBrother', ['fullSister'], 'م 89/4: الشقيقة تحجب كالأخ الشقيق');
          block('patSister', ['fullSister'], 'م 89/4: الشقيقة تحجب كالأخ الشقيق');
        }
      }
    }
    const fsFard = roles.get('fullSister')?.fard;
    if (!n('fullBrother') && !(n('fullSister') && hasFemaleDesc) && !(mode === 'iraqi' && n('fullSister'))) {
      if (n('patBrother')) {
        set('patBrother', { asaba: { rank: 5, weight: 2 }, basis: 'عصبة بالنفس' });
        set('patSister', { asaba: { rank: 5, weight: 1 }, basis: 'عصبة بالغير مع الأخ لأب' });
      } else if (n('patSister')) {
        if (fsFard) {
          if (n('fullSister') === 1) set('patSister', { fard: F(1, 6), basis: 'السدس تكملة للثلثين مع الشقيقة' });
          else block('patSister', ['fullSister'], 'محجوبة باستكمال الشقيقتين الثلثين');
        } else if (hasFemaleDesc) {
          set('patSister', { asaba: { rank: 5, weight: 1 }, basis: 'عصبة مع الغير' });
        } else {
          const one = n('patSister') === 1;
          set('patSister', { fard: one ? F(1, 2) : F(2, 3), basis: one ? 'النصف' : 'الثلثان' });
        }
      }
    }
  }

  // ── Remote agnates ──
  const fs = roles.get('fullSister');
  const iraqiSisterBlocks = mode === 'iraqi' && fs && !fs.blockedBy && !fs.excluded;
  others.forEach((k, i) => {
    if (!n(k)) return;
    if (art91) block(k, [art91], 'م 91/2: البنت بمنزلة الابن');
    else if (iraqiSisterBlocks && !jadWithSiblings) block(k, ['fullSister'], 'م 89/4: الشقيقة تحجب كالأخ الشقيق');
    else set(k, { asaba: { rank: 6 + i, weight: 1 }, basis: 'عصبة بالنفس' });
  });

  if (jadWithSiblings) {
    return mode === 'iraqi' ? jadSiblingsIraqi(c, roles, notes, uterine, others) : jadSiblings(c, roles, notes, opts, uterine, others);
  }

  // ── Mushtaraka ──
  const fards = [...roles.values()].filter((r) => r.fard && !r.blockedBy);
  const fardTotal = Fraction.sum(fards.map((r) => r.fard!));
  if (
    !opts.noMushtaraka && n('husband') && (n('mother') || grannies.length) && u >= 2 && n('fullBrother') && !hasDesc && !asl &&
    !roles.get('matBrother')?.blockedBy && !roles.get('matSister')?.blockedBy && fardTotal.eq(Fraction.ONE)
  ) {
    const heads = u + n('fullBrother') + n('fullSister');
    const each = F(1, 3).divInt(heads);
    for (const k of [...uterine, 'fullBrother', 'fullSister'] as HeirKey[])
      if (n(k)) set(k, { fard: each.mulInt(n(k)), baseDen: 3n, classFard: F(1, 3), basis: 'التشريك في الثلث بالتساوي (المسألة المشتركة)', mushtaraka: true });
    notes.push('المسألة المشتركة: شارك الأشقاءُ الإخوةَ لأم في الثلث لأنهم أبناء أم واحدة');
  }

  return finalize(mode, c, roles, notes);
}

/** Iraqi law: grandfather shares with siblings as a brother (plain المقاسمة); a full sibling blocks paternal ones (م 89/4). */
function jadSiblingsIraqi(c: Case, roles: Map<HeirKey, Role>, notes: string[], uterine: HeirKey[], others: HeirKey[]): Solution {
  const n = (k: HeirKey) => c[k] ?? 0;
  for (const k of [...uterine, ...others]) if (n(k)) roles.set(k, { blockedBy: ['fathersFather'], basis: 'محجوب بالجد' });
  const full = n('fullBrother') + n('fullSister') > 0;
  const [b, s]: [HeirKey, HeirKey] = full ? ['fullBrother', 'fullSister'] : ['patBrother', 'patSister'];
  if (full) for (const k of ['patBrother', 'patSister'] as HeirKey[]) if (n(k)) roles.set(k, { blockedBy: n('fullBrother') ? ['fullBrother'] : ['fullSister'], basis: 'م 89/4: الشقيق والشقيقة يحجبان الإخوة لأب' });
  roles.set('fathersFather', { asaba: { rank: 3, weight: 2 }, basis: 'المقاسمة: الجد كأخ (للذكر مثل حظ الأنثيين)' });
  if (n(b)) roles.set(b, { asaba: { rank: 3, weight: 2 }, basis: 'يقاسم الجد' });
  if (n(s)) roles.set(s, { asaba: { rank: 3, weight: 1 }, basis: 'تقاسم الجد (للذكر مثل حظ الأنثيين)' });
  notes.push('القانون العراقي: الجد يقاسم الإخوة كأخ');
  return finalize('iraqi', c, roles, notes);
}

function jadSiblings(c: Case, roles: Map<HeirKey, Role>, notes: string[], opts: SunniOptions, uterine: HeirKey[], others: HeirKey[]): Solution {
  const n = (k: HeirKey) => c[k] ?? 0;
  for (const k of [...uterine, ...others]) if (n(k)) roles.set(k, { blockedBy: ['fathersFather'], basis: 'محجوب بالجد' });
  const fardOthers = Fraction.sum([...roles.values()].filter((r) => r.fard && !r.blockedBy && r !== roles.get('fathersFather')).map((r) => r.fard!));
  const R = Fraction.ONE.sub(fardOthers);
  const units = 2 + 2 * n('fullBrother') + n('fullSister') + 2 * n('patBrother') + n('patSister');
  const sixth = F(1, 6);
  const muq = R.mulInt(2).divInt(units);
  const opts3: [string, Fraction][] = [['السدس', sixth], ['المقاسمة', muq]];
  if (opts.jadThird) opts3.push([fardOthers.isZero() ? 'ثلث الكل' : 'ثلث الباقي', fardOthers.isZero() ? F(1, 3) : R.divInt(3)]);
  let best = opts3[0]!;
  for (const o of opts3) if (o[1].gt(best[1])) best = o;
  const J = best[1];
  roles.set('fathersFather', best[0] === 'السدس'
    ? { fard: sixth, basis: 'السدس: أفضل له من المقاسمة' }
    : best[0] === 'ثلث الكل'
      ? { fard: J, fixedShare: J, basis: 'ثلث الكل: أفضل له (قول الجمهور)' }
      : { fixedShare: J, basis: `${best[0]}: أفضل له (يُعدّ كأخ مع الإخوة)` });
  notes.push(`الجد مع الإخوة: السدس = 1/6، المقاسمة = ${muq}${opts.jadThird ? '، الثلث' : ''} → أخذ ${best[0]}`);

  let S = R.sub(J);
  if (S.lt(Fraction.ZERO)) S = Fraction.ZERO;
  const share2to1 = (keys: [HeirKey, HeirKey], amount: Fraction, basis: string) => {
    const w = 2 * n(keys[0]) + n(keys[1]);
    if (n(keys[0])) roles.set(keys[0], { fixedShare: amount.mulInt(2 * n(keys[0])).divInt(w), basis });
    if (n(keys[1])) roles.set(keys[1], { fixedShare: amount.mulInt(n(keys[1])).divInt(w), basis });
  };
  const fullUnits = 2 * n('fullBrother') + n('fullSister');
  const patPresent = n('patBrother') + n('patSister') > 0;
  if (n('fullBrother')) {
    share2to1(['fullBrother', 'fullSister'], S, 'الباقي بعد الجد للذكر مثل حظ الأنثيين');
    for (const k of ['patBrother', 'patSister'] as HeirKey[]) if (n(k)) roles.set(k, { fixedShare: Fraction.ZERO, basis: 'عُدّ على الجد ثم سقط بالأخ الشقيق (المعادّة)' });
  } else if (n('fullSister')) {
    const fsFard = n('fullSister') === 1 ? F(1, 2) : F(2, 3);
    const fsGet = S.lt(fsFard) ? S : fsFard;
    roles.set('fullSister', { fard: patPresent ? fsFard : undefined, fixedShare: patPresent ? fsGet : S, basis: patPresent ? 'تأخذ فرضها مما بقي بعد الجد (المعادّة)' : 'عصبة مع الجد' });
    const rest = patPresent ? S.sub(fsGet) : Fraction.ZERO;
    if (patPresent) {
      share2to1(['patBrother', 'patSister'], rest, rest.isZero() ? 'عُدّت على الجد ثم سقطت' : 'الباقي بعد فرض الشقيقة');
    }
  } else if (fullUnits === 0) {
    share2to1(['patBrother', 'patSister'], S, 'الباقي بعد الجد للذكر مثل حظ الأنثيين');
  }
  return finalize('sunni', c, roles, notes);
}

export { LABEL_AR };
export type { HeirResult };
