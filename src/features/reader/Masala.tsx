// «مسألة» card for mawarith lessons, drawn by the vendored engine (ported from mawarith-study's MasalaCard).
import { useMemo } from 'react';
import { solve } from '../../vendor/mawarith/engine/solve';
import { distribute } from '../../vendor/mawarith/engine/money';
import { RESULT_LABEL_AR, type Case, type HeirResult, type School, type Solution } from '../../vendor/mawarith/engine/heirs';
import type { IraqiOptions } from '../../vendor/mawarith/engine/iraqi';
import type { MasalaData } from './reader';

type Stage = 'base' | 'pre' | 'final';
const SCHOOL_AR: Record<School, string> = { sunni: 'الفقه السني', jafari: 'الفقه الجعفري', iraqi: 'القانون العراقي' };
const PLURAL: Partial<Record<string, string>> = {
  son: 'أبناء', daughter: 'بنات', wife: 'زوجات', sonsSon: 'أبناء ابن', sonsDaughter: 'بنات ابن',
  fullBrother: 'إخوة أشقاء', fullSister: 'أخوات شقيقات', patBrother: 'إخوة لأب', patSister: 'أخوات لأب',
  matBrother: 'إخوة لأم', matSister: 'أخوات لأم', fullUncle: 'أعمام أشقاء', fullNephew: 'أبناء أخ شقيق',
  wajibaSon: 'أحفاد (وصية واجبة)', wajibaDaughter: 'حفيدات (وصية واجبة)',
};
const DUAL: Partial<Record<string, string>> = {
  son: 'ابنان', daughter: 'بنتان', wife: 'زوجتان', fullBrother: 'أخوان شقيقان', fullSister: 'أختان شقيقتان',
  patBrother: 'أخوان لأب', patSister: 'أختان لأب', matBrother: 'أخوان لأم', matSister: 'أختان لأم',
  sonsSon: 'ابنا ابن', sonsDaughter: 'بنتا ابن',
};
export function heirName(h: Pick<HeirResult, 'key' | 'count'>) {
  if (h.count === 1) return RESULT_LABEL_AR[h.key];
  if (h.count === 2 && DUAL[h.key]) return DUAL[h.key]!;
  return `${h.count} ${PLURAL[h.key] ?? RESULT_LABEL_AR[h.key]}`;
}
export function aslSentence(s: Solution, stage: Stage = 'final'): string {
  const parts = [`أصل المسألة: ${s.baseAsl}`];
  if (stage === 'base') return parts[0]!;
  if (s.kind === 'awl') parts.push(`وعالت إلى ${s.aslAfter}`);
  if (s.kind === 'radd') parts.push(`ورُدّت إلى ${s.aslAfter}`);
  if (stage === 'final' && s.finalAsl !== s.aslAfter) parts.push(`وصُحّحت إلى ${s.finalAsl}`);
  return parts.join('، ');
}
export function stageSihaam(s: Solution, h: HeirResult, stage: Stage): bigint | undefined {
  if (stage === 'final') return h.sihaam;
  const asl = stage === 'base' ? s.baseAsl : s.aslAfter;
  const frac = stage === 'base' && s.kind !== 'adila' ? h.fard : h.share;
  if (!frac) return 0n;
  const v = frac.mulInt(asl);
  return v.d === 1n ? v.n : undefined;
}
const Frac = ({ n, d }: { n: bigint; d: bigint }) => (
  <span className="frac" aria-label={`${n} من ${d}`}><span>{String(n)}</span><span>{String(d)}</span></span>
);
function ShareLabel({ h, school, wajiba }: { h: HeirResult; school: School; wajiba: boolean }) {
  const rest = school === 'jafari' ? 'الباقي بالقرابة' : school === 'iraqi' && h.basis.startsWith('م 91') ? 'الباقي (م 91)' : 'الباقي تعصيباً';
  if (h.status === 'blocked') return <span>محجوب</span>;
  if (h.status === 'excluded') return <span>لا يرث</span>;
  if (h.key === 'wajibaSon' || h.key === 'wajibaDaughter') return <span>وصية واجبة</span>;
  if (h.status === 'asaba' && /سقط/.test(h.basis)) return <span>عُدّ ثم سقط</span>;
  if (h.status === 'asaba' && /قاسم|المقاسمة/.test(h.basis)) return <span>مقاسمة</span>;
  if (h.status === 'fard+asaba') return <span><Frac n={h.fard!.n} d={h.fard!.d} /> + الباقي</span>;
  if (h.status === 'fard' && h.classFard && !h.classFard.eq(h.fard ?? h.classFard)) return <span><Frac n={h.classFard.n} d={h.classFard.d} /> مشتركاً</span>;
  if (h.status === 'fard' && h.fard) return <span><Frac n={h.fard.n} d={h.fard.d} />{wajiba ? ' من الباقي' : ''}</span>;
  return <span>{rest}</span>;
}
const sihaamText = (v: bigint) => (v === 0n ? 'لا شيء' : v === 1n ? 'سهم واحد' : v === 2n ? 'سهمان' : v <= 10n ? `${v} أسهم` : `${v} سهماً`);
const fmt = (v: bigint) => v.toLocaleString('en-US');

