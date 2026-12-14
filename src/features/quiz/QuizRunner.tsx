import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import type { Question } from '../../data/content';
import { db, type Attempt } from '../../data/db';
import { Icon } from '../../ui/Icon';
import { answerQuestion, makeSession, newSeed, prepare, PASS } from './quiz';

const LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و'];

export interface QuizResult { total: number; right: number; pct: number; wrong: Question[] }

/** Runs a list of questions one by one and records every answer. */
export function QuizRunner({ title, accent, questions, mode, backTo, onFinish, extraActions }: {
  title: string;
  accent: string;
  questions: Question[];
  mode: Attempt['mode'];
  backTo: string;
  onFinish?: (r: QuizResult) => void | Promise<void>;
  extraActions?: (r: QuizResult) => React.ReactNode;
}) {
  // partial = a retry of only the wrong questions: it must not be saved as the quiz score
  const [run, setRun] = useState(() => ({ session: makeSession(), seed: newSeed(), list: questions, partial: false }));
  useEffect(() => setRun({ session: makeSession(), seed: newSeed(), list: questions, partial: false }), [questions]);
  const prepared = useMemo(() => run.list.map((q) => prepare(q, run.seed)), [run]);
  const [i, setI] = useState(0);
  const [picks, setPicks] = useState<Record<number, number>>({});
  const [result, setResult] = useState<QuizResult | null>(null);
  const busy = useRef(false);
  useEffect(() => {
    setI(0);
    setPicks({});
    setResult(null);
  }, [run]);

  const q = prepared[i];
  const picked = picks[i];
  const answered = picked !== undefined;

  async function choose(k: number) {
    if (!q || answered || busy.current) return; // one answer per question, even on a double tap
    busy.current = true;
    setPicks((p) => ({ ...p, [i]: k }));
    try {
      await answerQuestion(db, { sessionId: run.session, question: run.list[i]!, chosen: q.order[k]!, correct: k === q.answer, mode });
    } finally {
      busy.current = false;
    }
  }

  async function next() {
    if (i + 1 < prepared.length) return setI(i + 1);
    const wrong = prepared.flatMap((p, k) => (picks[k] === p.answer ? [] : [run.list[k]!]));
    const right = prepared.length - wrong.length;
    const r = { total: prepared.length, right, pct: Math.round((100 * right) / prepared.length), wrong };
    if (!run.partial) await onFinish?.(r);
    setResult(r);
    window.scrollTo(0, 0);
  }

  if (!prepared.length) {
    return (
      <Shell title={title} backTo={backTo}>
        <div className="glass rounded-3xl p-5 text-center text-text-2">لا توجد أسئلة هنا بعد.</div>
      </Shell>
    );
  }

  if (result) {
    const passed = result.pct >= PASS;
    return (
      <Shell title={title} backTo={backTo}>
        <section className="flex flex-col items-center gap-2 rounded-3xl border p-6 text-center"
          style={{ borderColor: passed ? 'rgba(110,231,183,0.4)' : 'rgba(252,211,77,0.4)', background: passed ? 'rgba(16,185,129,0.12)' : 'rgba(245,158,11,0.10)' }}>
          <span className="text-5xl font-bold">{result.pct}٪</span>
          <span className="text-sm text-text-2">{result.right} من {result.total} صحيحة</span>
          {run.partial && <span className="mt-1 text-xs text-muted">إعادة الأسئلة الخاطئة للتمرين فقط — درجة الدرس تبقى من الاختبار الكامل</span>}
          {mode === 'lesson' && !run.partial && <span className={`mt-1 text-sm font-semibold ${passed ? 'text-[#6EE7B7]' : 'text-amber-soft'}`}>{passed ? 'نجحت في اختبار الدرس' : `تحتاج ${PASS}٪ لتنجح — راجع الأخطاء وأعد المحاولة`}</span>}
        </section>
        <div className="flex flex-col gap-2">
          {result.wrong.length > 0 && (
            <button className="btn-primary" onClick={() => setRun({ session: makeSession(), seed: newSeed(), list: result.wrong, partial: true })}>
              أعد الأسئلة الخاطئة ({result.wrong.length})
            </button>
          )}
          <button className="btn-glass" onClick={() => setRun({ session: makeSession(), seed: newSeed(), list: questions, partial: false })}>أعد الاختبار كاملاً</button>
          {extraActions?.(result)}
        </div>
        {result.wrong.length > 0 && (
          <section className="flex flex-col gap-2.5" aria-label="الأسئلة الخاطئة">
            <h2 className="mt-2 text-base font-bold">راجع أخطاءك</h2>
            {result.wrong.map((w) => (
              <div key={w.id} className="glass rounded-[18px] p-4">
                <p className="font-serif text-[17px] font-bold leading-relaxed">{w.prompt}</p>
                <p className="mt-2 text-sm text-[#6EE7B7]">الصحيح: {w.options[w.answer]}</p>
                {w.explain && <p className="mt-1 text-sm leading-relaxed text-text-2">{w.explain}</p>}
              </div>
            ))}
          </section>
        )}
      </Shell>
    );
  }

  return (
    <Shell title={title} backTo={backTo} progress={{ i, total: prepared.length, picks, answers: prepared.map((p) => p.answer) }}>
      <p className="font-serif text-[23px] font-bold leading-[1.7]" aria-live="polite">{q!.prompt}</p>
      <div className="flex flex-col gap-2.5" role="group" aria-label="الخيارات">
        {q!.options.map((o, k) => {
          const isRight = answered && k === q!.answer;
          const isWrongPick = answered && k === picked && k !== q!.answer;
          return (
            <button key={k} onClick={() => choose(k)} disabled={answered} aria-pressed={picked === k}
              className="flex min-h-14 items-center gap-3 rounded-2xl border-[1.5px] px-3.5 py-2.5 text-start text-[15px] font-semibold leading-relaxed transition-colors"
              style={{
                background: isRight ? 'rgba(16,185,129,0.14)' : isWrongPick ? 'rgba(239,68,68,0.14)' : 'rgba(255,255,255,0.05)',
                borderColor: isRight ? '#34D399' : isWrongPick ? '#F87171' : 'rgba(255,255,255,0.12)',
                opacity: answered && !isRight && !isWrongPick ? 0.55 : 1,
              }}>
              <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[10px] text-[13px] font-bold"
                style={{ background: isRight ? '#10B981' : isWrongPick ? '#DC2626' : 'rgba(255,255,255,0.08)', color: isRight || isWrongPick ? '#fff' : '#CBD5E1' }}>
                {isRight ? '✓' : isWrongPick ? '✕' : LETTERS[k]}
              </span>
              <span className="flex-1">{o}</span>
            </button>
          );
        })}
      </div>
      {answered && (
        <div className="glass rounded-[18px] p-4" role="status">
          <p className={`text-sm font-bold ${picked === q!.answer ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]'}`}>
            {picked === q!.answer ? 'أحسنت — إجابة صحيحة' : `الإجابة الصحيحة: ${q!.options[q!.answer]}`}
          </p>
          {q!.explain && <p className="mt-1.5 text-sm leading-relaxed text-text-2">{q!.explain}</p>}
        </div>
      )}
      <div className="fixed inset-x-0 bottom-0 z-10 px-4 pb-[max(20px,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-2xl">
          <button onClick={next} disabled={!answered} className="btn-primary h-14 w-full rounded-[18px] text-[15px] disabled:bg-white/10 disabled:text-muted"
            style={answered ? { boxShadow: `0 14px 30px ${accent}33` } : undefined}>
            {!answered ? 'اختر إجابة' : i + 1 < prepared.length ? 'السؤال التالي' : 'النتيجة'}
          </button>
        </div>
      </div>
    </Shell>
  );
}

