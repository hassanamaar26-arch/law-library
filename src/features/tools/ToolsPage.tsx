import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { loadExtras, subjectById } from '../../data/content';
import { Icon } from '../../ui/Icon';
import { useAsync } from '../../ui/useLive';
import { Masala } from '../reader/Masala';
import { newSeed, rng, shuffle } from '../quiz/quiz';
import { HEIR_KEYS, LABEL_AR, type HeirKey, type School } from '../../vendor/mawarith/engine/heirs';
import { describe as describeCase } from '../../vendor/mawarith/practice/generator';
import { heirName } from '../reader/Masala';
import { cleanCase, gradeCase, gradeDrill, randomMasala, scoreLabel, storyOfDay, type Drill, type PenalCase, type Story } from './tools';
import '../../styles/lesson.css';

const SCHOOLS: [School, string][] = [['sunni', 'الفقه السني'], ['jafari', 'الفقه الجعفري'], ['iraqi', 'القانون العراقي']];

function Page({ title, back, accent, children }: { title: string; back: string; accent?: string; children: React.ReactNode }) {
  return (
    <main className="relative min-h-dvh overflow-hidden">
      {accent && <div aria-hidden="true" className="pointer-events-none absolute -top-24 -left-10 h-72 w-72 rounded-full" style={{ background: `radial-gradient(circle, ${accent}40, transparent 70%)` }} />}
      <div className="relative mx-auto flex max-w-2xl flex-col gap-4 px-[18px] pt-14 pb-32">
        <div className="flex items-center gap-3">
          <Link to={back} aria-label="رجوع" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[15px] border border-white/10 bg-white/5"><Icon name="back" size={20} /></Link>
          <h1 className="font-serif text-[26px] font-bold leading-snug">{title}</h1>
        </div>
        {children}
      </div>
    </main>
  );
}

