import { Link } from 'react-router';
import { loadIndex, SUBJECTS, subjectById } from '../../data/content';
import { db } from '../../data/db';
import { completedBySubject } from '../../data/stats';
import { Icon } from '../../ui/Icon';
import { useAsync, useLive } from '../../ui/useLive';
import { accuracy, streak, weakLessons, weekActivity } from './progress';

const DAY_AR = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
const TOTAL = SUBJECTS.reduce((n, s) => n + s.counts.lessons, 0);

export function ProgressPage() {
  const week = useLive(() => weekActivity(db), []);
  const acc = useLive(() => accuracy(db), []);
  const st = useLive(() => streak(db), []);
  const done = useLive(() => completedBySubject(db), []) ?? {};
  const weak = useLive(() => weakLessons(db), []) ?? [];
  const mistakes = useLive(() => db.mistakes.where('cleared').equals(0).count(), []);
  const weakSubjects = [...new Set(weak.slice(0, 5).map((w) => w.subject))];
  const { data: titles } = useAsync(async () => Object.fromEntries((await Promise.all(weakSubjects.map(loadIndex))).flat().map((l) => [l.id, l.title])), [weakSubjects.join()]);
  const totalDone = Object.values(done).reduce((a, b) => a + b, 0);
  const minutes = (week ?? []).reduce((n, d) => n + d.minutes, 0);
  const max = Math.max(1, ...(week ?? []).map((d) => d.minutes + d.actions));
  const rows = SUBJECTS.map((s) => ({ s, pct: Math.round((100 * (done[s.id] ?? 0)) / s.counts.lessons) })).sort((a, b) => b.pct - a.pct);

  return (
    <main className="relative min-h-dvh overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute -top-24 -left-16 h-[300px] w-[300px] rounded-full" style={{ background: 'radial-gradient(circle, rgba(245,158,11,0.20), transparent 70%)' }} />
      <div className="relative mx-auto flex max-w-xl flex-col gap-3.5 px-[18px] pt-14 pb-32">
        <header>
          <span className="text-xs text-muted">هذا الأسبوع</span>
          <h1 className="font-serif text-[32px] font-bold leading-tight">تقدّمي</h1>
        </header>
        <section className="grid grid-cols-2 gap-2.5">
          <div className="glass col-span-2 rounded-3xl p-4">
            <div className="flex items-baseline justify-between">
              <span className="text-[13px] font-semibold text-text-2">نشاطك آخر 7 أيام</span>
              <span className="text-xl font-bold">{minutes} <span className="text-xs font-medium text-muted">دقيقة قراءة</span></span>
            </div>
            <div className="mt-3.5 grid h-[110px] grid-cols-7 items-end gap-2.5" role="img" aria-label="نشاط آخر سبعة أيام">
              {(week ?? Array.from({ length: 7 }, () => null)).map((d, k) => {
                const v = d ? d.minutes + d.actions : 0;
                const label = d ? DAY_AR[new Date(`${d.day}T12:00:00Z`).getUTCDay()] : '';
                return (
                  <div key={k} className="flex h-full flex-col items-center justify-end gap-1.5">
                    <div className="w-full rounded-lg" style={{ height: `${Math.max(4, (80 * v) / max)}px`, background: k === 6 ? '#F59E0B' : 'rgba(129,140,248,0.55)' }} />
                    <span className="text-[11px] text-muted">{label}</span>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="rounded-[22px] border border-[rgba(129,140,248,0.35)] bg-[rgba(99,102,241,0.14)] p-3.5">
            <span className="text-[28px] font-bold leading-tight">{acc === undefined ? '…' : acc === null ? '—' : `${acc}٪`}</span>
            <p className="text-xs text-[#C7D2FE]">دقة الإجابات</p>
          </div>
          <div className="glass rounded-[22px] p-3.5">
            <span className="text-[28px] font-bold leading-tight">{totalDone}</span>
            <p className="text-xs text-muted">درساً من {TOTAL}</p>
          </div>
          <div className="glass col-span-2 flex items-center gap-3 rounded-[22px] p-3.5">
            <Icon name="chart" color="#FCD34D" />
            <span className="flex-1 text-sm font-semibold">{st ? `${st} ${st === 1 ? 'يوم' : st === 2 ? 'يومان' : st <= 10 ? 'أيام' : 'يوماً'} متتالية` : 'ابدأ اليوم سلسلة أيام دراسة'}</span>
          </div>
        </section>

        <Link to="/mistakes" className="flex items-center gap-3.5 rounded-[22px] border border-[rgba(245,158,11,0.3)] bg-[rgba(245,158,11,0.10)] p-3.5">
          <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[rgba(245,158,11,0.18)]"><Icon name="question" color="#FCD34D" size={20} /></span>
          <span className="flex flex-1 flex-col"><span className="text-[15px] font-bold">بنك الأخطاء</span><span className="text-xs text-[#FDE68A]">{mistakes ?? '…'} سؤالاً بانتظار المراجعة</span></span>
          <Icon name="next" size={18} color="#FDE68A" />
        </Link>

        {weak.length > 0 && (
          <section className="flex flex-col gap-2" aria-label="يحتاج مراجعة">
            <h2 className="mt-1 text-base font-bold">يحتاج مراجعة</h2>
            <div className="glass overflow-hidden rounded-[20px]">
              {weak.slice(0, 5).map((w) => {
                const s = subjectById(w.subject)!;
                const n = w.lessonId.split(':')[1];
                return (
                  <Link key={w.lessonId} to={`/s/${w.subject}/l/${n}/quiz`} className="flex items-center gap-3 border-b border-white/5 px-3.5 py-3 last:border-0">
                    <span className="h-9 w-1.5 shrink-0 rounded" style={{ background: s.accent }} />
                    <span className="flex min-w-0 flex-1 flex-col"><span className="text-sm font-semibold leading-relaxed">{titles?.[w.lessonId] ?? `الدرس ${n}`}</span><span className="text-xs text-muted">{s.short} · الدرس {n}</span></span>
                    <span className="text-[13px] font-bold text-[#FCA5A5]">{w.quizBest}٪</span>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        <h2 className="mt-1 text-base font-bold">حسب المادة</h2>
        <section className="glass flex flex-col gap-3.5 rounded-[22px] p-4" aria-label="حسب المادة">
          {rows.map(({ s, pct }) => (
            <Link key={s.id} to={`/s/${s.id}`} className="flex flex-col gap-1.5">
              <span className="flex justify-between text-[13px]"><span className="font-semibold">{s.name}</span><span className="font-semibold text-text-2">{pct}٪</span></span>
              <span className="h-1.5 overflow-hidden rounded bg-white/10"><span className="block h-full rounded" style={{ width: `${pct}%`, background: s.accent }} /></span>
            </Link>
          ))}
        </section>
      </div>
    </main>
  );
}
