import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { db } from '../../data/db';
import { loadEssays, loadIndex, subjectById, SUBJECTS, type Essay, type EssayType } from '../../data/content';
import { useAsync } from '../../ui/useLive';
import { Icon } from '../../ui/Icon';
import { mistakesToPractice } from '../quiz/quiz';
import { useGuided } from '../quiz/useGuided';
import { LockedLesson } from '../reader/LessonReader';
import { EssayRunner } from './EssayRunner';
import { isEssayId, TYPE_NAME } from './check';

const TYPES: EssayType[] = ['def', 'enum', 'explain', 'compare', 'discuss', 'blank'];
const lessonLink = (e: Essay) => `/s/${e.id.split(':')[0]}/l/${e.lesson}`;
const Loading = () => <main className="flex min-h-dvh items-center justify-center text-muted">جارٍ التحميل…</main>;

/** #/s/:id/l/:n/essays — the essay questions of one lesson. */
export function LessonEssays() {
  const { id = '', n = '' } = useParams();
  const lessonId = `${id}:${n}`;
  const guided = useGuided(id);
  const { data } = useAsync(() => loadEssays(id), [id]);
  const list = useMemo(() => data?.filter((e) => e.lesson === Number(n)).sort((a, b) => TYPES.indexOf(a.type) - TYPES.indexOf(b.type)) ?? null, [data, n]);
  if (!list) return <Loading />;
  if (guided.ready && guided.locked.has(lessonId)) return <LockedLesson subject={id} before={guided.before(lessonId)} />;
  return <EssayRunner essays={list} title={`أسئلة مقالية — الدرس ${n} · ${subjectById(id)?.short ?? ''}`} backTo={`/s/${id}/l/${n}`} lessonLink={lessonLink} />;
}

