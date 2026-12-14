// Timed fraction drills: أصل المسألة، التصحيح، العول. Integer answers only.
import { Fraction, lcm, gcd } from '../engine/fraction';
import { rng } from '../study/quiz';

export type DrillKind = 'asl' | 'tashih' | 'awl';
export interface Drill { kind: DrillKind; prompt: string; answer: number; explain: string }

const FARDS: [number, number][] = [[1, 2], [1, 4], [1, 8], [2, 3], [1, 3], [1, 6]];
const fmt = ([n, d]: [number, number]) => `${n}/${d}`;

export function makeDrill(seed: number, kinds: DrillKind[] = ['asl', 'tashih', 'awl']): Drill {
  const r = rng(seed);
  const kind = kinds[Math.floor(r() * kinds.length)]!;
  if (kind === 'asl') {
    const k = 2 + Math.floor(r() * 2);
    const picks: [number, number][] = [];
    while (picks.length < k) { const f = FARDS[Math.floor(r() * FARDS.length)]!; if (!picks.includes(f)) picks.push(f); }
    const a = picks.reduce((x, [, d]) => lcm(x, BigInt(d)), 1n);
    return { kind, prompt: `ما أصل مسألة فيها الفروض: ${picks.map(fmt).join(' و ')}؟`, answer: Number(a), explain: `المضاعف المشترك الأصغر للمقامات (${picks.map(([, d]) => d).join('، ')}) = ${a}.` };
  }
  if (kind === 'tashih') {
    const asl = [2, 3, 4, 6, 8, 12, 24][Math.floor(r() * 7)]!;
    const sih = 1 + Math.floor(r() * Math.min(asl - 1, 9));
    let heads = 2 + Math.floor(r() * 7);
    if (sih % heads === 0) heads += 1;
    const m = BigInt(heads) / gcd(BigInt(sih), BigInt(heads));
    return {
      kind,
      prompt: `أصل المسألة ${asl}، ولصنفٍ ${sih} ${sih === 1 ? 'سهم' : 'أسهم'} على ${heads} رؤوس لا تنقسم. ما الأصل بعد التصحيح؟`,
      answer: Number(BigInt(asl) * m),
      explain: m === BigInt(heads) ? `تباين: نضرب الأصل في عدد الرؤوس ${heads} ← ${asl} × ${heads} = ${asl * heads}.` : `توافق: وفق الرؤوس ${heads} ÷ ${gcd(BigInt(sih), BigInt(heads))} = ${m} ← ${asl} × ${m} = ${BigInt(asl) * m}.`,
    };
  }
  // awl: fards whose sum exceeds 1
  for (let t = 0; t < 50; t++) {
    const k = 2 + Math.floor(r() * 3);
    const picks: [number, number][] = Array.from({ length: k }, () => FARDS[Math.floor(r() * FARDS.length)]!);
    const sum = Fraction.sum(picks.map(([n, d]) => Fraction.of(n, d)));
    if (!sum.gt(Fraction.ONE)) continue;
    const a = picks.reduce((x, [, d]) => lcm(x, BigInt(d)), 1n);
    const after = sum.mulInt(a);
    const legal: Record<string, bigint[]> = { '6': [7n, 8n, 9n, 10n], '12': [13n, 15n, 17n], '24': [27n] };
    if (after.d !== 1n || !legal[a.toString()]?.includes(after.n)) continue; // only combinations that occur in real cases
    return { kind, prompt: `فروض المسألة: ${picks.map(fmt).join(' و ')}. إلى كم تعول؟`, answer: Number(after.n), explain: `الأصل ${a}، ومجموع السهام ${after.n} أكبر منه ← تعول إلى ${after.n}.` };
  }
  return makeDrill(seed + 1, ['asl']);
}