function Tabs<T extends string>({ tabs, value, onChange }: { tabs: [T, string][]; value: T; onChange: (t: T) => void }) {
  return (
    <div role="tablist" className="grid gap-1 rounded-2xl border border-white/10 bg-white/5 p-1" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0,1fr))` }}>
      {tabs.map(([k, label]) => (
        <button key={k} role="tab" aria-selected={value === k} onClick={() => onChange(k)} className={`h-11 rounded-xl text-sm font-semibold ${value === k ? 'bg-indigo text-white' : 'text-text-2'}`}>{label}</button>
      ))}
    </div>
  );
}

/* ───────────── المواريث ───────────── */
function MawarithTools() {
  const [tab, setTab] = useState<'calc' | 'random'>('calc');
  const [school, setSchool] = useState<School>('iraqi');
  return (
    <>
      <Tabs tabs={[['calc', 'حاسبة المسائل'], ['random', 'مسألة عشوائية']]} value={tab} onChange={setTab} />
      <div className="flex flex-wrap gap-2">
        {SCHOOLS.map(([k, l]) => <button key={k} aria-pressed={school === k} onClick={() => setSchool(k)} className={`h-10 rounded-xl border px-3 text-[13px] font-semibold ${school === k ? 'border-[#FDBA74] bg-[rgba(253,186,116,0.16)] text-[#FDBA74]' : 'border-white/10 bg-white/5 text-text-2'}`}>{l}</button>)}
      </div>
      {tab === 'calc' ? <Calculator school={school} /> : <RandomMasala school={school} />}
    </>
  );
}

function Calculator({ school }: { school: School }) {
  const [deceased, setDeceased] = useState<'male' | 'female'>('male');
  const [counts, setCounts] = useState<Partial<Record<HeirKey, number>>>({ wife: 1, son: 1, daughter: 1 });
  const [estate, setEstate] = useState('');
  const set = (k: HeirKey, d: number) => setCounts((c) => ({ ...c, [k]: Math.max(0, Math.min(k === 'wife' ? 4 : 20, (c[k] ?? 0) + d)) }));
  let result: { case: ReturnType<typeof cleanCase> } | { error: string };
  try {
    result = { case: cleanCase(counts, deceased) };
  } catch (e) {
    result = { error: e instanceof Error ? e.message.replace('Invalid case: ', '') : String(e) };
  }
  const money = Number(estate.replace(/[^\d]/g, ''));
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        {([['male', 'المتوفى رجل'], ['female', 'المتوفاة امرأة']] as const).map(([k, l]) => (
          <button key={k} aria-pressed={deceased === k} onClick={() => { setDeceased(k); setCounts((c) => ({ ...c, husband: 0, wife: 0 })); }} className={`h-11 rounded-xl border text-sm font-semibold ${deceased === k ? 'border-indigo bg-indigo' : 'border-white/10 bg-white/5 text-text-2'}`}>{l}</button>
        ))}
      </div>
      <section aria-label="الورثة" className="grid grid-cols-2 gap-2">
        {HEIR_KEYS.filter((k) => !(deceased === 'male' && k === 'husband') && !(deceased === 'female' && k === 'wife')).map((k) => (
          <div key={k} className={`flex items-center gap-1 rounded-2xl border px-2 py-1.5 ${counts[k] ? 'border-[rgba(253,186,116,0.5)] bg-[rgba(253,186,116,0.08)]' : 'border-white/10 bg-white/[0.03]'}`}>
            <span className="flex-1 text-[13px] font-semibold leading-snug">{LABEL_AR[k]}</span>
            <button aria-label={`أنقص ${LABEL_AR[k]}`} onClick={() => set(k, -1)} className="h-9 w-9 rounded-lg bg-white/5 text-lg">−</button>
            <span className="w-6 text-center text-sm font-bold tabular-nums">{counts[k] ?? 0}</span>
            <button aria-label={`أضف ${LABEL_AR[k]}`} onClick={() => set(k, 1)} className="h-9 w-9 rounded-lg bg-white/5 text-lg">+</button>
          </div>
        ))}
      </section>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        التركة بالدينار (اختياري)
        <input inputMode="numeric" value={estate} onChange={(e) => setEstate(e.target.value)} placeholder="مثلاً 120000000" className="h-12 rounded-xl border border-white/15 bg-white/5 px-3 text-base outline-none" />
      </label>
      {'error' in result ? (
        <p role="alert" className="glass rounded-2xl p-4 text-sm text-amber-soft">{result.error}</p>
      ) : (
        <Masala title="الحل" data={{ school, case: result.case as Record<string, number>, estate: money > 0 ? money : undefined }} />
      )}
    </>
  );
}

function RandomMasala({ school }: { school: School }) {
  const [seed, setSeed] = useState(newSeed);
  const [shown, setShown] = useState(false);
  const g = useMemo(() => randomMasala(seed, school), [seed, school]);
  if (!g) return <button className="btn-primary" onClick={() => setSeed(newSeed())}>مسألة جديدة</button>;
  return (
    <>
      <div className="glass rounded-[22px] p-5">
        <span className="text-xs font-semibold text-[#FDBA74]">حلّها بالورقة أولاً</span>
        <p className="mt-1 font-serif text-xl font-bold leading-relaxed">{describeCase(g, (k, n) => heirName({ key: k, count: n }))}</p>
      </div>
      {shown ? <Masala title="الحل" data={{ school, case: g.case as Record<string, number> }} /> : <button className="btn-primary" onClick={() => setShown(true)}>أظهر الحل</button>}
      <button className="btn-glass" onClick={() => { setSeed(newSeed()); setShown(false); }}>مسألة جديدة</button>
    </>
  );
}

/* ───────────── مدرّب التكييف ───────────── */
function Takyeef({ cases }: { cases: PenalCase[] }) {
  const [round, setRound] = useState(() => ({ seed: newSeed(), i: 0, points: 0 }));
  const list = useMemo(() => shuffle(cases, rng(round.seed)).slice(0, 10), [cases, round.seed]);
  const [crime, setCrime] = useState<number | null>(null);
  const [article, setArticle] = useState<number | null>(null);
  const c = list[round.i];
  const next = () => {
    const g = gradeCase(c!, crime!, article!);
    setRound((r) => ({ ...r, i: r.i + 1, points: r.points + g.points }));
    setCrime(null);
    setArticle(null);
    window.scrollTo(0, 0);
  };
  if (!c) {
    const max = list.length * 2;
    return (
      <div className="glass flex flex-col items-center gap-2 rounded-3xl p-6 text-center">
        <span className="text-4xl font-bold">{round.points}/{max}</span>
        <span className="text-sm text-text-2">{scoreLabel(round.points, max)} — نقطة للجريمة ونقطة للمادة بكل واقعة</span>
        <button className="btn-primary mt-2 w-full" onClick={() => setRound({ seed: newSeed(), i: 0, points: 0 })}>جولة جديدة</button>
      </div>
    );
  }
  const g = crime !== null && article !== null ? gradeCase(c, crime, article) : null;
  const opt = (on: boolean, right: boolean, wrong: boolean) =>
    `min-h-12 rounded-2xl border-[1.5px] px-3.5 py-2 text-start text-sm font-semibold ${right ? 'border-[#34D399] bg-[rgba(16,185,129,0.14)]' : wrong ? 'border-[#F87171] bg-[rgba(239,68,68,0.14)]' : on ? 'border-indigo' : 'border-white/12 bg-white/5'}`;
  return (
    <>
      <span className="text-xs font-semibold text-muted">واقعة {round.i + 1} من {list.length} · نقاطك {round.points}</span>
      <p className="glass rounded-[22px] p-5 font-serif text-[19px] leading-[1.9]">{c.text}</p>
      <h2 className="text-sm font-bold">1. ما التكييف الصحيح؟</h2>
      <div className="flex flex-col gap-2">
        {c.crimes.map((x, k) => <button key={k} disabled={crime !== null} onClick={() => setCrime(k)} className={opt(false, crime !== null && k === c.crime, crime === k && k !== c.crime)}>{x}</button>)}
      </div>
      {crime !== null && (
        <>
          <h2 className="text-sm font-bold">2. أي مادة؟</h2>
          <div className="grid grid-cols-4 gap-2">
            {c.articles.map((x, k) => <button key={k} disabled={article !== null} onClick={() => setArticle(k)} className={`${opt(false, article !== null && k === c.article, article === k && k !== c.article)} text-center`}>م{x}</button>)}
          </div>
        </>
      )}
      {g && (
        <>
          <div className="glass rounded-[18px] p-4 text-sm leading-relaxed text-text-2" role="status">
            <p className={`mb-1 font-bold ${g.points === 2 ? 'text-[#6EE7B7]' : 'text-amber-soft'}`}>{g.points === 2 ? 'تكييف صحيح ومادة صحيحة' : `الصحيح: ${c.crimes[c.crime]} — م${c.articles[c.article]}`}</p>
            {c.why}
          </div>
          <button className="btn-primary" onClick={next}>{round.i + 1 < list.length ? 'الواقعة التالية' : 'النتيجة'}</button>
          {c.lesson && <Link className="text-center text-sm text-indigo-soft underline" to={`/s/uqubat/l/${c.lesson}`}>افتح درس هذه الجريمة</Link>}
        </>
      )}
    </>
  );
}

/* ───────────── العقود المسماة ───────────── */
function UqudTools({ drill, compare }: { drill: Drill[]; compare: { title: string; html: string } }) {
  const [tab, setTab] = useState<'drill' | 'compare'>('drill');
  const [seed, setSeed] = useState(newSeed);
  const list = useMemo(() => shuffle(drill, rng(seed)), [drill, seed]);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [right, setRight] = useState(0);
  const d = list[i];
  return (
    <>
      <Tabs tabs={[['drill', 'أي عقد هذا؟'], ['compare', 'المقارنات']]} value={tab} onChange={setTab} />
      {tab === 'compare' ? (
        <div className="lesson fs-1" dangerouslySetInnerHTML={{ __html: compare.html }} />
      ) : !d ? (
        <div className="glass flex flex-col items-center gap-2 rounded-3xl p-6 text-center">
          <span className="text-4xl font-bold">{right}/{list.length}</span>
          <span className="text-sm text-text-2">{scoreLabel(right, list.length)}</span>
          <button className="btn-primary mt-2 w-full" onClick={() => { setSeed(newSeed()); setI(0); setRight(0); setPicked(null); }}>من جديد</button>
        </div>
      ) : (
        <>
          <span className="text-xs font-semibold text-muted">{i + 1} من {list.length} · صحيحة {right}</span>
          <p className="glass rounded-[22px] p-5 font-serif text-[19px] leading-[1.9]">{d.text}</p>
          <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(3, d.options.length)}, minmax(0,1fr))` }}>
            {d.options.map((o) => {
              const ok = picked !== null && o === d.answer;
              const bad = picked === o && o !== d.answer;
              return <button key={o} disabled={picked !== null} onClick={() => { setPicked(o); if (gradeDrill(d, o)) setRight((r) => r + 1); }}
                className={`min-h-12 rounded-2xl border-[1.5px] text-sm font-bold ${ok ? 'border-[#34D399] bg-[rgba(16,185,129,0.14)]' : bad ? 'border-[#F87171] bg-[rgba(239,68,68,0.14)]' : 'border-white/12 bg-white/5'}`}>{o}</button>;
            })}
          </div>
          {picked !== null && (
            <>
              <p className="glass rounded-[18px] p-4 text-sm leading-relaxed text-text-2" role="status">{d.why}</p>
              <button className="btn-primary" onClick={() => { setI(i + 1); setPicked(null); }}>التالي</button>
            </>
          )}
        </>
      )}
    </>
  );
}

