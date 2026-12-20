import { useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { loadIndex, loadQuestions, subjectById, SUBJECTS, type Question } from '../../data/content';
import { db } from '../../data/db';
import { Icon } from '../../ui/Icon';
import { useAsync, useLive } from '../../ui/useLive';
import { QuizRunner } from './QuizRunner';
import { useGuided } from './useGuided';
import { LockedLesson } from '../reader/LessonReader';
import { isEssayId } from '../essays/check';
import { finishLessonQuiz, mistakesToPractice, newSeed, pickQuestions, PASS } from './quiz';

const LESSON_QUIZ_SIZE = 10;
const PRACTICE_SIZE = 10;

function Loading() {
  return <main className="flex min-h-dvh items-center justify-center text-muted">جارٍ التحميل…</main>;
}

export function LessonQuiz() {
  const { id = '', n = '' } = useParams();
  const s = subjectById(id);
  const { data: all } = useAsync(() => loadQuestions(id), [id]);
  const { data: index } = useAsync(() => loadIndex(id), [id]);
  const lessonId = `${id}:${n}`;
  const guided = useGuided(id);
  const qs = useMemo(() => (all ? pickQuestions(all.filter((q) => q.lesson === Number(n)), LESSON_QUIZ_SIZE, newSeed()) : null), [all, n]);
  if (!s) return <main className="p-10 text-center">المادة غير موجودة.</main>;
  if (!qs || !index) return <Loading />;
  if (guided.ready && guided.locked.has(lessonId)) return <LockedLesson subject={id} before={guided.before(lessonId)} />;
  const pos = index.findIndex((l) => l.n === Number(n));
  const next = index[pos + 1];
  return (
    <QuizRunner
      title={`${s.short} · اختبار ${index[pos]?.num ?? `الدرس ${n}`}`}
      accent={s.accent}
      questions={qs}
      mode="lesson"
      backTo={`/s/${id}/l/${n}`}
      onFinish={(r) => finishLessonQuiz(db, lessonId, r.pct)}
      extraActions={(r) => (
        <>
          {next && r.pct >= PASS && <Link className="btn-glass flex items-center justify-center" to={`/s/${id}/l/${next.n}`}>الدرس التالي: {next.title}</Link>}
          <Link className="btn-glass flex items-center justify-center" to={`/s/${id}/l/${n}`}>رجوع للدرس</Link>
        </>
      )}
    />
  );
}

export function SubjectPractice() {
  const { id = '' } = useParams();
  const s = subjectById(id);
  const { data: all } = useAsync(() => loadQuestions(id), [id]);
  const qs = useMemo(() => (all ? pickQuestions(all, PRACTICE_SIZE, newSeed()) : null), [all]);
  if (!s) return <main className="p-10 text-center">المادة غير موجودة.</main>;
  if (!qs) return <Loading />;
  return <QuizRunner title={`${s.short} · ${PRACTICE_SIZE} أسئلة عشوائية`} accent={s.accent} questions={qs} mode="lesson" backTo={`/s/${id}`} />;
}

async function loadMistakeQuestions(ids: string[]): Promise<Question[]> {
  const bySubject = new Map<string, Set<string>>();
  for (const id of ids) {
    const s = id.split(':')[0]!;
    if (!bySubject.has(s)) bySubject.set(s, new Set());
    bySubject.get(s)!.add(id);
  }
  const lists = await Promise.all([...bySubject].map(async ([s, set]) => (await loadQuestions(s)).filter((q) => set.has(q.id))));
  const byId = new Map(lists.flat().map((q) => [q.id, q]));
  return ids.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []));
}

export function MistakesPractice() {
  const [params] = useSearchParams();
  const subject = params.get('s') ?? undefined;
  const { data: qs } = useAsync(async () => (await loadMistakeQuestions(await mistakesToPractice(db, subject))).slice(0, 15), [subject]);
  if (!qs) return <Loading />;
  const s = subject ? subjectById(subject) : undefined;
  return <QuizRunner title={`بنك الأخطاء${s ? ` · ${s.short}` : ''}`} accent="#F59E0B" questions={qs} mode="mistakes" backTo="/mistakes" />;
}

export function MistakesPage() {
  const rows = useLive(() => db.mistakes.where('cleared').equals(0).toArray(), []);
  const cleared = useLive(() => db.mistakes.where('cleared').equals(1).count(), []);
  const bySubject = new Map<string, number>();
  for (const r of rows ?? []) bySubject.set(r.subject, (bySubject.get(r.subject) ?? 0) + 1);
  const total = rows?.length ?? 0;
  const essayMistakes = rows?.filter((r) => isEssayId(r.questionId)).length ?? 0;
  return (
    <main className="relative min-h-dvh overflow-hidden">
      <div className="relative mx-auto flex max-w-xl flex-col gap-4 px-[18px] pt-14 pb-32">
        <Link to="/" aria-label="رجوع" className="flex h-11 w-11 items-center justify-center rounded-[15px] border border-white/10 bg-white/5">
          <Icon name="back" size={20} color="#E2E8F0" width={2} />
        </Link>
        <h1 className="font-serif text-[32px] font-bold">بنك الأخطاء</h1>
        <p className="text-sm leading-relaxed text-text-2">كل سؤال تخطئ فيه بأي مادة يجي هنا. إذا جاوبته صح مرتين يطلع من البنك.</p>
        <section className="grid grid-cols-2 gap-2.5">
          <div className="rounded-[22px] border border-[rgba(245,158,11,0.3)] bg-[rgba(245,158,11,0.10)] p-4">
            <span className="text-3xl font-bold">{rows ? total : '…'}</span>
            <p className="text-xs text-[#FDE68A]">سؤالاً بانتظار المراجعة</p>
          </div>
          <div className="glass rounded-[22px] p-4">
            <span className="text-3xl font-bold">{cleared ?? '…'}</span>
            <p className="text-xs text-muted">سؤالاً تجاوزته</p>
          </div>
        </section>
        {rows && total === 0 ? (
          <div className="glass rounded-3xl p-5 text-center text-text-2">البنك فارغ. الأسئلة اللي تخطئ بيها بالاختبارات تظهر هنا.</div>
        ) : (
          <>
            <Link to="/mistakes/practice" className="btn-primary flex items-center justify-center">راجع أخطاء كل المواد</Link>
            {essayMistakes > 0 && (
              <Link to="/mistakes/essays" className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-[rgba(245,158,11,0.4)] bg-[rgba(245,158,11,0.10)] text-sm font-bold">
                <Icon name="pen" size={18} color="#FCD34D" /> الأسئلة المقالية اللي ما عرفتها ({essayMistakes})
              </Link>
            )}
            <section className="flex flex-col gap-2" aria-label="حسب المادة">
              {SUBJECTS.filter((s) => bySubject.has(s.id)).map((s) => (
                <Link key={s.id} to={`/mistakes/practice?s=${s.id}`} className="glass flex items-center gap-3 rounded-[18px] p-3.5">
                  <Icon name={s.icon} size={20} color={s.accent} />
                  <span className="flex-1 text-sm font-semibold">{s.name}</span>
                  <span className="text-sm font-bold text-amber-soft">{bySubject.get(s.id)}</span>
                </Link>
              ))}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
