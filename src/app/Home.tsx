import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { SUBJECTS, loadExtras, loadIndex, subjectById } from '../data/content';
import { db, lastOpened } from '../data/db';
import { completedBySubject } from '../data/stats';
import { reviewCounts } from '../features/review/review';
import { storyOfDay } from '../features/tools/tools';
import { Glow } from '../ui/Glow';
import { Icon } from '../ui/Icon';
import { useAsync, useLive } from '../ui/useLive';

const BRANCHES = ['الكل', 'الإجراءات', 'القانون العام', 'القانون الخاص', 'المهنة'] as const;
const fmt = (n: number) => n.toLocaleString('en-US');
const TOTAL_LESSONS = SUBJECTS.reduce((n, s) => n + s.counts.lessons, 0);

function greeting(h = new Date().getHours()) {
  return h < 12 ? 'صباح الخير' : 'مساء الخير';
}

function DailyCase() {
  const { data, error } = useAsync(() => loadExtras('mahkama'), []);
  const stories = (data?.stories ?? []) as { lesson: number; title: string; text: string }[];
  if (error || (data && !stories.length)) return null; // no daily case rather than a skeleton forever
  if (!stories.length) return <div className="col-span-2 h-[164px] animate-pulse rounded-[26px] bg-white/5" />;
  const s = storyOfDay(stories);
  return (
    <Link to={`/s/mahkama/l/${s.lesson}`} className="col-span-2 flex flex-col gap-2.5 overflow-hidden rounded-[26px] border border-[rgba(129,140,248,0.35)] p-[18px]"
      style={{ background: 'linear-gradient(140deg, rgba(99,102,241,0.38), rgba(15,23,42,0.85) 55%, rgba(245,158,11,0.18))' }}>
      <div className="flex items-center justify-between">
        <span className="flex h-[46px] w-[46px] items-center justify-center rounded-2xl border border-[rgba(165,180,252,0.35)] bg-[rgba(99,102,241,0.25)]">
          <Icon name="gavel" color="#C7D2FE" />
        </span>
        <span className="flex items-center gap-1.5 rounded-full border border-[rgba(245,158,11,0.3)] bg-[rgba(245,158,11,0.12)] px-2.5 py-1 text-xs font-semibold text-amber-soft">
          <span className="h-1.5 w-1.5 rounded-full bg-amber" />قضية اليوم
        </span>
      </div>
      <span className="text-xs font-semibold text-indigo-soft">المحكمة الافتراضية · الدرس {s.lesson}</span>
      <span className="font-serif text-[22px] font-bold leading-normal">{s.title}</span>
      <span className="line-clamp-2 text-[13px] leading-relaxed text-text-2">{s.text}</span>
    </Link>
  );
}

function Continue() {
  const last = useLive(() => lastOpened(db), []);
  const sid = last?.lessonId.split(':')[0];
  const { data: idx } = useAsync(() => (sid ? loadIndex(sid) : Promise.resolve(null)), [sid]);
  if (last === undefined) return <div className="h-[132px] animate-pulse rounded-[22px] bg-white/5" />;
  if (!last || !sid) {
    return (
      <a href="#subjects" className="glass flex flex-col gap-2 rounded-[22px] p-4">
        <span className="text-xs font-semibold text-indigo-soft">ابدأ</span>
        <span className="text-sm font-bold leading-relaxed">اختر مادة وافتح أول درس</span>
        <span className="mt-auto text-xs text-muted">{fmt(TOTAL_LESSONS)} درساً بانتظارك</span>
      </a>
    );
  }
  const subj = subjectById(sid)!;
  const lesson = idx?.find((l) => l.id === last.lessonId);
  const n = last.lessonId.split(':')[1];
  return (
    <Link to={`/s/${sid}/l/${n}`} className="glass flex flex-col gap-2.5 rounded-[22px] p-4">
      <span className="text-xs font-semibold" style={{ color: subj.accent }}>أكمل · {subj.short}</span>
      <span className="line-clamp-2 text-sm font-bold leading-relaxed">الدرس {n}{lesson ? `: ${lesson.title}` : ''}</span>
      <span className="mt-auto flex items-center gap-2">
        <span className="h-[5px] flex-1 overflow-hidden rounded bg-white/10"><span className="block h-full" style={{ width: `${last.readPct}%`, background: subj.accent }} /></span>
        <span className="text-xs text-text-2">{last.readPct}٪</span>
      </span>
    </Link>
  );
}

function Review() {
  const due = useLive(async () => {
    const read = await db.progress.filter((p) => p.completedAt !== undefined).toArray();
    const per: Record<string, number> = {};
    for (const s of new Set(read.map((p) => p.subject))) for (const l of await loadIndex(s)) per[l.id] = l.cards;
    const c = await reviewCounts(db, per);
    return c.due + c.newToday;
  }, []);
  return (
    <Link to="/review" className="flex flex-col gap-1.5 rounded-[22px] border border-[rgba(245,158,11,0.28)] bg-[rgba(245,158,11,0.10)] p-4">
      <span className="text-xs font-semibold text-amber-soft">المراجعة الذكية</span>
      <span className="text-[30px] font-bold leading-tight">{due === undefined ? '…' : fmt(due)}</span>
      <span className="text-xs leading-relaxed text-[#E2E8F0]">{due ? 'بطاقة مستحقة اليوم' : 'البطاقات تظهر بعد قراءة الدروس'}</span>
    </Link>
  );
}