/* ───────────── ملخص الشركات بالصور ───────────── */
function Gallery({ pages }: { pages: { n: number; title: string; img: string; thumb: string }[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const [big, setBig] = useState(false);
  const p = open !== null ? pages[open] : undefined;
  return (
    <>
      <p className="text-sm text-text-2">{pages.length} صفحة. اضغط على أي صفحة لتكبيرها.</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {pages.map((x, k) => (
          <button key={x.n} onClick={() => { setOpen(k); setBig(false); }} className="glass flex flex-col gap-2 overflow-hidden rounded-2xl p-2 text-start">
            <img src={x.thumb} alt="" loading="lazy" className="aspect-[3/4] w-full rounded-xl bg-white object-cover object-top" />
            <span className="px-1 text-xs font-semibold leading-snug">{x.n}. {x.title}</span>
          </button>
        ))}
      </div>
      {p && (
        <div role="dialog" aria-label={p.title} className="fixed inset-0 z-40 flex flex-col bg-black/95">
          <div className="flex items-center gap-2 px-4 pt-[max(16px,env(safe-area-inset-top))] pb-2">
            <span className="flex-1 truncate text-sm text-text-2">{p.n}. {p.title}</span>
            <button onClick={() => setBig(!big)} className="h-11 rounded-[14px] border border-white/15 px-3 text-sm">{big ? 'تصغير' : 'تكبير'}</button>
            <button onClick={() => setOpen(null)} className="h-11 rounded-[14px] bg-white/10 px-4 text-sm font-semibold">إغلاق</button>
          </div>
          <div className="flex-1 overflow-auto" style={{ touchAction: 'pan-x pan-y pinch-zoom' }}>
            <img src={p.img} alt={p.title} style={{ width: big ? '220%' : '100%', maxWidth: 'none' }} className="bg-white" />
          </div>
          <div className="flex gap-2 px-4 pt-2 pb-[max(16px,env(safe-area-inset-bottom))]">
            <button disabled={open === 0} onClick={() => setOpen(open! - 1)} className="btn-glass flex-1 disabled:opacity-40">السابقة</button>
            <button disabled={open === pages.length - 1} onClick={() => setOpen(open! + 1)} className="btn-glass flex-1 disabled:opacity-40">التالية</button>
          </div>
        </div>
      )}
    </>
  );
}

/* ───────────── المحكمة الافتراضية ───────────── */
function StoryList({ stories, highlight }: { stories: Story[]; highlight?: Story }) {
  return (
    <section className="flex flex-col gap-2" aria-label="كل القضايا">
      {stories.map((s) => (
        <Link key={s.lesson} to={`/s/mahkama/l/${s.lesson}`} className={`glass flex flex-col gap-1 rounded-[18px] p-3.5 ${s === highlight ? 'border-[rgba(245,158,11,0.5)]' : ''}`}>
          <span className="text-xs font-semibold text-[#C4B5FD]">الدرس {s.lesson}{s === highlight ? ' · قضية اليوم' : ''}</span>
          <span className="font-serif text-[17px] font-bold leading-relaxed">{s.title}</span>
          <span className="line-clamp-2 text-[13px] leading-relaxed text-muted">{s.text}</span>
        </Link>
      ))}
    </section>
  );
}

export function CourtPage() {
  const { data } = useAsync(() => loadExtras('mahkama'), []);
  const stories = (data?.stories ?? []) as Story[];
  const today = stories.length ? storyOfDay(stories) : undefined;
  return (
    <Page title="المحكمة الافتراضية" back="/" accent="#6366F1">
      {!today ? <div className="h-48 animate-pulse rounded-3xl bg-white/5" /> : (
        <>
          <Link to={`/s/mahkama/l/${today.lesson}`} className="flex flex-col gap-2 rounded-[26px] border border-[rgba(129,140,248,0.35)] p-5" style={{ background: 'linear-gradient(140deg, rgba(99,102,241,0.38), rgba(15,23,42,0.85) 55%, rgba(245,158,11,0.18))' }}>
            <span className="text-xs font-semibold text-amber-soft">قضية اليوم · الدرس {today.lesson}</span>
            <span className="font-serif text-2xl font-bold leading-normal">{today.title}</span>
            <span className="text-[15px] leading-relaxed text-text-2">{today.text}</span>
            <span className="mt-1 text-sm font-semibold text-indigo-soft">افتح الدرس وشوف شلون تحكم ←</span>
          </Link>
          <h2 className="mt-2 text-base font-bold">كل القضايا ({stories.length})</h2>
          <StoryList stories={stories} highlight={today} />
        </>
      )}
    </Page>
  );
}

export function ToolsPage() {
  const { id = '' } = useParams();
  const s = subjectById(id);
  const { data: ex, error } = useAsync(() => loadExtras(id), [id]);
  if (!s) return <main className="p-10 text-center">المادة غير موجودة.</main>;
  const TITLES: Record<string, string> = { mawarith: 'حلّال المسائل', uqubat: 'مدرّب التكييف', uqud: 'أي عقد هذا؟ والمقارنات', sharikat: 'ملخص الشركات بالصور', mahkama: 'قضايا المحكمة الافتراضية' };
  return (
    <Page title={TITLES[id] ?? 'أدوات المادة'} back={`/s/${id}`} accent={s.accent}>
      {error ? <p className="glass rounded-2xl p-4 text-sm text-text-2">تعذّر التحميل. أعد المحاولة.</p>
        : !ex ? <div className="h-48 animate-pulse rounded-3xl bg-white/5" />
        : id === 'mawarith' ? <MawarithTools />
        : id === 'uqubat' ? <Takyeef cases={ex.cases as PenalCase[]} />
        : id === 'uqud' ? <UqudTools drill={ex.whichContract as Drill[]} compare={ex.compare as { title: string; html: string }} />
        : id === 'sharikat' ? <Gallery pages={ex.summaryPages as never} />
        : id === 'mahkama' ? <StoryList stories={ex.stories as Story[]} />
        : <p className="glass rounded-2xl p-4 text-sm text-text-2">هذه المادة بدون أدوات خاصة.</p>}
    </Page>
  );
}