function Shell({ title, backTo, progress, children }: { title: string; backTo: string; progress?: { i: number; total: number; picks: Record<number, number>; answers: number[] }; children: React.ReactNode }) {
  return (
    <main className="relative min-h-dvh overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full" style={{ background: 'radial-gradient(circle, rgba(99,102,241,0.30), transparent 70%)' }} />
      <div className="relative mx-auto flex max-w-2xl flex-col gap-4 px-[18px] pt-[max(52px,env(safe-area-inset-top))] pb-32">
        <div className="flex items-center gap-2.5">
          <Link to={backTo} aria-label="إغلاق" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] border border-white/10 bg-white/5">
            <Icon name="back" size={20} color="#E2E8F0" width={2} />
          </Link>
          {progress ? (
            <>
              <div className="flex flex-1 gap-1" aria-hidden="true">
                {Array.from({ length: progress.total }, (_, k) => (
                  <span key={k} className="h-1.5 flex-1 rounded"
                    style={{ background: k < progress.i || progress.picks[k] !== undefined ? (progress.picks[k] === progress.answers[k] ? '#6EE7B7' : '#F87171') : k === progress.i ? '#6366F1' : 'rgba(255,255,255,0.12)' }} />
                ))}
              </div>
              <span className="text-[13px] font-bold text-muted">{progress.i + 1}/{progress.total}</span>
            </>
          ) : <span className="flex-1" />}
        </div>
        <span className="text-xs font-semibold text-indigo-soft">{title}</span>
        {children}
      </div>
    </main>
  );
}
