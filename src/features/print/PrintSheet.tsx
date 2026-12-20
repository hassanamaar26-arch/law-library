import { useEffect, useMemo, useState } from 'react';
import { DENSITIES, DENSITY_LABEL, type Density } from '../../print/density';
import { groupLessons, loadCards, loadIndex, loadLessons, loadQuestions, subjectById } from '../../data/content';
import { useAsync } from '../../ui/useLive';

type Scope = 'lesson' | 'sections' | 'bab' | 'subject' | 'questions' | 'answers' | 'cards';

/** Bottom sheet that prints a lesson, some of its sections, a باب, the subject, or a lesson's questions/cards. */
export function PrintSheet({ subject, lessonN, onClose }: { subject: string; lessonN?: number; onClose: () => void }) {
  const s = subjectById(subject)!;
  const { data: index } = useAsync(() => loadIndex(subject), [subject]);
  const lesson = index?.find((l) => l.n === lessonN);
  const babs = useMemo(() => (index ? groupLessons(index).filter((g) => g.bab) : []), [index]);
  const [scope, setScope] = useState<Scope>(lessonN ? 'lesson' : 'bab');
  const [secs, setSecs] = useState<number[]>([]);
  const [bab, setBab] = useState('');
  // the index loads after the first render: default «باب كامل» to this lesson's باب once it is known
  useEffect(() => {
    if (lesson?.bab) setBab((b) => b || lesson.bab);
  }, [lesson?.bab]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const chosenBab = bab || babs[0]?.bab || '';

  const SCOPES: [Scope, string, boolean][] = [
    ['lesson', 'هذا الدرس كاملاً', !!lessonN],
    ['sections', 'أقسام أختارها من الدرس', !!lessonN && (lesson?.sections.length ?? 0) > 1],
    ['questions', 'أسئلة الدرس (بدون أجوبة)', !!lessonN],
    ['answers', 'أسئلة الدرس مع الأجوبة', !!lessonN],
    ['cards', 'بطاقات الدرس', !!lessonN && (lesson?.cards ?? 0) > 0],
    ['bab', 'باب كامل', babs.length > 0],
    ['subject', `المادة كاملة (${s.counts.lessons} درساً)`, true],
  ];

  const [density, setDensity] = useState<Density>('compact');

  async function go() {
    setBusy(true);
    setErr('');
    try {
      const { printStandalone } = await import('../../print/print');
      const { questionsHtml, cardsHtml } = await import('../../print/printDoc');
      const all = await loadLessons(subject);
      const toPrint = (ls: typeof all) => ls.map((l) => ({ id: l.id, num: l.num, name: l.title, meta: l.meta, html: l.html }));
      const one = all.filter((l) => l.n === lessonN);
      let name = s.name;
      if (scope === 'lesson' || scope === 'sections') {
        if (scope === 'sections' && !secs.length) throw new Error('اختر قسماً واحداً على الأقل');
        name = `${s.short} - ${one[0]!.num}`;
        await printStandalone({ density, subject: s.name, lessons: toPrint(one), sections: scope === 'sections' ? { [one[0]!.id]: [...secs].sort((a, b) => a - b) } : undefined }, name);
      } else if (scope === 'bab') {
        name = `${s.short} - ${chosenBab}`;
        await printStandalone({ density, subject: s.name, lessons: toPrint(all.filter((l) => l.bab === chosenBab)) }, name);
      } else if (scope === 'subject') {
        await printStandalone({ density, subject: s.name, lessons: toPrint(all) }, name);
      } else if (scope === 'cards') {
        const cards = (await loadCards(subject)).filter((c) => c.lesson === lessonN);
        name = `${s.short} - بطاقات ${one[0]!.num}`;
        await printStandalone({ density, subject: s.name, lessons: [], extra: { title: `بطاقات ${one[0]!.num}: ${one[0]!.title}`, html: cardsHtml(cards) } }, name);
      } else {
        const qs = (await loadQuestions(subject)).filter((q) => q.lesson === lessonN);
        const withAnswers = scope === 'answers';
        name = `${s.short} - أسئلة ${one[0]!.num}`;
        await printStandalone({ density, subject: s.name, lessons: [], extra: { title: `أسئلة ${one[0]!.num}: ${one[0]!.title}${withAnswers ? ' — مع الأجوبة' : ''}`, html: questionsHtml(qs, withAnswers) } }, name);
      }
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'تعذّرت الطباعة');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end bg-[rgba(2,4,10,0.65)]" onClick={onClose}>
      <div role="dialog" aria-label="طباعة" className="max-h-[85dvh] w-full overflow-y-auto rounded-t-[28px] border-t border-white/15 bg-glass px-5 pt-3 pb-10" onClick={(e) => e.stopPropagation()}>
        <span className="mx-auto mb-3 block h-1 w-10 rounded bg-white/20" />
        <h2 className="text-base font-bold">طباعة</h2>
        <p className="mb-3 text-xs leading-relaxed text-muted">ورق A4 بخط أميري. لطباعة صفحات معيّنة اكتب أرقامها بخانة «الصفحات» بنافذة الطباعة، ولحفظه PDF اختر «حفظ كـ PDF».</p>
        <div className="flex flex-col gap-2" role="radiogroup" aria-label="ماذا تطبع">
          {SCOPES.filter(([, , ok]) => ok).map(([k, label]) => (
            <label key={k} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border px-3.5 ${scope === k ? 'border-indigo bg-[rgba(99,102,241,0.15)]' : 'border-white/10 bg-white/5'}`}>
              <input type="radio" name="scope" checked={scope === k} onChange={() => setScope(k)} className="accent-indigo-500" />
              <span className="text-sm font-semibold">{label}</span>
            </label>
          ))}
        </div>
        {scope === 'sections' && lesson && (
          <fieldset className="mt-3 flex flex-col gap-1.5 rounded-2xl border border-white/10 p-3">
            <legend className="px-1 text-xs text-muted">الأقسام</legend>
            {lesson.sections.map((t, i) => (
              <label key={i} className="flex min-h-11 items-center gap-3 text-sm">
                <input type="checkbox" checked={secs.includes(i)} onChange={(e) => setSecs((v) => (e.target.checked ? [...v, i] : v.filter((x) => x !== i)))} className="h-5 w-5 accent-indigo-500" />
                <span className="leading-relaxed">{t}</span>
              </label>
            ))}
          </fieldset>
        )}
        {scope === 'bab' && (
          <select aria-label="الباب" value={chosenBab} onChange={(e) => setBab(e.target.value)} className="mt-3 h-12 w-full rounded-xl border border-white/15 bg-ink px-3 text-sm">
            {babs.map((g) => <option key={g.bab} value={g.bab}>{g.bab} ({g.fasls.reduce((n, f) => n + f.lessons.length, 0)} دروس)</option>)}
          </select>
        )}
        <div className="mt-4 flex flex-col gap-1.5" role="radiogroup" aria-label="حجم الطباعة">
          <span className="text-sm font-semibold">حجم الطباعة</span>
          <div className="grid grid-cols-3 gap-2">
            {DENSITIES.map((d) => (
              <button key={d} role="radio" aria-checked={density === d} onClick={() => setDensity(d)}
                className={`min-h-11 rounded-xl border text-[13px] font-semibold ${density === d ? 'border-indigo bg-[rgba(99,102,241,0.18)]' : 'border-white/10 bg-white/5 text-text-2'}`}>
                {DENSITY_LABEL[d]}
              </button>
            ))}
          </div>
        </div>
        {err && <p role="alert" className="mt-3 text-sm text-[#FCA5A5]">{err}</p>}
        <div className="mt-4 flex gap-2.5">
          <button onClick={onClose} className="btn-glass flex-1">إلغاء</button>
          <button onClick={go} disabled={busy} className="btn-primary flex-1 disabled:opacity-60">{busy ? 'جارٍ التجهيز…' : 'اطبع'}</button>
        </div>
      </div>
    </div>
  );
}