function Mistakes() {
  const n = useLive(() => db.mistakes.where('cleared').equals(0).count(), []);
  if (!n) return null;
  return (
    <Link to="/mistakes" className="glass col-span-2 flex items-center gap-3 rounded-[18px] p-3.5">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[rgba(248,113,113,0.15)]"><Icon name="question" size={20} color="#FCA5A5" /></span>
      <span className="flex-1 text-sm font-semibold">بنك الأخطاء</span>
      <span className="text-sm font-bold text-[#FCA5A5]">{fmt(n)} سؤالاً</span>
      <Icon name="next" size={18} color="#94A3B8" />
    </Link>
  );
}

export function Home() {
  const [branch, setBranch] = useState<(typeof BRANCHES)[number]>('الكل');
  const done = useLive(() => completedBySubject(db), []) ?? {};
  const list = useMemo(() => SUBJECTS.filter((s) => branch === 'الكل' || s.branch === branch), [branch]);
  const totalQ = SUBJECTS.reduce((n, s) => n + s.counts.questions, 0);

  return (
    <main className="relative min-h-dvh overflow-hidden">
      <Glow color="rgba(99,102,241,0.35)" className="-top-20 -right-16 h-[280px] w-[280px]" />
      <Glow color="rgba(245,158,11,0.16)" className="top-[300px] -left-24 h-[260px] w-[260px]" />
      <div className="relative mx-auto flex max-w-xl flex-col gap-4 px-[18px] pt-14 pb-32">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="./icon.svg" alt="" className="h-11 w-11 rounded-[15px] shadow-[0_8px_24px_rgba(99,102,241,0.35)]" />
            <div>
              <p className="text-xs text-muted">{greeting()}</p>
              <h1 className="text-xl font-bold">المكتبة القانونية</h1>
            </div>
          </div>
          <Link to="/settings" aria-label="الإعدادات" className="flex h-11 w-11 items-center justify-center rounded-[15px] border border-white/10 bg-white/5">
            <Icon name="tool" size={20} color="#E2E8F0" />
          </Link>
        </header>

        <Link to="/search" className="flex h-[52px] items-center gap-2.5 rounded-[18px] border border-white/10 bg-white/5 px-4">
          <Icon name="search" size={18} color="#A5B4FC" />
          <span className="flex-1 truncate text-sm text-[#8A94A8]">ابحث في 12 مادة و{fmt(TOTAL_LESSONS)} درساً و{fmt(totalQ)} سؤالاً…</span>
        </Link>

        <section className="grid grid-cols-2 gap-2.5" aria-label="اليوم">
          <DailyCase />
          <Continue />
          <Review />
          <Mistakes />
        </section>

        <div id="subjects" role="tablist" aria-label="الفروع" className="no-scrollbar -mx-[18px] flex gap-2 overflow-x-auto px-[18px]">
          {BRANCHES.map((b) => (
            <button key={b} role="tab" aria-selected={b === branch} onClick={() => setBranch(b)}
              className={`h-10 shrink-0 rounded-[13px] border px-3.5 text-[13px] font-semibold ${b === branch ? 'border-indigo bg-indigo text-white' : 'border-white/10 bg-white/5 text-text-2'}`}>
              {b}
            </button>
          ))}
        </div>

        <section className="grid grid-cols-2 gap-2.5" aria-label="المواد">
          {list.map((s, i) => {
            const wide = i % 3 === 0;
            const pct = Math.round((100 * (done[s.id] ?? 0)) / s.counts.lessons);
            return (
              <Link key={s.id} to={`/s/${s.id}`}
                className={`glass flex gap-3 rounded-[20px] p-3.5 ${wide ? 'col-span-2 flex-row items-center' : 'min-h-[150px] flex-col'}`}>
                <span className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-[14px] border border-white/10 bg-white/5">
                  <Icon name={s.icon} size={20} color={s.accent} width={1.7} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-xs text-indigo-soft">{s.branch}</span>
                  <span className="text-sm font-bold leading-snug">{s.name}</span>
                  <span className="text-xs text-muted">{fmt(s.counts.lessons)} درساً · {fmt(s.counts.questions)} سؤالاً</span>
                  {!wide && (
                    <span className="mt-auto h-1 overflow-hidden rounded bg-white/10"><span className="block h-full" style={{ width: `${pct}%`, background: s.accent }} /></span>
                  )}
                </span>
                <span className="text-[13px] font-bold text-amber-soft">{pct}٪</span>
              </Link>
            );
          })}
        </section>
        <p className="text-center text-xs text-muted">إعداد: محمد الزمو</p>
      </div>
    </main>
  );
}
