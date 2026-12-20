import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { db } from '../../data/db';
import type { Essay } from '../../data/content';
import { Icon } from '../../ui/Icon';
import { answerQuestion, makeSession, newSeed, rng, shuffle } from '../quiz/quiz';
import { checkBlank, checkEnum, ratingToAttempt, suggest, TYPE_LABEL, type Rating } from './check';

const RATINGS: { r: Rating; label: string; color: string; bg: string }[] = [
  { r: 'knew', label: 'عرفته', color: '#6EE7B7', bg: 'rgba(16,185,129,0.16)' },
  { r: 'partial', label: 'نصّه', color: '#FCD34D', bg: 'rgba(245,158,11,0.16)' },
  { r: 'no', label: 'ما عرفته', color: '#FCA5A5', bg: 'rgba(239,68,68,0.14)' },
];

/**
 * One essay question at a time: the student writes (optional for definitions/explanations), reveals the
 * model answer, and rates himself. Blanks and enumerations are checked automatically first.
 * «نصّه» and «ما عرفته» go to the mistakes bank; in mistakes mode two «عرفته» clear a question.
 */
export function EssayRunner({ essays, title, backTo, mode = 'essay', lessonLink }: { essays: Essay[]; title: string; backTo: string; mode?: 'essay' | 'mistakes'; lessonLink: (e: Essay) => string }) {
  const [run, setRun] = useState(() => ({ session: makeSession(), list: shuffle(essays, rng(newSeed())) }));
  useEffect(() => setRun({ session: makeSession(), list: shuffle(essays, rng(newSeed())) }), [essays]);
  const [i, setI] = useState(0);
  const [typed, setTyped] = useState('');
  const [blanks, setBlanks] = useState<string[]>([]);
  const [shown, setShown] = useState(false);
  const [rated, setRated] = useState<Record<number, Rating>>({});
  const [done, setDone] = useState(false);
  const e = run.list[i];
  const answerRef = useRef<HTMLElement>(null);
  // after «اكشف الجواب» bring the model answer and the rating buttons into view
  useEffect(() => {
    if (shown) answerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [shown]);

  useEffect(() => {
    setTyped('');
    setBlanks(e?.blanks?.map(() => '') ?? []);
    setShown(false);
  }, [i, e]);

  const auto = useMemo(() => {
    if (!e || !shown) return null;
    if (e.type === 'blank') return e.blanks!.map((b, k) => checkBlank(blanks[k] ?? '', b));
    if (e.type === 'enum' && typed.trim()) return checkEnum(typed, e.points!);
    return null;
  }, [e, shown, blanks, typed]);
  const suggested = auto ? suggest(auto) : undefined;

  async function rate(r: Rating) {
    if (!e || rated[i]) return;
    setRated((x) => ({ ...x, [i]: r }));
    await answerQuestion(db, { sessionId: run.session, question: { id: e.id } as never, ...ratingToAttempt(r), mode });
  }
  function next() {
    if (i + 1 < run.list.length) setI(i + 1);
    else setDone(true);
  }
  function restart(list: Essay[]) {
    setRun({ session: makeSession(), list });
    setI(0);
    setRated({});
    setDone(false);
  }

  if (!run.list.length)
    return (
      <Frame title={title} backTo={backTo}>
        <div className="glass rounded-[22px] p-6 text-center text-sm text-text-2">ماكو أسئلة مقالية هنا بعد.</div>
      </Frame>
    );

  if (done) {
    const n = (r: Rating) => Object.values(rated).filter((x) => x === r).length;
    const weak = run.list.filter((_, k) => rated[k] && rated[k] !== 'knew');
    return (
      <Frame title={title} backTo={backTo}>
        <section className="glass flex flex-col items-center gap-2 rounded-[24px] p-6 text-center" aria-label="النتيجة">
          <span className="font-serif text-[40px] font-bold">{n('knew')}/{run.list.length}</span>
          <p className="text-sm text-text-2">عرفتها · {n('partial')} نصّها · {n('no')} ما عرفتها</p>
          {weak.length > 0 && <p className="text-xs text-muted">اللي ما عرفتها كاملة انضافت لبنك الأخطاء.</p>}
        </section>
        <div className="flex flex-col gap-2.5">
          {weak.length > 0 && <button className="btn-primary h-13" onClick={() => restart(weak)}>أعد اللي ما عرفتها ({weak.length})</button>}
          <button className="btn-glass h-12" onClick={() => restart(shuffle(essays, rng(newSeed())))}>أعد الكل</button>
          <Link to={backTo} className="btn-glass flex h-12 items-center justify-center">رجوع</Link>
        </div>
      </Frame>
    );
  }

  const r = rated[i];
  return (
    <Frame title={title} backTo={backTo} progress={{ i, total: run.list.length, rated }}>
      <div className="flex items-center gap-2">
        <span className="rounded-full bg-[rgba(99,102,241,0.2)] px-3 py-1 text-xs font-bold text-indigo-soft">{TYPE_LABEL[e!.type]}</span>
        <span className="text-xs text-muted">{e!.id.split(':')[1] && `الدرس ${e!.id.split(':')[1]}`}</span>
      </div>

      {e!.type === 'blank' ? (
        <BlankPrompt text={e!.text!} values={blanks} onChange={(k, v) => setBlanks((b) => b.map((x, j) => (j === k ? v : x)))} result={auto} disabled={shown} />
      ) : (
        <p className="font-serif text-[22px] font-bold leading-[1.75]" aria-live="polite">{e!.prompt}</p>
      )}

      {e!.type !== 'blank' && (
        <label className="flex flex-col gap-1.5">
          <span className="text-xs text-muted">{e!.type === 'enum' ? 'اكتب النقاط، كل نقطة بسطر — حتى يصحّحها التطبيق (اختياري)' : e!.type === 'compare' ? 'اكتب أوجه المقارنة (اختياري) — أو جاوب بذهنك واكشف' : 'اكتب جوابك (اختياري) — أو جاوب بذهنك واكشف'}</span>
          <textarea value={typed} onChange={(ev) => setTyped(ev.target.value)} disabled={shown} rows={e!.type === 'enum' ? 5 : 4} dir="rtl"
            className="w-full rounded-2xl border border-white/12 bg-white/5 p-3 font-serif text-[16px] leading-loose outline-none focus:border-indigo disabled:opacity-80" />
        </label>
      )}

      {shown && (
        <section ref={answerRef} className="glass flex scroll-mt-4 flex-col gap-2 rounded-[18px] p-4" aria-label="الجواب النموذجي" role="status">
          {auto && (
            <p className={`text-sm font-bold ${auto.every(Boolean) ? 'text-[#6EE7B7]' : 'text-[#FCD34D]'}`}>
              {e!.type === 'blank' ? (auto.every(Boolean) ? 'صح ✓' : 'مو صح') : `كتبت ${auto.filter(Boolean).length} من ${auto.length} نقاط`}
            </p>
          )}
          {e!.type === 'enum' ? (
            <ol className="flex flex-col gap-1.5 font-serif text-[16px] leading-relaxed">
              {e!.points!.map((p, k) => (
                <li key={k} className="flex gap-2">
                  <span className={`mt-0.5 w-5 shrink-0 text-center font-bold ${auto ? (auto[k] ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]') : 'text-muted'}`}>{auto ? (auto[k] ? '✓' : '✗') : `${k + 1}.`}</span>
                  <span>{p}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="whitespace-pre-line font-serif text-[16px] leading-loose text-[#E2E8F0]">{e!.answer}</p>
          )}
          <Link to={lessonLink(e!)} className="self-start text-xs text-indigo-soft underline underline-offset-4">اقرأه بالدرس</Link>
        </section>
      )}

      {shown && (
        <div className="flex flex-col gap-2" role="group" aria-label="قيّم نفسك">
          <span className="text-xs text-muted">قيّم نفسك{suggested ? ' — التطبيق يقترح المؤشَّر' : ''}</span>
          <div className="grid grid-cols-3 gap-2">
            {RATINGS.map((x) => (
              <button key={x.r} onClick={() => rate(x.r)} disabled={!!r} aria-pressed={r === x.r}
                className="h-12 rounded-2xl border-[1.5px] text-sm font-bold disabled:opacity-60"
                style={{ background: r === x.r || (!r && suggested === x.r) ? x.bg : 'rgba(255,255,255,0.05)', borderColor: r === x.r || (!r && suggested === x.r) ? x.color : 'rgba(255,255,255,0.12)', color: x.color }}>
                {x.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="fixed inset-x-0 bottom-0 z-10 px-4 pb-[max(20px,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-2xl">
          {!shown ? (
            <button onClick={() => setShown(true)} className="btn-primary h-14 w-full rounded-[18px] text-[15px]">{e!.type === 'blank' ? 'تحقق واكشف الجواب' : 'اكشف الجواب'}</button>
          ) : (
            <button onClick={next} disabled={!r} className="btn-primary h-14 w-full rounded-[18px] text-[15px] disabled:bg-white/10 disabled:text-muted">
              {!r ? 'قيّم نفسك أولاً' : i + 1 < run.list.length ? 'السؤال التالي' : 'النتيجة'}
            </button>
          )}
        </div>
      </div>
    </Frame>
  );
}

function BlankPrompt({ text, values, onChange, result, disabled }: { text: string; values: string[]; onChange: (k: number, v: string) => void; result: boolean[] | null; disabled: boolean }) {
  const parts = text.split(/_{3,}/);
  return (
    <p className="font-serif text-[21px] font-bold leading-[2.1]" aria-live="polite">
      {parts.map((p, k) => (
        <span key={k}>
          {p}
          {k < parts.length - 1 && (
            <input aria-label={`الفراغ ${k + 1}`} value={values[k] ?? ''} disabled={disabled} onChange={(ev) => onChange(k, ev.target.value)} dir="rtl"
              className="mx-1 inline-block w-32 rounded-lg border-b-2 bg-white/5 px-2 text-center font-serif text-[18px] outline-none"
              style={{ borderColor: result ? (result[k] ? '#34D399' : '#F87171') : '#6366F1' }} />
          )}
        </span>
      ))}
    </p>
  );
}

function Frame({ title, backTo, progress, children }: { title: string; backTo: string; progress?: { i: number; total: number; rated: Record<number, Rating> }; children: React.ReactNode }) {
  const color = (r?: Rating) => (r === 'knew' ? '#6EE7B7' : r === 'partial' ? '#FCD34D' : r === 'no' ? '#F87171' : undefined);
  return (
    <main className="relative min-h-dvh overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full" style={{ background: 'radial-gradient(circle, rgba(245,158,11,0.22), transparent 70%)' }} />
      <div className="relative mx-auto flex max-w-2xl flex-col gap-4 px-[18px] pt-[max(52px,env(safe-area-inset-top))] pb-36">
        <div className="flex items-center gap-2.5">
          <Link to={backTo} aria-label="إغلاق" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] border border-white/10 bg-white/5">
            <Icon name="back" size={20} color="#E2E8F0" width={2} />
          </Link>
          {progress ? (
            <>
              <div className="flex flex-1 gap-1" aria-hidden="true">
                {Array.from({ length: Math.min(progress.total, 40) }, (_, k) => (
                  <span key={k} className="h-1.5 flex-1 rounded" style={{ background: color(progress.rated[k]) ?? (k === progress.i ? '#F59E0B' : 'rgba(255,255,255,0.12)') }} />
                ))}
              </div>
              <span className="text-[13px] font-bold text-muted">{progress.i + 1}/{progress.total}</span>
            </>
          ) : <span className="flex-1" />}
        </div>
        <span className="text-xs font-semibold text-amber-soft">{title}</span>
        {children}
      </div>
    </main>
  );
}