export function Masala({ title, data }: { title: string; data: MasalaData }) {
  const res = useMemo(() => {
    try {
      const s = solve(data.case as Case, data.school, data.opts as IraqiOptions | undefined);
      return { s, money: data.estate ? distribute(s, BigInt(data.estate)) : undefined };
    } catch (e) {
      return { error: String(e) };
    }
  }, [data]);
  if ('error' in res) return <div role="alert" className="my-4 rounded-2xl border border-amber/40 p-3 font-sans text-sm text-amber-soft">خطأ في المسألة: {res.error}</div>;
  const { s, money } = res;
  const heirs = s.heirs.filter((h) => h.count > 0);
  const wanted = data.stage ?? 'final';
  const stage: Stage = heirs.every((h) => stageSihaam(s, h, wanted) !== undefined) ? wanted : 'final';
  const wajiba = heirs.some((h) => h.key === 'wajibaSon' || h.key === 'wajibaDaughter');
  return (
    <figure className="my-5 overflow-hidden rounded-[20px] border border-[rgba(253,186,116,0.3)] bg-white/[0.04] font-sans">
      <figcaption className="flex items-center gap-2 border-b border-white/10 bg-[rgba(253,186,116,0.08)] px-4 py-2.5 text-[15px] font-semibold">
        <span className="rounded-md bg-[#FDBA74] px-2 py-0.5 text-xs text-ink">مسألة</span>
        <span className="flex-1">{title}</span>
        <span className="text-xs text-muted">{SCHOOL_AR[data.school]}</span>
      </figcaption>
      <div className="flex flex-wrap justify-center gap-x-1 gap-y-3 px-2 py-4">
        {heirs.map((h) => {
          const out = h.status === 'blocked' || h.status === 'excluded';
          const v = stageSihaam(s, h, stage)!;
          const per = h.count > 1 && v > 0n && v % BigInt(h.count) === 0n ? v / BigInt(h.count) : undefined;
          return (
            <div key={h.key} className={`flex w-[104px] flex-col items-center gap-1 rounded-xl px-2 py-2 text-center ${out ? 'opacity-55' : ''}`} title={h.basis}>
              <div className="flex min-h-10 items-center text-[13px] font-semibold text-[#FDBA74] [&_.frac]:text-[19px]"><ShareLabel h={h} school={data.school} wajiba={wajiba} /></div>
              <div className="text-[15px] font-bold leading-tight">{heirName(h)}</div>
              {out ? (
                <div className="rounded bg-white/10 px-2 text-xs">{h.status === 'blocked' ? 'محجوب' : 'لا يرث'}</div>
              ) : (
                <>
                  <div className="flex flex-wrap justify-center gap-0.5" aria-hidden="true">
                    {Array.from({ length: Math.min(Number(v), 12) }, (_, i) => <span key={i} className="size-2.5 rounded-full bg-amber" />)}
                    {v > 12n && <span className="text-[11px] text-amber">…</span>}
                  </div>
                  <div className="text-xs text-muted">{sihaamText(v)}{per ? <><br />لكل واحد {per.toString()}</> : null}</div>
                  {money && <div className="text-xs font-semibold">{fmt(money.groups.get(h.key) ?? 0n)} د.ع</div>}
                </>
              )}
            </div>
          );
        })}
      </div>
      <div className="border-t border-white/10 px-4 py-2 text-center text-sm font-bold text-[#FDBA74]">{aslSentence(s, stage)}</div>
      {stage === 'final' && s.notes.length > 0 && <ul className="border-t border-white/10 px-5 py-2 text-[13px] text-muted">{s.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>}
    </figure>
  );
}