/** #/s/:id/essays — a subject's essay questions: by lesson (default) or a mixed test by type (like the written exam). */
export function SubjectEssays() {
  const { id = '' } = useParams();
  const [sp, setSp] = useSearchParams();
  const s = subjectById(id);
  const { data } = useAsync(() => loadEssays(id), [id]);
  const { data: index } = useAsync(() => loadIndex(id), [id]);
  const guided = useGuided(id);
  const view = sp.get('v') === 'test' ? 'test' : 'lessons';
  const [types, setTypes] = useState<EssayType[]>(TYPES);
  const [count, setCount] = useState(15);
  const started = sp.get('go') === '1';
  const pool = useMemo(() => data?.filter((e) => types.includes(e.type)) ?? [], [data, types]);
  const picked = useMemo(() => [...pool].sort(() => Math.random() - 0.5).slice(0, count), [pool, count, started]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!data || !s) return <Loading />;
  if (started) return <EssayRunner essays={picked} title={`أسئلة مقالية — ${s.short}`} backTo={`/s/${id}/essays?v=test`} lessonLink={lessonLink} />;
  return (
    <main className="relative min-h-dvh">
      <div className="mx-auto flex max-w-xl flex-col gap-4 px-[18px] pt-14 pb-36">
        <div className="flex items-center gap-3">
          <Link to={`/s/${id}`} aria-label="رجوع" className="flex h-11 w-11 items-center justify-center rounded-[15px] border border-white/10 bg-white/5"><Icon name="back" size={20} /></Link>
          <div className="min-w-0">
            <span className="text-xs font-bold" style={{ color: s.accent }}>{s.name}</span>
            <h1 className="font-serif text-[26px] font-bold">الأسئلة المقالية</h1>
          </div>
        </div>
        {data.length === 0 ? (
          <div className="glass rounded-[22px] p-5 text-sm leading-relaxed text-text-2">أسئلة هذي المادة المقالية بعدها تنكتب. موجودة هسه بـ: {SUBJECTS.filter((x) => x.counts.essays).map((x) => x.short).join('، ') || '—'}.</div>
        ) : (
          <>
            <div role="tablist" aria-label="طريقة العرض" className="grid grid-cols-2 gap-1 rounded-2xl border border-white/10 bg-white/5 p-1">
              {([['lessons', 'حسب الدروس'], ['test', 'امتحان تجريبي']] as const).map(([v, label]) => (
                <button key={v} role="tab" aria-selected={view === v} onClick={() => setSp(v === 'test' ? { v } : {}, { replace: true })}
                  className={`h-10 rounded-xl text-sm ${view === v ? 'bg-[rgba(245,158,11,0.18)] font-bold text-text' : 'text-muted'}`}>{label}</button>
              ))}
            </div>
            {view === 'lessons' ? (
              <ol aria-label="الأسئلة المقالية حسب الدروس" className="flex flex-col gap-2">
                {(index ?? []).flatMap((l) => {
                  const qs = data.filter((e) => e.lesson === l.n);
                  if (!qs.length) return [];
                  const locked = guided.ready && guided.locked.has(l.id);
                  const kinds = TYPES.filter((t) => qs.some((e) => e.type === t));
                  return [
                    <li key={l.n}>
                      <Link to={`/s/${id}/l/${l.n}/essays`} className={`glass flex items-center gap-3 rounded-[18px] p-3.5 ${locked ? 'opacity-50' : ''}`}>
                        <span className="flex h-10 w-10 flex-none items-center justify-center rounded-[13px] bg-[rgba(245,158,11,0.14)] text-sm font-bold text-amber">{l.n}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs text-muted">{l.num}</span>
                          <span className="block truncate text-[15px] font-semibold">{l.title}</span>
                          <span className="block text-xs text-text-2">{qs.length} سؤالاً · {kinds.map((t) => TYPE_NAME[t]).join('، ')}</span>
                        </span>
                        {locked ? <span className="text-xs text-muted">مقفول</span> : <Icon name="back" size={18} className="rotate-180 text-muted" />}
                      </Link>
                    </li>,
                  ];
                })}
              </ol>
            ) : (<>
            <p className="text-[13px] leading-relaxed text-text-2">مثل الامتحان: تعاريف، تعدادات، توضيح، مقارنات، تكلّم، وملء فراغات. كل جواب نموذجي مأخوذ من نص الدرس.</p>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1.5 text-sm font-semibold">الأنواع</legend>
              <div className="flex flex-wrap gap-2">
                {TYPES.map((t) => {
                  const n = data.filter((e) => e.type === t).length;
                  const on = types.includes(t);
                  return (
                    <button key={t} aria-pressed={on} disabled={!n} onClick={() => setTypes((x) => (on ? x.filter((y) => y !== t) : [...x, t]))}
                      className={`h-10 rounded-full border px-3.5 text-[13px] disabled:opacity-30 ${on ? 'border-amber bg-[rgba(245,158,11,0.16)] font-semibold' : 'border-white/10 bg-white/5 text-muted'}`}>
                      {TYPE_NAME[t]} <span className="text-muted">{n}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1.5 text-sm font-semibold">عدد الأسئلة</legend>
              <div className="grid grid-cols-4 gap-2">
                {[10, 15, 25, pool.length].map((c, k) => (
                  <button key={k} aria-pressed={count === c} onClick={() => setCount(c)}
                    className={`h-11 rounded-xl border text-sm ${count === c ? 'border-amber bg-[rgba(245,158,11,0.16)] font-bold' : 'border-white/10 bg-white/5 text-text-2'}`}>
                    {k === 3 ? `الكل (${c})` : c}
                  </button>
                ))}
              </div>
            </fieldset>
            <button disabled={!pool.length} onClick={() => setSp({ v: 'test', go: '1' })} className="btn-primary h-13 disabled:opacity-40">ابدأ ({Math.min(count, pool.length)} سؤالاً)</button>
            </>)}
          </>
        )}
      </div>
    </main>
  );
}

/** #/mistakes/essays — essay questions rated «نصّه» or «ما عرفته»; two «عرفته» here clear one. */
export function MistakeEssays() {
  const { data } = useAsync(async () => {
    const ids = (await mistakesToPractice(db)).filter(isEssayId);
    const subjects = [...new Set(ids.map((i) => i.split(':')[0]!))];
    const all = (await Promise.all(subjects.map((s) => loadEssays(s)))).flat();
    const byId = new Map(all.map((e) => [e.id, e]));
    return ids.map((i) => byId.get(i)).filter((e): e is Essay => !!e);
  }, []);
  if (!data) return <Loading />;
  return <EssayRunner essays={data.slice(0, 20)} mode="mistakes" title="بنك الأخطاء — الأسئلة المقالية" backTo="/mistakes" lessonLink={lessonLink} />;
}
