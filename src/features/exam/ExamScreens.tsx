import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { loadIndex, loadQuestions, subjectById, SUBJECTS, type LessonInfo, type Question } from '../../data/content';
import { db } from '../../data/db';
import { Icon } from '../../ui/Icon';
import { useAsync, useLive } from '../../ui/useLive';
import { newSeed, prepare } from '../quiz/quiz';
import { breakdown, chapterKey, filterByBabs, runningExam, setAnswer, startExam, submitExam, timeLeft } from './exam';

const COUNTS = [20, 40, 60, 100];
const TIMES = [0, 30, 60, 90];
const LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و'];
const seedOf = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
const clock = (ms: number) => {
  const t = Math.ceil(ms / 1000);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

async function loadPool(subjects: string[]): Promise<Question[]> {
  return (await Promise.all(subjects.map(loadQuestions))).flat();
}

export function ExamSetup() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const running = useLive(() => runningExam(db), []);
  const [picked, setPicked] = useState<string[]>(() => (params.get('s') ? [params.get('s')!] : []));
  const [count, setCount] = useState(40);
  const [minutes, setMinutes] = useState(60);
  const [babs, setBabs] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  // chapters of the chosen subjects, in book order, with how many questions each has
  const { data: chapters } = useAsync(async () => {
    const idx = Object.fromEntries(await Promise.all(picked.map(async (s) => [s, await loadIndex(s)] as const)));
    const pool = await loadPool(picked);
    const key = (q: Question) => chapterKey(q, (s, n) => idx[s]?.find((l) => l.n === n)?.bab);
    const counts = new Map<string, number>();
    for (const q of pool) counts.set(key(q), (counts.get(key(q)) ?? 0) + 1);
    return { list: [...counts].map(([k, n]) => ({ k, n, s: k.split('|')[0]!, label: k.slice(k.indexOf('|') + 1) })), key };
  }, [picked.join()]);
  useEffect(() => setBabs((b) => b.filter((k) => picked.includes(k.split('|')[0]!))), [picked.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const available = chapters ? chapters.list.filter((c) => !babs.length || babs.includes(c.k)).reduce((a, c) => a + c.n, 0) : 0;

  async function start() {
    if (!picked.length || busy || !chapters) return;
    setBusy(true);
    setErr('');
    try {
      const pool = filterByBabs(await loadPool(picked), babs, chapters.key);
      const e = await startExam(db, pool, { subjects: picked, count, minutes, ...(babs.length ? { babs } : {}) }, newSeed());
      navigate(`/exam/run/${e.sessionId}`);
    } catch (x) {
      setErr(x instanceof Error && x.message.includes('already') ? 'عندك امتحان جارٍ. أكمله أو سلّمه أولاً.' : 'تعذّر بدء الامتحان.');
    } finally {
      setBusy(false);
    }
  }

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const chip = (on: boolean) => `h-11 rounded-[14px] border px-3.5 text-sm font-semibold ${on ? 'border-indigo bg-indigo text-white' : 'border-white/10 bg-white/5 text-text-2'}`;

  return (
    <main className="relative min-h-dvh overflow-hidden">
      <div className="relative mx-auto flex max-w-xl flex-col gap-4 px-[18px] pt-14 pb-32">
        <h1 className="font-serif text-[32px] font-bold">الامتحان الشامل</h1>
        {running && (
          <Link to={`/exam/run/${running.sessionId}`} className="flex items-center gap-3 rounded-[22px] border border-[rgba(245,158,11,0.35)] bg-[rgba(245,158,11,0.12)] p-4">
            <Icon name="clock" color="#FCD34D" />
            <span className="flex flex-1 flex-col">
              <span className="text-sm font-bold">عندك امتحان جارٍ</span>
              <span className="text-xs text-[#FDE68A]">{Object.keys(running.answers).length} من {running.questionIds.length} مجاب · اضغط للمتابعة</span>
            </span>
            <Icon name="next" color="#FDE68A" size={18} />
          </Link>
        )}
        <section className="flex flex-col gap-2.5" aria-label="المواد">
          <h2 className="text-sm font-bold text-text-2">المواد</h2>
          <div className="flex flex-wrap gap-2">
            {SUBJECTS.map((s) => <button key={s.id} aria-pressed={picked.includes(s.id)} onClick={() => toggle(s.id)} className={chip(picked.includes(s.id))}>{s.short}</button>)}
          </div>
        </section>
        {picked.length > 0 && chapters && (
          <details className="glass rounded-[18px] p-3.5" aria-label="الأبواب">
            <summary className="cursor-pointer text-sm font-bold">الأبواب: {babs.length ? `${babs.length} مختار` : 'كل الأبواب'} <span className="font-normal text-muted">· {available} سؤالاً</span></summary>
            <div className="mt-3 flex flex-col gap-3">
              {babs.length > 0 && <button className="self-start text-xs text-indigo-soft underline" onClick={() => setBabs([])}>كل الأبواب</button>}
              {picked.map((s) => (
                <div key={s} className="flex flex-col gap-1.5">
                  {picked.length > 1 && <span className="text-xs font-bold text-text-2">{subjectById(s)?.short}</span>}
                  {chapters.list.filter((c) => c.s === s).map((c) => (
                    <button key={c.k} aria-pressed={babs.includes(c.k)} onClick={() => setBabs((b) => (b.includes(c.k) ? b.filter((x) => x !== c.k) : [...b, c.k]))}
                      className={`flex min-h-11 items-center justify-between gap-3 rounded-xl border px-3 py-2 text-start text-[13px] leading-relaxed ${babs.includes(c.k) ? 'border-indigo bg-[rgba(99,102,241,0.2)]' : 'border-white/10 bg-white/5 text-text-2'}`}>
                      <span className="min-w-0">{c.label}</span><span className="shrink-0 text-muted">{c.n}</span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </details>
        )}
        <section className="flex flex-col gap-2.5" aria-label="عدد الأسئلة">
          <h2 className="text-sm font-bold text-text-2">عدد الأسئلة</h2>
          <div className="grid grid-cols-4 gap-2">{COUNTS.map((c) => <button key={c} aria-pressed={count === c} onClick={() => setCount(c)} className={chip(count === c)}>{c}</button>)}</div>
        </section>
        <section className="flex flex-col gap-2.5" aria-label="الوقت">
          <h2 className="text-sm font-bold text-text-2">الوقت</h2>
          <div className="grid grid-cols-4 gap-2">{TIMES.map((t) => <button key={t} aria-pressed={minutes === t} onClick={() => setMinutes(t)} className={chip(minutes === t)}>{t ? `${t} د` : 'بدون'}</button>)}</div>
        </section>
        {err && <p role="alert" className="text-sm text-[#FCA5A5]">{err}</p>}
        <button className="btn-primary h-14 disabled:bg-white/10 disabled:text-muted" disabled={!picked.length || busy || !!running || !chapters || !available} onClick={start}>
          {picked.length ? `ابدأ الامتحان (${Math.min(count, available || count)} سؤالاً)` : 'اختر مادة واحدة على الأقل'}
        </button>
        <p className="text-xs leading-relaxed text-muted">الإجابات تنحفظ أول بأول. إذا انسد التطبيق ترجع لنفس الامتحان. الأسئلة الخاطئة تروح لبنك الأخطاء بعد التسليم.</p>
      </div>
    </main>
  );
}

export function ExamRun() {
  const { sid = '' } = useParams();
  const exam = useLive(async () => (await db.exams.get(sid)) ?? null, [sid]); // null = no such exam
  const subjects = exam?.config.subjects ?? [];
  const { data: pool } = useAsync(() => (subjects.length ? loadPool(subjects) : Promise.resolve(null)), [subjects.join()]);
  const { data: indexes } = useAsync(async () => Object.fromEntries(await Promise.all(subjects.map(async (s) => [s, await loadIndex(s)] as const))) as Record<string, LessonInfo[]>, [subjects.join()]);
  const byId = useMemo(() => new Map((pool ?? []).map((q) => [q.id, q])), [pool]);
  const qs = useMemo(() => (exam && pool ? exam.questionIds.flatMap((id) => (byId.has(id) ? [prepare(byId.get(id)!, seedOf(sid))] : [])) : []), [exam?.questionIds, pool, byId, sid]);
  const [i, setI] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [confirm, setConfirm] = useState(false);
  const [result, setResult] = useState<{ total: number; right: number; pct: number } | null>(null);
  const submitting = useRef(false);
  const [submitErr, setSubmitErr] = useState(false);

  const left = exam ? timeLeft({ startedAt: exam.startedAt, minutes: exam.config.minutes }, now) : null;
  async function submit() {
    if (submitting.current || !exam) return;
    submitting.current = true;
    setSubmitErr(false);
    try {
      setResult(await submitExam(db, sid, byId));
      setConfirm(false);
      window.scrollTo(0, 0);
    } catch {
      setSubmitErr(true); // the exam is still running; the button works again
    } finally {
      submitting.current = false;
    }
  }
  useEffect(() => {
    if (!exam?.config.minutes || exam.status !== 'running') return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [exam?.config.minutes, exam?.status]);
  useEffect(() => {
    if (left === 0 && exam?.status === 'running' && pool) void submit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, exam?.status, pool]);
  useEffect(() => {
    if (exam?.status === 'done' && !result && pool) void submitExam(db, sid, byId).then(setResult);
  }, [exam?.status, result, pool, byId, sid]);

  if (exam === null) return <main className="p-10 text-center">الامتحان غير موجود. <Link className="text-indigo-soft underline" to="/exam">الامتحانات</Link></main>;
  if (exam === undefined || !pool) return <main className="flex min-h-dvh items-center justify-center text-muted">جارٍ التحميل…</main>;

  if (exam.status === 'done') {
    const raw = exam.questionIds.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []));
    const babOf = (q: Question) => (n: number) => indexes?.[q.id.split(':')[0]!]?.find((l) => l.n === n)?.bab || 'دروس أخرى';
    const rows = subjects.flatMap((s) => {
      const part = raw.filter((q) => q.id.startsWith(`${s}:`));
      const order = (bab: string) => {
        const k = indexes?.[s]?.findIndex((l) => l.bab === bab) ?? -1;
        return k < 0 ? 1e9 : k; // exam-pool chapters after the lesson chapters
      };
      return breakdown(part, exam.answers, babOf(part[0] ?? raw[0]!)).sort((a, b) => order(a.chapter) - order(b.chapter)).map((r) => ({ ...r, s }));
    });
    const wrong = raw.filter((q) => exam.answers[q.id] !== q.answer);
    return (
      <main className="relative min-h-dvh">
        <div className="mx-auto flex max-w-2xl flex-col gap-4 px-[18px] pt-14 pb-32">
          <h1 className="font-serif text-[28px] font-bold">نتيجة الامتحان</h1>
          <section className="glass flex flex-col items-center gap-1 rounded-3xl p-6">
            <span className="text-5xl font-bold">{result?.pct ?? '…'}٪</span>
            <span className="text-sm text-text-2">{result ? `${result.right} من ${result.total} صحيحة` : ''}</span>
          </section>
          <section className="flex flex-col gap-2" aria-label="حسب الباب">
            <h2 className="text-base font-bold">حسب الباب</h2>
            {rows.map((r, k) => {
              const p = Math.round((100 * r.right) / r.total);
              return (
                <div key={k} className="glass flex flex-col gap-1.5 rounded-2xl p-3">
                  <div className="flex justify-between gap-3 text-[13px]"><span className="font-semibold leading-relaxed">{subjects.length > 1 ? `${subjectById(r.s)?.short} · ` : ''}{r.chapter}</span><span className="shrink-0 text-text-2">{r.right}/{r.total}</span></div>
                  <div className="h-1.5 overflow-hidden rounded bg-white/10"><div className="h-full" style={{ width: `${p}%`, background: p >= 80 ? '#6EE7B7' : p >= 50 ? '#FCD34D' : '#F87171' }} /></div>
                </div>
              );
            })}
          </section>
          <Link to="/exam" className="btn-primary flex items-center justify-center">امتحان جديد</Link>
          {wrong.length > 0 && <Link to="/mistakes" className="btn-glass flex items-center justify-center">راجع الأخطاء في بنك الأخطاء ({wrong.length})</Link>}
          {wrong.length > 0 && (
            <section className="flex flex-col gap-2.5" aria-label="الأسئلة الخاطئة">
              <h2 className="mt-2 text-base font-bold">الأسئلة الخاطئة</h2>
              {wrong.map((w) => (
                <div key={w.id} className="glass rounded-[18px] p-4">
                  <p className="font-serif text-[17px] font-bold leading-relaxed">{w.prompt}</p>
                  <p className="mt-2 text-sm text-[#FCA5A5]">جوابك: {exam.answers[w.id] === undefined ? 'لم تُجب' : w.options[exam.answers[w.id]!]}</p>
                  <p className="text-sm text-[#6EE7B7]">الصحيح: {w.options[w.answer]}</p>
                  {w.explain && <p className="mt-1 text-sm leading-relaxed text-text-2">{w.explain}</p>}
                </div>
              ))}
            </section>
          )}
        </div>
      </main>
    );
  }

  if (!qs.length)
    return (
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-4 px-6 text-center">
        <p>أسئلة هذا الامتحان غير موجودة بهذا الإصدار من التطبيق.</p>
        <button className="btn-primary px-6" onClick={submit}>أنهِ الامتحان</button>
      </main>
    );
  const q = qs[Math.min(i, qs.length - 1)]!;
  const chosenOrig = exam.answers[q.id];
  const chosen = chosenOrig === undefined ? undefined : q.order.indexOf(chosenOrig);
  const answeredCount = Object.keys(exam.answers).length;
  return (
    <main className="relative min-h-dvh">
      <div className="mx-auto flex max-w-2xl flex-col gap-4 px-[18px] pt-[max(52px,env(safe-area-inset-top))] pb-40">
        <div className="flex items-center gap-2.5">
          <Link to="/exam" aria-label="خروج (الامتحان يبقى محفوظاً)" className="flex h-11 w-11 items-center justify-center rounded-[14px] border border-white/10 bg-white/5">
            <Icon name="back" size={20} color="#E2E8F0" width={2} />
          </Link>
          <span className="flex-1 text-sm font-bold">سؤال {i + 1} من {qs.length}</span>
          {left !== null && <span role="timer" className={`rounded-xl px-3 py-1.5 font-sans text-sm font-bold tabular-nums ${left < 5 * 60_000 ? 'bg-[rgba(239,68,68,0.18)] text-[#FCA5A5]' : 'bg-white/5 text-text-2'}`} dir="ltr">{clock(left)}</span>}
        </div>
        <div className="no-scrollbar -mx-[18px] flex gap-1.5 overflow-x-auto px-[18px]" aria-label="الأسئلة">
          {qs.map((x, k) => (
            <button key={x.id} onClick={() => setI(k)} aria-label={`سؤال ${k + 1}`} aria-current={k === i}
              className={`h-9 min-w-9 shrink-0 rounded-lg text-xs font-bold ${k === i ? 'bg-indigo text-white' : exam.answers[x.id] !== undefined ? 'bg-[rgba(99,102,241,0.25)] text-[#C7D2FE]' : 'bg-white/5 text-muted'}`}>{k + 1}</button>
          ))}
        </div>
        <p className="font-serif text-[22px] font-bold leading-[1.7]">{q.prompt}</p>
        <div className="flex flex-col gap-2.5" role="radiogroup" aria-label="الخيارات">
          {q.options.map((o, k) => (
            <button key={k} role="radio" aria-checked={chosen === k} onClick={() => setAnswer(db, sid, q.id, q.order[k]!)}
              className={`flex min-h-14 items-center gap-3 rounded-2xl border-[1.5px] px-3.5 py-2.5 text-start text-[15px] font-semibold leading-relaxed ${chosen === k ? 'border-indigo bg-[rgba(99,102,241,0.18)]' : 'border-white/12 bg-white/5'}`}>
              <span className={`flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[10px] text-[13px] font-bold ${chosen === k ? 'bg-indigo text-white' : 'bg-white/10 text-text-2'}`}>{LETTERS[k]}</span>
              <span className="flex-1">{o}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-10 px-4 pb-[max(20px,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-2xl gap-2">
          <button disabled={i === 0} onClick={() => setI(i - 1)} aria-label="السابق" className="flex h-14 w-14 items-center justify-center rounded-[18px] border border-white/15 bg-[rgba(22,31,51,0.95)] disabled:opacity-40"><Icon name="back" size={20} /></button>
          <button onClick={() => setConfirm(true)} className="h-14 flex-1 rounded-[18px] border border-[rgba(245,158,11,0.4)] bg-[rgba(245,158,11,0.14)] text-sm font-bold text-amber-soft">سلّم ({answeredCount}/{qs.length})</button>
          <button disabled={i + 1 >= qs.length} onClick={() => setI(i + 1)} aria-label="التالي" className="btn-primary flex h-14 w-14 items-center justify-center rounded-[18px] disabled:opacity-40"><Icon name="next" size={20} color="#fff" /></button>
        </div>
      </div>
      {confirm && (
        <div className="fixed inset-0 z-30 flex items-end bg-[rgba(2,4,10,0.65)]" onClick={() => setConfirm(false)}>
          <div role="dialog" aria-label="تسليم الامتحان" className="w-full rounded-t-[28px] border-t border-white/15 bg-glass px-5 pt-4 pb-10" onClick={(e) => e.stopPropagation()}>
            <p className="text-base font-bold">تسلّم الامتحان؟</p>
            {submitErr && <p role="alert" className="mt-1 text-sm text-[#FCA5A5]">تعذّر التسليم. إجاباتك محفوظة، جرّب مرة ثانية.</p>}
            <p className="mt-1 text-sm text-text-2">{qs.length - answeredCount ? `بقي ${qs.length - answeredCount} سؤالاً بدون جواب، وتنحسب خاطئة.` : 'جاوبت كل الأسئلة.'}</p>
            <div className="mt-4 flex gap-2">
              <button className="btn-glass flex-1" onClick={() => setConfirm(false)}>رجوع</button>
              <button className="btn-primary flex-1" onClick={submit}>سلّم</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
