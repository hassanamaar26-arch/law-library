// Ja'fari (إمامي) solver, following the booklet: inheritance by طبقات, no تعصيب (the remainder goes by قرابة),
// no عول (a shortfall falls on daughters / sisters), radd to blood heirs, mother's حجب needs the father alive.
// Grandchildren take their parent's place (son-line as a son, daughter-line as a daughter) — one parent per line assumed.

import { Fraction, F } from './fraction';
import { type Case, type HeirKey, type Solution, validateCase } from './heirs';
import { finalize, type Role } from './finalize';

export function solveJafari(c: Case): Solution {
  validateCase(c);
  const n = (k: HeirKey) => c[k] ?? 0;
  const roles = new Map<HeirKey, Role>();
  const set = (k: HeirKey, r: Role) => { if (n(k) > 0) roles.set(k, r); };
  const block = (k: HeirKey, by: HeirKey[], basis: string) => set(k, { blockedBy: by, basis });
  const notes: string[] = [];
  const present = (ks: HeirKey[]) => ks.filter((k) => n(k) > 0);

  // ── Class 1: parents + descendants (nearest degree first) ──
  const degrees: { sonLine: HeirKey[]; daughterLine: HeirKey[] }[] = [
    { sonLine: ['son'], daughterLine: ['daughter'] },
    { sonLine: ['sonsSon', 'sonsDaughter'], daughterLine: ['daughtersSon', 'daughtersDaughter'] },
    { sonLine: ['sonsSonsSon', 'sonsSonsDaughter'], daughterLine: [] },
  ];
  const nearest = degrees.findIndex((d) => present([...d.sonLine, ...d.daughterLine]).length > 0);
  const parents = present(['father', 'mother']);
  const class1 = nearest >= 0 || parents.length > 0;
  let hasDesc = false;
  let sonLineKeys: HeirKey[] = [];
  let daughterLineKeys: HeirKey[] = [];
  if (nearest >= 0) {
    hasDesc = true;
    const d = degrees[nearest]!;
    const nearKeys = present([...d.sonLine, ...d.daughterLine]);
    degrees.forEach((dd, i) => {
      if (i > nearest) for (const k of [...dd.sonLine, ...dd.daughterLine]) block(k, nearKeys, 'الأقرب درجة يحجب الأبعد');
    });
    if (nearest === 0) {
      sonLineKeys = present(['son']);
      daughterLineKeys = present(['daughter']);
    } else {
      sonLineKeys = present(d.sonLine);
      daughterLineKeys = present(d.daughterLine);
    }
  }
  const male = (k: HeirKey) => ['son', 'sonsSon', 'sonsSonsSon', 'daughtersSon'].includes(k);

  // ── Spouses ──
  set('husband', { fard: hasDesc ? F(1, 4) : F(1, 2), basis: hasDesc ? 'الربع لوجود الولد' : 'النصف لعدم الولد', spouse: true });
  set('wife', { fard: hasDesc ? F(1, 8) : F(1, 4), basis: hasDesc ? 'الثمن لوجود الولد' : 'الربع لعدم الولد', spouse: true });

  if (class1) {
    for (const k of ['fathersFather', 'fathersMother', 'mothersMother', 'mothersFather', 'mothersMothersMother',
      'fullBrother', 'fullSister', 'patBrother', 'patSister', 'matBrother', 'matSister', 'fullNephew', 'patNephew',
      'fullUncle', 'patUncle', 'fullCousin', 'patCousin'] as HeirKey[])
      block(k, [...parents, ...sonLineKeys, ...daughterLineKeys], 'يُحجب بوجود أحد ورثة الطبقة الأولى');

    // Mother's حجب by brothers needs the father alive.
    const fb = n('fullBrother') + n('patBrother');
    const fs = n('fullSister') + n('patSister');
    const hajib = n('father') > 0 && (fb >= 2 || (fb === 1 && fs >= 2) || fs >= 4);
    if (n('mother')) {
      const sixth = hasDesc || hajib;
      set('mother', {
        fard: sixth ? F(1, 6) : F(1, 3),
        noRadd: hajib && !hasDesc,
        basis: hasDesc ? 'السدس لوجود الولد' : hajib ? 'السدس: حجبها الإخوة بشرط وجود الأب' : 'الثلث لعدم الولد والحاجب',
      });
    }
    if (n('father')) set('father', hasDesc
      ? { fard: F(1, 6), basis: 'السدس لوجود الولد' }
      : { asaba: { rank: 2, weight: 1 }, basis: 'الباقي بالقرابة' });

    // Children: son-line present → remainder by قرابة (2:1). Otherwise daughter-line fard.
    const anySonLine = sonLineKeys.length > 0;
    if (anySonLine) {
      for (const k of sonLineKeys) set(k, { asaba: { rank: 1, weight: male(k) ? 2 : 1 }, basis: nearest === 0 ? 'الباقي بالقرابة للذكر مثل حظ الأنثيين' : 'يأخذ نصيب من يتقرّب به (الابن) بالقرابة' });
      for (const k of daughterLineKeys) set(k, { asaba: { rank: 1, weight: male(k) ? 2 : 1 }, basis: 'بالقرابة مع الأبناء' });
      if (nearest > 0 && daughterLineKeys.length) {
        // two lines: son-line takes as a son (2), daughter-line as a daughter (1)
        const sw = sonLineKeys.reduce((s, k) => s + (male(k) ? 2 : 1) * n(k), 0);
        const dw = daughterLineKeys.reduce((s, k) => s + (male(k) ? 2 : 1) * n(k), 0);
        for (const k of sonLineKeys) roles.get(k)!.asaba!.weight = (male(k) ? 2 : 1) * 2 * dw;
        for (const k of daughterLineKeys) roles.get(k)!.asaba!.weight = (male(k) ? 2 : 1) * sw;
      }
    } else if (daughterLineKeys.length && nearest > 0) {
      // booklet: grandchildren through a daughter take «الباقي قرابة» (no fard of their own)
      for (const k of daughterLineKeys) set(k, { asaba: { rank: 1, weight: male(k) ? 2 : 1 }, basis: 'الباقي بالقرابة (يأخذ نصيب من يتقرّب به)' });
    } else if (daughterLineKeys.length) {
      const count = nearest === 0 ? n('daughter') : 1;
      const fard = count === 1 ? F(1, 2) : F(2, 3);
      const w = daughterLineKeys.reduce((s, k) => s + (male(k) ? 2 : 1) * n(k), 0);
      for (const k of daughterLineKeys)
        set(k, { fard: fard.mulInt((male(k) ? 2 : 1) * n(k)).divInt(w), baseDen: fard.d, classFard: daughterLineKeys.length > 1 ? fard : undefined, basis: nearest === 0 ? (count === 1 ? 'النصف' : 'الثلثان') : 'نصيب البنت التي يتقرّب بها (النصف)' });
    }
    shortfallOn(roles, daughterLineKeys, notes);
    return finalize('jafari', c, roles, notes, { raddToHusbandAlone: true });
  }

  // ── Class 2: grandparents + siblings (+ nephews) ──
  const matSide = present(['matBrother', 'matSister']);
  const matGP = n('mothersMother') || n('mothersFather') ? present(['mothersMother', 'mothersFather']) : present(['mothersMothersMother']);
  if (n('mothersMothersMother') && (n('mothersMother') || n('mothersFather'))) block('mothersMothersMother', present(['mothersMother', 'mothersFather']), 'الأقرب من الأجداد يحجب الأبعد');
  const fullSibs = present(['fullBrother', 'fullSister']);
  const patSibs = fullSibs.length ? [] : present(['patBrother', 'patSister']);
  if (fullSibs.length) for (const k of ['patBrother', 'patSister'] as HeirKey[]) block(k, fullSibs, 'الإخوة الأشقاء يحجبون الإخوة لأب');
  const anySib = present(['fullBrother', 'fullSister', 'patBrother', 'patSister', 'matBrother', 'matSister']).length > 0;
  const nephews = anySib ? [] : present(n('fullNephew') ? ['fullNephew'] : ['patNephew']);
  if (anySib) for (const k of ['fullNephew', 'patNephew'] as HeirKey[]) block(k, present(['fullBrother', 'fullSister', 'patBrother', 'patSister', 'matBrother', 'matSister']), 'الإخوة يحجبون أبناءهم');
  else if (n('fullNephew')) block('patNephew', ['fullNephew'], 'ابن الأخ الشقيق يحجب ابن الأخ لأب');
  const patGP = present(['fathersFather', 'fathersMother']);
  const maternal = [...matSide, ...matGP];
  const paternal = [...fullSibs, ...patSibs, ...patGP, ...nephews];
  const class2 = maternal.length + paternal.length > 0;

  if (class2) {
    for (const k of ['fullUncle', 'patUncle', 'fullCousin', 'patCousin'] as HeirKey[]) block(k, [...maternal, ...paternal], 'يُحجب بوجود أحد ورثة الطبقة الثانية');
    // maternal side: one uterine sibling alone → 1/6, otherwise 1/3, equally by heads
    if (maternal.length && !paternal.length && matGP.length) {
      // only the mother's side: grandparents inherit by قرابة, all equally (booklet L12)
      for (const k of maternal) set(k, { asaba: { rank: 3, weight: 1 }, basis: 'الباقي بالقرابة بالتساوي (جهة الأم)' });
    } else if (maternal.length) {
      const heads = maternal.reduce((s, k) => s + n(k), 0);
      const portion = heads === 1 && matSide.length === 1 ? F(1, 6) : F(1, 3);
      for (const k of maternal) set(k, { fard: portion.mulInt(n(k)).divInt(heads), baseDen: portion.d, classFard: portion, basis: 'نصيب جهة الأم بالتساوي' + (portion.eq(F(1, 6)) ? ' (السدس لانفراده)' : ' (الثلث)') });
    }
    if (paternal.length) {
      const maleP = (k: HeirKey) => ['fullBrother', 'patBrother', 'fathersFather', 'fullNephew', 'patNephew'].includes(k);
      const sistersOnly = paternal.every((k) => k === 'fullSister' || k === 'patSister');
      if (sistersOnly) {
        const k = paternal[0]!;
        const one = n(k) === 1;
        set(k, { fard: one ? F(1, 2) : F(2, 3), basis: one ? 'النصف' : 'الثلثان' });
        shortfallOn(roles, [k], notes);
      } else {
        for (const k of paternal) set(k, { asaba: { rank: 3, weight: maleP(k) ? 2 : 1 }, basis: k === 'fathersFather' ? 'الجد لأب يُعتبر أخاً — الباقي بالقرابة' : k === 'fathersMother' ? 'الجدة لأب كالأخت — الباقي بالقرابة' : 'الباقي بالقرابة للذكر مثل حظ الأنثيين' });
      }
    }
    return finalize('jafari', c, roles, notes, { raddToHusbandAlone: true });
  }

  // ── Class 3: uncles, then cousins ──
  const order: HeirKey[] = ['fullUncle', 'patUncle', 'fullCousin', 'patCousin'];
  const first = order.find((k) => n(k) > 0);
  for (const k of order) {
    if (!n(k)) continue;
    if (k === first) set(k, { asaba: { rank: 4, weight: 1 }, basis: 'الباقي بالقرابة (الطبقة الثالثة)' });
    else block(k, [first!], 'الأقرب يحجب الأبعد');
  }
  return finalize('jafari', c, roles, notes, { raddToHusbandAlone: true });
}

/** No عول: if fards exceed the estate, the shortfall falls on the given heirs (daughters / sisters). */
function shortfallOn(roles: Map<HeirKey, Role>, keys: HeirKey[], notes: string[]) {
  const all = [...roles.values()].filter((r) => r.fard && !r.blockedBy);
  const total = Fraction.sum(all.map((r) => r.fard!));
  if (!total.gt(Fraction.ONE) || !keys.length) return;
  const own = Fraction.sum(keys.map((k) => roles.get(k)!.fard!));
  const room = Fraction.ONE.sub(total.sub(own));
  for (const k of keys) {
    const r = roles.get(k)!;
    r.fard = r.fard!.mul(room).div(own);
    r.inBase = false;
    r.basis += ' — يدخل النقص عليها (لا عول)';
  }
  notes.push('لا عول في الفقه الجعفري: النقص يدخل على البنات أو الأخوات');
}
