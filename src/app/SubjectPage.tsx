import { Link, useNavigate, useParams } from 'react-router';
import { useGuided } from '../features/quiz/useGuided';
import { OfflineButton } from '../features/offline/OfflineButton';
import { PASS } from '../features/quiz/quiz';
import { groupLessons, loadIndex, subjectById } from '../data/content';
import { db, subjectProgress } from '../data/db';
import { lessonStates } from '../data/stats';
import { Glow } from '../ui/Glow';
import { Icon } from '../ui/Icon';
import { useAsync, useLive } from '../ui/useLive';
import { useState } from 'react';
import { PrintSheet } from '../features/print/PrintSheet';

const fmt = (n: number) => n.toLocaleString('en-US');

/** Extra study tools that some subjects have (built in M7). */
const TOOLS: Record<string, { label: string; icon: string }> = {
  sharikat: { label: 'ملخص الشركات بالصور', icon: 'image' },
  mahkama: { label: 'قضايا المحكمة الافتراضية', icon: 'gavel' },
  uqubat: { label: 'مدرّب التكييف', icon: 'scales' },
  uqud: { label: 'أي عقد هذا؟ والمقارنات', icon: 'pen' },
  mawarith: { label: 'حلّال المسائل', icon: 'tree' },
};

export function SubjectPage() {
  const { id = '' } = useParams();
  const s = subjectById(id);
  const { data: idx, error } = useAsync(() => loadIndex(id), [id]);
  const prog = useLive(() => subjectProgress(db, id, s?.counts.lessons ?? 0), [id]);
  const states = useLive(() => lessonStates(db, id), [id]) ?? {};
  const { guided, locked, before, best: quizBest } = useGuided(id);
  const navigate = useNavigate();
  const [printing, setPrinting] = useState(false);

  if (!s) return <main className="p-10 text-center">المادة غير موجودة. <Link className="text-indigo-soft underline" to="/">الرئيسية</Link></main>;
  const pct = prog?.pct ?? 0;
  const tool = TOOLS[id];

  return (
    <main className="relative min-h-dvh overflow-hidden">
      <Glow color={`${s.accent}4D`} className="-top-24 -left-10 h-[320px] w-[320px]" />
      <div className="relative mx-auto flex max-w-xl flex-col gap-3.5 px-[18px] pt-14 pb-32">
        <header className="flex items-center justify-between">
          <Link to="/" aria-label="رجوع" className="flex h-11 w-11 items-center justify-center rounded-[15px] border border-white/10 bg-white/5">
            <Icon name="back" size={20} color="#E2E8F0" width={2} />
          </Link>
          <span className="text-xs text-muted">{s.law ?? ''}</span>
          <button onClick={() => setPrinting(true)} aria-label="طباعة" className="flex h-11 w-11 items-center justify-center rounded-[15px] border border-white/10 bg-white/5">
            <Icon name="print" size={19} color="#E2E8F0" />
          </button>
        </header>
        {printing && <PrintSheet subject={id} onClose={() => setPrinting(false)} />}

        <div className="flex flex-col gap-1 px-0.5 pt-1.5">
          <span className="text-xs font-semibold" style={{ color: s.accent }}>{s.branch} · {s.credit}</span>
          <h1 className="font-serif text-[34px] font-bold leading-tight">{s.name}</h1>
        </div>

        <section className="grid grid-cols-2 gap-2.5">
          <div className="row-span-2 flex flex-col items-center justify-center gap-2.5 rounded-3xl border p-4"
            style={{ borderColor: `${s.accent}4D`, background: `linear-gradient(160deg, ${s.accent}2E, rgba(255,255,255,0.04))` }}>
            <div role="img" aria-label={`مكتمل ${pct}٪`} className="flex h-28 w-28 items-center justify-center rounded-full"
              style={{ background: `conic-gradient(${s.accent} 0 ${pct}%, rgba(255,255,255,0.10) ${pct}% 100%)` }}>
              <div className="flex h-[94px] w-[94px] flex-col items-center justify-center rounded-full bg-[#0E1626]">
                <span className="text-[26px] font-bold leading-tight">{pct}٪</span>
                <span className="text-[11px] text-muted">مكتمل</span>
              </div>
            </div>
            <span className="text-center text-[13px] text-text-2">{prog?.done ?? 0} من {s.counts.lessons} درساً</span>
          </div>
          <Link to={`/s/${id}/questions`} className="glass flex flex-col gap-1.5 rounded-[20px] p-3.5">
            <Icon name="question" size={20} color="#A5B4FC" />
            <span className="text-lg font-bold">{fmt(s.counts.questions)}</span>
            <span className="text-xs text-muted">سؤالاً</span>
          </Link>
          <Link to={`/review?s=${id}`} className="flex flex-col gap-1.5 rounded-[20px] border border-[rgba(245,158,11,0.28)] bg-[rgba(245,158,11,0.10)] p-3.5">
            <Icon name="cards" size={20} color="#FCD34D" />
            <span className="text-lg font-bold">{fmt(s.counts.cards)}</span>
            <span className="text-xs text-[#E2E8F0]">بطاقة مراجعة</span>
          </Link>
          <Link to={`/exam?s=${id}`} className="btn-primary col-span-2 flex h-14 items-center justify-center gap-2.5 text-[15px] shadow-[0_12px_30px_rgba(99,102,241,0.35)]">
            <Icon name="clock" size={20} color="#fff" />
            الامتحان الشامل للمادة
          </Link>
          <Link to={`/s/${id}/summary`} className="col-span-2 flex items-center gap-3 rounded-[18px] border border-[rgba(16,185,129,0.4)] bg-[rgba(16,185,129,0.10)] p-3.5">
            <Icon name="doc" size={20} color="#6EE7B7" />
            <span className="flex flex-1 flex-col">
              <span className="text-sm font-semibold">الملخص</span>
              <span className="text-xs text-text-2">لليلة الامتحان — تعاريف، مدد وأرقام، مقارنات، فخاخ</span>
            </span>
            <Icon name="next" size={18} color="#94A3B8" />
          </Link>
          {(s.counts.wizari ?? 0) > 0 && (
            <Link to={`/s/${id}/wizari`} className="col-span-2 flex items-center gap-3 rounded-[18px] border border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.10)] p-3.5">
              <Icon name="check" size={20} color="#7DD3FC" />
              <span className="flex flex-1 flex-col">
                <span className="text-sm font-semibold">الأسئلة الوزارية</span>
                <span className="text-xs text-text-2">{s.counts.wizari} سؤالاً بنمط الامتحان الوزاري التقويمي — خمس خيارات</span>
              </span>
              <Icon name="next" size={18} color="#94A3B8" />
            </Link>
          )}
          {s.counts.essays > 0 && (
            <Link to={`/s/${id}/essays`} className="col-span-2 flex items-center gap-3 rounded-[18px] border border-[rgba(245,158,11,0.4)] bg-[rgba(245,158,11,0.10)] p-3.5">
              <Icon name="pen" size={20} color="#FCD34D" />
              <span className="flex flex-1 flex-col">
                <span className="text-sm font-semibold">الأسئلة المقالية</span>
                <span className="text-xs text-text-2">{s.counts.essays} سؤالاً — تعاريف، تعدادات، توضيح، تكلّم، فراغات</span>
              </span>
              <Icon name="next" size={18} color="#94A3B8" />
            </Link>
          )}
          {tool && (
            <Link to={`/s/${id}/tools`} className="glass col-span-2 flex items-center gap-3 rounded-[18px] p-3.5">
              <Icon name={tool.icon} size={20} color={s.accent} />
              <span className="flex-1 text-sm font-semibold">{tool.label}</span>
              <Icon name="next" size={18} color="#94A3B8" />
            </Link>
          )}
        </section>

        <label className="glass flex min-h-14 cursor-pointer items-center gap-3 rounded-[18px] px-3.5 py-3">
          <span className="flex flex-1 flex-col">
            <span className="text-sm font-semibold">المسار الموجّه</span>
            <span className="text-xs leading-relaxed text-muted">يفتح الدرس بعد ما تنجح باختبار الدرس اللي قبله بـ{PASS}٪</span>
          </span>
          <input type="checkbox" role="switch" checked={guided} onChange={(e) => db.settings.put({ key: `guided:${id}`, value: e.target.checked })}
            className="peer sr-only" />
          <span aria-hidden="true" className="relative h-7 w-12 rounded-full bg-white/15 transition-colors peer-checked:bg-indigo peer-focus-visible:outline-2 peer-focus-visible:outline-indigo-soft after:absolute after:top-1 after:right-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:-translate-x-5" />
        </label>

        <OfflineButton subject={id} />

        {error ? (
          <div role="alert" className="glass rounded-2xl p-4 text-sm text-text-2">تعذّر تحميل الدروس. تأكد من الاتصال وأعد المحاولة.</div>
        ) : !idx ? (
          <div className="flex flex-col gap-2">{Array.from({ length: 6 }, (_, i) => <div key={i} className="h-16 animate-pulse rounded-[18px] bg-white/5" />)}</div>
        ) : (
          groupLessons(idx).map((g, gi) => (
            <section key={gi} className="flex flex-col gap-2" aria-label={g.bab || 'الدروس'}>
              {g.bab && <h2 className="mt-3 font-serif text-xl font-bold leading-snug" style={{ color: s.accent }}>{g.bab}</h2>}
              {g.fasls.map((f, fi) => (
                <div key={fi} className="flex flex-col gap-2">
                  {f.fasl && <h3 className="mt-1 text-sm font-semibold text-text-2">{f.fasl}</h3>}
                  {f.lessons.map((l) => {
                    const st = states[l.id];
                    const done = st === 'done';
                    const reading = typeof st === 'number' && st > 0;
                    const best = quizBest[l.id] ?? 0;
                    if (locked.has(l.id)) {
                      const prev = before(l.id);
                      return (
                        <button key={l.id} onClick={() => prev && navigate(prev.questions ? `/s/${id}/l/${prev.n}/quiz` : `/s/${id}/l/${prev.n}`)} aria-label={`${l.title} — مقفول`}
                          className="flex items-center gap-3 rounded-[18px] border border-white/5 bg-white/[0.02] px-3.5 py-3 text-start opacity-70">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/5 text-sm font-bold text-muted">{l.n}</span>
                          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <span className="text-sm font-semibold leading-relaxed text-text-2">{l.title}</span>
                            <span className="text-xs text-muted">{prev && !prev.questions ? 'يُفتح بعد قراءة الدرس السابق' : `يُفتح بعد اجتياز اختبار الدرس السابق بـ${PASS}٪`}</span>
                          </span>
                          <Icon name="lock" size={18} color="#8A93A1" />
                        </button>
                      );
                    }
                    return (
                      <Link key={l.id} to={`/s/${id}/l/${l.n}`}
                        className={`flex items-center gap-3 rounded-[18px] border px-3.5 py-3 ${reading ? 'border-[rgba(129,140,248,0.55)] bg-[rgba(99,102,241,0.16)]' : 'border-white/10 bg-white/[0.045]'}`}>
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${done ? '' : reading ? 'bg-indigo text-white' : 'bg-white/5 text-muted'}`}
                          style={done ? { background: `${s.accent}2E`, color: s.accent } : undefined}>
                          {done ? <Icon name="check" size={18} width={2.4} /> : l.n}
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className="text-sm font-semibold leading-relaxed">{l.title}</span>
                          <span className="text-xs text-muted">{l.num} · {l.minutes} دقائق{reading ? ` · قرأت ${st}٪` : ''}{best ? ` · اختبار ${best}٪` : ''}</span>
                        </span>
                      </Link>
                    );
                  })}
                </div>
              ))}
            </section>
          ))
        )}
      </div>
    </main>
  );
}
