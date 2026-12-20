import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { db } from '../../data/db';
import { loadEssays, subjectById, SUBJECTS, type Essay, type EssayType } from '../../data/content';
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
  const list = useMemo(() => data?.filter((e) => e.lesson === Number(n)) ?? null, [data, n]);
  if (!list) return <Loading />;
  if (guided.ready && guided.locked.has(lessonId)) return <LockedLesson subject={id} before={guided.before(lessonId)} />;
  return <EssayRunner essays={list} title={`أسئلة مقالية — الدرس ${n} · ${subjectById(id)?.short ?? ''}`} backTo={`/s/${id}/l/${n}`} lessonLink={lessonLink} />;
}

/** #/s/:id/essays — a subject's essay questions, by type (like the written exam). */
export function SubjectEssays() {
  const { id = '' } = useParams();
  const [sp, setSp] = useSearchParams();
  const s = subjectById(id);
  const { data } = useAsync(() => loadEssays(id), [id]);
  const [types, setTypes] = useState<EssayType[]>(TYPES);
  const [count, setCount] = useState(15);
  const started = sp.get('go') === '1';
  const pool = useMemo(() => data?.filter((e) => types.includes(e.type)) ?? [], [data, types]);
  const picked = useMemo(() => [...pool].sort(() => Math.random() - 0.5).slice(0, count), [pool, count, started]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!data || !s) return <Loading />;
  if (started) return <EssayRunner essays={picked} title={`أسئلة مقالية — ${s.short}`} backTo={`/s/${id}/essays`} lessonLink={lessonLink} />;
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
            <button disabled={!pool.length} onClick={() => setSp({ go: '1' })} className="btn-primary h-13 disabled:opacity-40">ابدأ ({Math.min(count, pool.length)} سؤالاً)</button>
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
