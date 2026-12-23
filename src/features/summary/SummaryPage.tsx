import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { loadIndex, loadSummary, subjectById } from '../../data/content';
import { useAsync } from '../../ui/useLive';
import { Icon } from '../../ui/Icon';
import { SUMMARY_PARTS, summaryCount, summaryHtml, type SummaryPart } from './summaryHtml';
import '../../styles/lesson.css';

/** #/s/:id/summary — exam-night summary: per lesson, its definitions, numbers, comparison tables and traps. */
export function SummaryPage() {
  const { id = '' } = useParams();
  const s = subjectById(id);
  const { data: sum } = useAsync(() => loadSummary(id), [id]);
  const { data: idx } = useAsync(() => loadIndex(id), [id]);
  const [parts, setParts] = useState<SummaryPart[]>(SUMMARY_PARTS.map((p) => p[0]));
  const [open, setOpen] = useState<number | 'all' | null>(null);
  const rows = useMemo(() => (idx ?? []).map((l) => ({ l, sm: sum?.find((x) => x.lesson === l.n) })).filter((r) => r.sm && summaryCount(r.sm)), [idx, sum]);
  if (!s || !sum || !idx) return <main className="flex min-h-dvh items-center justify-center text-muted">جارٍ التحميل…</main>;
  return (
    <main className="relative min-h-dvh">
      <div className="mx-auto flex max-w-xl flex-col gap-4 px-[18px] pt-14 pb-36">
        <div className="flex items-center gap-3">
          <Link to={`/s/${id}`} aria-label="رجوع" className="flex h-11 w-11 items-center justify-center rounded-[15px] border border-white/10 bg-white/5"><Icon name="back" size={20} /></Link>
          <div className="min-w-0">
            <span className="text-xs font-bold" style={{ color: s.accent }}>{s.name}</span>
            <h1 className="font-serif text-[26px] font-bold">الملخص</h1>
          </div>
        </div>
        <p className="text-[13px] leading-relaxed text-text-2">لليلة الامتحان: لكل درس تعاريفه ومدده وأرقامه وجداول المقارنة وفخاخه. كل سطر منقول من نص الدرس نفسه.</p>
        <fieldset className="flex flex-col gap-1.5" aria-label="أجزاء الملخص">
          <div className="flex flex-wrap gap-2">
            {SUMMARY_PARTS.map(([k, label]) => {
              const on = parts.includes(k);
              return (
                <button key={k} aria-pressed={on} onClick={() => setParts((p) => (on ? p.filter((x) => x !== k) : [...p, k]))}
                  className={`h-10 rounded-full border px-3.5 text-[13px] ${on ? 'border-indigo bg-[rgba(99,102,241,0.18)] font-semibold' : 'border-white/10 bg-white/5 text-muted line-through'}`}>
                  {label}
                </button>
              );
            })}
          </div>
        </fieldset>
        <div className="flex gap-2">
          <button onClick={() => setOpen(open === 'all' ? null : 'all')} className="glass h-11 flex-1 rounded-[14px] text-sm font-semibold">{open === 'all' ? 'سكّر الكل' : 'افتح الكل'}</button>
          <Link to={`/print/new?s=${id}&k=summary`} className="glass flex h-11 flex-1 items-center justify-center gap-2 rounded-[14px] text-sm font-semibold"><Icon name="print" size={18} />اطبع الملخص</Link>
        </div>
        <ol className="flex flex-col gap-2.5" aria-label="ملخص الدروس">
          {rows.map(({ l, sm }) => {
            const isOpen = open === 'all' || open === l.n;
            const html = summaryHtml(sm!, parts);
            return (
              <li key={l.n} className="glass overflow-hidden rounded-[18px]">
                <button aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : l.n)} className="flex w-full items-center gap-3 p-3.5 text-start">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-xs text-muted">{l.num}</span>
                    <span className="text-sm font-semibold">{l.title}</span>
                  </span>
                  <Icon name={isOpen ? 'check' : 'next'} size={18} color="#94A3B8" />
                </button>
                {isOpen && (html ? <div className="lesson sm border-t border-white/10 px-3.5 pt-2 pb-4 text-[15px]" dangerouslySetInnerHTML={{ __html: html }} /> : <p className="border-t border-white/10 p-3.5 text-sm text-muted">ما بيه شي من الأجزاء المختارة.</p>)}
              </li>
            );
          })}
        </ol>
      </div>
    </main>
  );
}
