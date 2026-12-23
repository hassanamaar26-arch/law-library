import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { loadIndex, loadQuestions, subjectById } from '../../data/content';
import { useAsync } from '../../ui/useLive';
import { Icon } from '../../ui/Icon';
import { QuizRunner } from '../quiz/QuizRunner';
import { newSeed, pickQuestions } from '../quiz/quiz';
import { useGuided } from '../quiz/useGuided';
import { LockedLesson } from '../reader/LessonReader';

const Loading = () => <main className="flex min-h-dvh items-center justify-center text-muted">جارٍ التحميل…</main>;
const ACCENT = '#38BDF8';

/** #/s/:id/l/:n/wizari — every ministerial-style question of one lesson. */
export function LessonWizari() {
  const { id = '', n = '' } = useParams();
  const s = subjectById(id);
  const guided = useGuided(id);
  const { data } = useAsync(() => loadQuestions(id), [id]);
  const qs = useMemo(() => (data ? pickQuestions(data.filter((q) => q.wizari && q.lesson === Number(n)), 999, newSeed()) : null), [data, n]);
  if (!s) return <main className="p-10 text-center">المادة غير موجودة.</main>;
  if (!qs) return <Loading />;
  if (guided.ready && guided.locked.has(`${id}:${n}`)) return <LockedLesson subject={id} before={guided.before(`${id}:${n}`)} />;
  return <QuizRunner title={`أسئلة وزارية — الدرس ${n} · ${s.short}`} accent={ACCENT} questions={qs} mode="lesson" backTo={`/s/${id}/wizari`} />;
}

/** #/s/:id/wizari — ministerial-style MCQs: by lesson (default) or a mixed ministerial mock exam. */
export function SubjectWizari() {
  const { id = '' } = useParams();
  const [sp, setSp] = useSearchParams();
  const s = subjectById(id);
  const { data } = useAsync(() => loadQuestions(id), [id]);
  const { data: index } = useAsync(() => loadIndex(id), [id]);
  const guided = useGuided(id);
  const view = sp.get('v') === 'exam' ? 'exam' : 'lessons';
  const pool = useMemo(() => data?.filter((q) => q.wizari) ?? [], [data]);
  const [count, setCount] = useState(50);
  const started = sp.get('go') === '1';
  const picked = useMemo(() => pickQuestions(pool, count, newSeed()), [pool, count, started]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!data || !s) return <Loading />;
  if (started) return <QuizRunner title={`امتحان وزاري تجريبي — ${s.short}`} accent={ACCENT} questions={picked} mode="exam" backTo={`/s/${id}/wizari?v=exam`} />;
  return (
    <main className="relative min-h-dvh">
      <div className="mx-auto flex max-w-xl flex-col gap-4 px-[18px] pt-14 pb-36">
        <div className="flex items-center gap-3">
          <Link to={`/s/${id}`} aria-label="رجوع" className="flex h-11 w-11 items-center justify-center rounded-[15px] border border-white/10 bg-white/5"><Icon name="back" size={20} /></Link>
          <div className="min-w-0">
            <span className="text-xs font-bold" style={{ color: s.accent }}>{s.name}</span>
            <h1 className="font-serif text-[26px] font-bold">الأسئلة الوزارية</h1>
          </div>
        </div>
        <p className="text-[13px] leading-relaxed text-text-2">بنمط الامتحان الوزاري التقويمي: سؤال قصير ينتهي بنقطتين، وخمس خيارات (أ–هـ)، و«جميع ما ذكر» أو «غير ما تم ذكره» تبقى آخر خيار. كل جواب صحيح مأخوذ من نص الدرس.</p>
        <div role="tablist" aria-label="طريقة العرض" className="grid grid-cols-2 gap-1 rounded-2xl border border-white/10 bg-white/5 p-1">
          {([['lessons', 'حسب الدروس'], ['exam', 'امتحان وزاري تجريبي']] as const).map(([v, label]) => (
            <button key={v} role="tab" aria-selected={view === v} onClick={() => setSp(v === 'exam' ? { v } : {}, { replace: true })}
              className={`h-10 rounded-xl text-sm ${view === v ? 'bg-[rgba(56,189,248,0.18)] font-bold text-text' : 'text-muted'}`}>{label}</button>
          ))}
        </div>
        {view === 'lessons' ? (
          <ol aria-label="الأسئلة الوزارية حسب الدروس" className="flex flex-col gap-2">
            {(index ?? []).flatMap((l) => {
              const n = pool.filter((q) => q.lesson === l.n).length;
              if (!n) return [];
              const locked = guided.ready && guided.locked.has(l.id);
              return [
                <li key={l.n}>
                  <Link to={`/s/${id}/l/${l.n}/wizari`} className={`glass flex items-center gap-3 rounded-[18px] p-3.5 ${locked ? 'opacity-50' : ''}`}>
                    <span className="flex h-10 w-10 flex-none items-center justify-center rounded-[13px] bg-[rgba(56,189,248,0.14)] text-sm font-bold text-[#7DD3FC]">{l.n}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs text-muted">{l.num}</span>
                      <span className="block truncate text-[15px] font-semibold">{l.title}</span>
                      <span className="block text-xs text-text-2">{n} سؤالاً وزارياً</span>
                    </span>
                    {locked ? <span className="text-xs text-muted">مقفول</span> : <Icon name="back" size={18} className="rotate-180 text-muted" />}
                  </Link>
                </li>,
              ];
            })}
          </ol>
        ) : (
          <>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1.5 text-sm font-semibold">عدد الأسئلة</legend>
              <div className="grid grid-cols-4 gap-2">
                {[25, 50, 100, pool.length].map((c, k) => (
                  <button key={k} aria-pressed={count === c} onClick={() => setCount(c)}
                    className={`h-11 rounded-xl border text-sm ${count === c ? 'border-[#38BDF8] bg-[rgba(56,189,248,0.16)] font-bold' : 'border-white/10 bg-white/5 text-text-2'}`}>
                    {k === 3 ? `الكل (${c})` : c}
                  </button>
                ))}
              </div>
            </fieldset>
            <p className="text-xs text-muted">أسئلة من كل الدروس، مخلوطة. الأخطاء تروح لبنك الأخطاء.</p>
            <button disabled={!pool.length} onClick={() => setSp({ v: 'exam', go: '1' })} className="btn-primary h-13 disabled:opacity-40">ابدأ ({Math.min(count, pool.length)} سؤالاً)</button>
          </>
        )}
      </div>
    </main>
  );
}
