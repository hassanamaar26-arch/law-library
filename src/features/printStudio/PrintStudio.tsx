import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { db } from '../../data/db';
import { groupLessons, loadCards, loadEssays, loadExtras, loadIndex, loadLessons, loadQuestions, loadSummary, SUBJECTS, subjectById } from '../../data/content';
import { useAsync, useLive } from '../../ui/useLive';
import { Icon } from '../../ui/Icon';
import { clearBasket, loadBasket, moveItem, newKey, removeItem, saveItem, totalPages } from './basket';
import { DENSITIES, DENSITY_LABEL, type Density } from '../../print/density';
import { BOX_KINDS, BOX_LABEL, clampPages, flowHtml, itemChunks, itemTitle, KIND_LABEL, subjectPictures, type BoxKind, type PrintItem, type PrintKind, type SubjectData } from './content';

const CREDIT = 'إعداد: محمد الزمو';
const KINDS: PrintKind[] = ['text', 'summary', 'questions', 'answers', 'wizari', 'wizari-answers', 'essays', 'essays-answers', 'cards', 'pictures'];

// ---- data + layout (cached for the session: the editor and «اطبع الكل» reuse the same pages) ----
const dataCache = new Map<string, Promise<SubjectData>>();
function subjectData(id: string): Promise<SubjectData> {
  if (!dataCache.has(id))
    dataCache.set(id, Promise.all([loadLessons(id), loadQuestions(id), loadCards(id), loadExtras(id).catch(() => null), loadEssays(id).catch(() => []), loadSummary(id).catch(() => [])]).then(([lessons, questions, cards, extras, essays, summary]) => ({ lessons, questions, cards, extras, essays, summary })));
  return dataCache.get(id)!;
}
const pageCache = new Map<string, Promise<string[]>>();
type PartSpec = Pick<PrintItem, 'subject' | 'kind' | 'from' | 'to' | 'density' | 'omit'>;
const omitOf = (it: PartSpec) => (it.kind === 'text' ? [...(it.omit ?? [])].sort() : []);
const sig = (it: PartSpec) => `${it.subject}|${it.kind}|${Math.min(it.from, it.to)}|${Math.max(it.from, it.to)}|${it.density ?? 'normal'}|${omitOf(it).join(',')}`;
async function itemPages(it: PartSpec, onProgress?: (n: number) => void): Promise<string[]> {
  const k = sig(it);
  if (!pageCache.has(k)) {
    const p = (async () => {
      const { layoutPages } = await import('../../print/layout');
      const chunks = itemChunks(it.kind, await subjectData(it.subject), it.from, it.to, omitOf(it));
      const density = it.density ?? 'normal';
      return layoutPages(flowHtml(chunks, density, it.kind), { subject: subjectById(it.subject)!.name, credit: CREDIT, title: itemTitle(it), density }, onProgress);
    })();
    pageCache.set(k, p);
    p.catch(() => pageCache.delete(k));
  }
  return pageCache.get(k)!;
}

// ---- the list ----
export function PrintStudio() {
  const items = useLive(() => loadBasket(db), []);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const total = items ? totalPages(items) : 0;

  async function collect() {
    const parts = [];
    for (const [i, it] of items!.entries()) {
      setBusy(`جارٍ تجهيز الجزء ${i + 1} من ${items!.length}…`);
      const pages = await itemPages(it);
      const [a, b] = clampPages(it.pageFrom, it.pageTo, pages.length);
      parts.push({ subject: subjectById(it.subject)!.name, credit: CREDIT, title: itemTitle(it), density: it.density ?? 'normal', pages: pages.slice(a - 1, b) });
    }
    return parts;
  }
  const progress = (done: number, all: number) => setBusy(`جارٍ إعداد الصفحات… ${done} من ${all}`);

  async function run(action: 'print' | 'pdf') {
    if (!items?.length || busy) return;
    setErr('');
    try {
      const parts = await collect();
      const { printBook, saveBookPdf } = await import('../../print/print');
      const name = `المكتبة القانونية - ${total} صفحة`;
      if (action === 'print') await printBook(parts, name, progress);
      else await saveBookPdf(parts, name, progress);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'تعذّرت الطباعة');
    } finally {
      setBusy('');
    }
  }

  return (
    <main className="relative min-h-dvh">
      <div className="mx-auto flex max-w-xl flex-col gap-4 px-[18px] pt-14 pb-36">
        <div className="flex items-center gap-3">
          <Link to="/" aria-label="رجوع" className="flex h-11 w-11 items-center justify-center rounded-[15px] border border-white/10 bg-white/5"><Icon name="back" size={20} /></Link>
          <h1 className="font-serif text-[30px] font-bold">الطباعة</h1>
        </div>
        <p className="text-[13px] leading-relaxed text-text-2">اجمع صفحات من أي مادة وأي قسم، وكل جزء تختار صفحاته بنفسك، وبعدين اطبعها كلها مرة وحدة بملف واحد مرقّم.</p>

        {items === undefined ? (
          <div className="h-24 animate-pulse rounded-[22px] bg-white/5" />
        ) : items.length === 0 ? (
          <div className="glass flex flex-col items-center gap-3 rounded-[22px] p-6 text-center">
            <Icon name="print" size={30} color="#A5B4FC" />
            <p className="font-bold">القائمة فارغة</p>
            <p className="text-[13px] leading-relaxed text-text-2">أضف جزءاً: اختر المادة، ونوع المحتوى، والدروس، وبعدين الصفحات اللي تريدها.</p>
          </div>
        ) : (
          <ol className="flex flex-col gap-2.5" aria-label="قائمة الطباعة">
            {items.map((it, i) => {
              const s = subjectById(it.subject);
              const n = it.pageTo - it.pageFrom + 1;
              return (
                <li key={it.key} className="glass flex flex-col gap-2 rounded-[20px] p-3.5">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-sm font-bold">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <span className="text-xs font-bold" style={{ color: s?.accent }}>{s?.name ?? it.subject}</span>
                      <p className="text-sm font-semibold leading-relaxed">{itemTitle(it)}</p>
                      <p className="text-xs text-muted">الصفحات {it.pageFrom}–{it.pageTo} من {it.pages} · {n} {n === 1 ? 'صفحة' : 'صفحات'} · {DENSITY_LABEL[it.density ?? 'normal']}{it.kind === 'text' && it.omit?.length ? ` · بدون ${it.omit.map((k) => BOX_LABEL[k]).join('، ')}` : ''}</p>
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <button aria-label="لفوق" disabled={i === 0} onClick={() => moveItem(db, it.key, -1)} className="btn-glass h-10 w-10 px-0 disabled:opacity-30">↑</button>
                    <button aria-label="لجوّه" disabled={i === items.length - 1} onClick={() => moveItem(db, it.key, 1)} className="btn-glass h-10 w-10 px-0 disabled:opacity-30">↓</button>
                    <Link to={`/print/edit/${it.key}`} className="btn-glass flex h-10 flex-1 items-center justify-center text-sm">تعديل</Link>
                    <button onClick={() => removeItem(db, it.key)} className="btn-glass h-10 flex-1 text-sm text-[#FCA5A5]">حذف</button>
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        <Link to="/print/new" className="btn-glass flex min-h-12 items-center justify-center gap-2 font-semibold"><span className="text-lg">+</span> أضف جزءاً</Link>

        {items && items.length > 0 && (
          <>
            {err && <p role="alert" className="text-sm text-[#FCA5A5]">{err}</p>}
            <button onClick={() => run('print')} disabled={!!busy} className="btn-primary flex min-h-13 items-center justify-center gap-2 disabled:opacity-70">
              <Icon name="print" size={18} color="#fff" />
              {busy || `اطبع الكل (${total} صفحة)`}
            </button>
            <button onClick={() => run('pdf')} disabled={!!busy} className="btn-glass flex min-h-12 items-center justify-center gap-2 disabled:opacity-60">
              <Icon name="download" size={18} color="#A5B4FC" /> احفظ PDF
            </button>
            <p className="text-xs leading-relaxed text-muted">ورق A4، والترقيم يمشي على كل الملف. الصفحات تنطبع مثل المعاينة بالضبط.</p>
            {confirmClear ? (
              <div className="flex gap-2">
                <button className="btn-glass flex-1 text-sm text-[#FCA5A5]" onClick={() => { void clearBasket(db); setConfirmClear(false); }}>نعم، امسح القائمة</button>
                <button className="btn-glass flex-1 text-sm" onClick={() => setConfirmClear(false)}>لا</button>
              </div>
            ) : (
              <button className="self-center text-xs text-muted underline" onClick={() => setConfirmClear(true)}>امسح القائمة</button>
            )}
          </>
        )}
      </div>
    </main>
  );
}

// ---- add / edit one part ----
export function PrintPartEditor() {
  const { key } = useParams();
  const navigate = useNavigate();
  const existing = useAsync(async () => (key ? (await loadBasket(db)).find((x) => x.key === key) ?? null : null), [key]).data;
  const [sp] = useSearchParams();
  const [subject, setSubject] = useState(subjectById(sp.get('s') ?? '') ? sp.get('s')! : SUBJECTS[0]!.id);
  const [kind, setKind] = useState<PrintKind>(KINDS.includes(sp.get('k') as PrintKind) ? (sp.get('k') as PrintKind) : 'text');
  const [density, setDensity] = useState<Density>('compact');
  const [omit, setOmit] = useState<BoxKind[]>([]);
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(1);
  const [pages, setPages] = useState<string[] | null>(null);
  const [progress, setProgress] = useState(0);
  const [range, setRange] = useState<[number, number]>([1, 1]);
  const [err, setErr] = useState('');
  const tapRef = useRef<'from' | 'to'>('from');
  const loaded = useRef(false);

  // start from the entry being edited
  useEffect(() => {
    if (existing && !loaded.current) {
      loaded.current = true;
      setSubject(existing.subject);
      setKind(existing.kind);
      setDensity(existing.density ?? 'normal');
      setOmit(existing.omit ?? []);
      setFrom(existing.from);
      setTo(existing.to);
      setRange([existing.pageFrom, existing.pageTo]);
    }
  }, [existing]);

  const { data: idx } = useAsync(() => loadIndex(subject), [subject]);
  const { data: pics } = useAsync(async () => subjectPictures(await subjectData(subject)).length, [subject]);
  const s = subjectById(subject)!;
  const babs = useMemo(() => (idx ? groupLessons(idx) : []), [idx]);
  const available: Record<PrintKind, boolean> = { text: true, summary: true, questions: s.counts.questions > 0, answers: s.counts.questions > 0, essays: s.counts.essays > 0, 'essays-answers': s.counts.essays > 0, wizari: (s.counts.wizari ?? 0) > 0, 'wizari-answers': (s.counts.wizari ?? 0) > 0, cards: s.counts.cards > 0, pictures: (pics ?? 0) > 0 };
  const units = kind === 'pictures' ? Array.from({ length: pics ?? 0 }, (_, i) => ({ n: i + 1, label: `صورة ${i + 1}` })) : (idx ?? []).map((l) => ({ n: l.n, label: `${l.num}: ${l.title}` }));

  // a new subject/kind: whole range by default (unless we are loading the edited entry)
  const first = useRef(true);
  useEffect(() => {
    if (first.current && key) {
      first.current = false;
      return;
    }
    if (!loaded.current && key) return;
    if (units.length) {
      setFrom(units[0]!.n);
      setTo(units[Math.min(units.length, kind === 'text' ? 3 : units.length) - 1]!.n);
    }
  }, [subject, kind, units.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!available[kind]) setKind('text');
  }, [subject, pics]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setPages(null), [subject, kind, from, to, density, omit.join()]);

  async function prepare() {
    setErr('');
    setProgress(0);
    try {
      const ps = await itemPages({ subject, kind, from, to, density, omit }, setProgress);
      if (!ps.length) throw new Error('ماكو محتوى من هذا النوع بهذي الدروس');
      setPages(ps);
      setRange((r) => (existing && sig(existing) === sig({ subject, kind, from, to, density, omit }) ? clampPages(r[0], r[1], ps.length) : [1, ps.length]));
      tapRef.current = 'from';
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'تعذّر تجهيز الصفحات');
    }
  }

  function tap(n: number) {
    if (tapRef.current === 'from') {
      setRange([n, n]);
      tapRef.current = 'to';
    } else {
      setRange(([a]) => (n >= a ? [a, n] : [n, a]));
      tapRef.current = 'from';
    }
  }

  async function save() {
    if (!pages) return;
    const [a, b] = clampPages(range[0], range[1], pages.length);
    await saveItem(db, { key: existing?.key ?? newKey(), subject, kind, density, ...(kind === 'text' && omit.length ? { omit } : {}), from: Math.min(from, to), to: Math.max(from, to), pageFrom: a, pageTo: b, pages: pages.length });
    navigate('/print');
  }

  const sel = (v: number, on: (n: number) => void, label: string) => (
    <select aria-label={label} value={v} onChange={(e) => on(Number(e.target.value))} className="h-12 w-full min-w-0 rounded-xl border border-white/15 bg-ink px-2 text-sm">
      {units.map((u) => <option key={u.n} value={u.n}>{u.label}</option>)}
    </select>
  );

  return (
    <main className="relative min-h-dvh">
      <div className="mx-auto flex max-w-xl flex-col gap-4 px-[18px] pt-14 pb-36">
        <div className="flex items-center gap-3">
          <Link to="/print" aria-label="رجوع" className="flex h-11 w-11 items-center justify-center rounded-[15px] border border-white/10 bg-white/5"><Icon name="back" size={20} /></Link>
          <h1 className="font-serif text-[26px] font-bold">{key ? 'تعديل الجزء' : 'أضف جزءاً للطباعة'}</h1>
        </div>

        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          المادة
          <select aria-label="المادة" value={subject} onChange={(e) => setSubject(e.target.value)} className="h-12 rounded-xl border border-white/15 bg-ink px-3 text-sm font-normal">
            {SUBJECTS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </label>

        <fieldset className="flex flex-col gap-1.5" role="radiogroup" aria-label="المحتوى">
          <legend className="mb-1.5 text-sm font-semibold">المحتوى</legend>
          <div className="grid grid-cols-2 gap-2">
            {KINDS.map((k) => (
              <button key={k} role="radio" aria-checked={kind === k} disabled={!available[k]} onClick={() => setKind(k)}
                className={`min-h-12 rounded-2xl border px-3 text-[13px] font-semibold leading-snug disabled:opacity-35 ${kind === k ? 'border-indigo bg-[rgba(99,102,241,0.18)]' : 'border-white/10 bg-white/5 text-text-2'}`}>
                {KIND_LABEL[k]}
              </button>
            ))}
          </div>
        </fieldset>

        {units.length > 0 && (
          <section className="flex flex-col gap-2" aria-label={kind === 'pictures' ? 'الصور' : 'الدروس'}>
            <span className="text-sm font-semibold">{kind === 'pictures' ? 'الصور' : 'الدروس'}</span>
            <div className="grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-2 text-sm">
              <span className="text-muted">من</span>{sel(from, setFrom, 'من')}
              <span className="text-muted">إلى</span>{sel(to, setTo, 'إلى')}
            </div>
            {kind !== 'pictures' && babs.length > 1 && (
              <div className="no-scrollbar -mx-[18px] flex gap-2 overflow-x-auto px-[18px] pt-1" aria-label="اختيار سريع">
                <button onClick={() => { setFrom(units[0]!.n); setTo(units[units.length - 1]!.n); }} className="h-9 shrink-0 rounded-full border border-white/10 bg-white/5 px-3 text-xs">المادة كاملة</button>
                {babs.map((b) => {
                  const ns = b.fasls.flatMap((f) => f.lessons.map((l) => l.n));
                  return <button key={b.bab} onClick={() => { setFrom(Math.min(...ns)); setTo(Math.max(...ns)); }} className="h-9 max-w-[220px] shrink-0 truncate rounded-full border border-white/10 bg-white/5 px-3 text-xs">{b.bab}</button>;
                })}
              </div>
            )}
          </section>
        )}

        {kind === 'text' && (
          <fieldset className="flex flex-col gap-1.5" aria-label="الصناديق">
            <legend className="mb-1.5 text-sm font-semibold">الصناديق داخل الدروس <span className="font-normal text-muted">— شيل اللي ما تحتاجه</span></legend>
            <div className="flex flex-wrap gap-2">
              {BOX_KINDS.map((k) => {
                const on = !omit.includes(k);
                return (
                  <button key={k} aria-pressed={on} onClick={() => setOmit((o) => (on ? [...o, k] : o.filter((x) => x !== k)))}
                    className={`h-10 rounded-full border px-3.5 text-[13px] ${on ? 'border-indigo bg-[rgba(99,102,241,0.18)] font-semibold' : 'border-white/10 bg-white/5 text-muted line-through'}`}>
                    {BOX_LABEL[k]}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}

        {kind !== 'pictures' && (
          <fieldset className="flex flex-col gap-1.5" role="radiogroup" aria-label="حجم الطباعة">
            <legend className="mb-1.5 text-sm font-semibold">حجم الطباعة</legend>
            <div className="grid grid-cols-3 gap-2">
              {DENSITIES.map((d) => (
                <button key={d} role="radio" aria-checked={density === d} onClick={() => setDensity(d)}
                  className={`min-h-12 rounded-2xl border px-2 text-[13px] font-semibold ${density === d ? 'border-indigo bg-[rgba(99,102,241,0.18)]' : 'border-white/10 bg-white/5 text-text-2'}`}>
                  {DENSITY_LABEL[d]}
                </button>
              ))}
            </div>
            <p className="text-xs leading-relaxed text-muted">{density === 'normal' ? 'خط كبير، وكل درس يبدأ بصفحة جديدة.' : density === 'compact' ? 'خط أصغر ومسافات أقل، والدروس ورا بعض. أقل صفحات بحوالي النص.' : 'أصغر خط مريح للقراءة وحواف ضيقة — أقل عدد صفحات.'}</p>
          </fieldset>
        )}

        {!pages && (
          <button onClick={prepare} disabled={!units.length || (progress > 0 && !err)} className="btn-primary min-h-12 disabled:opacity-60">
            {progress > 0 && !err ? `جارٍ تجهيز الصفحات… ${progress}` : 'جهّز الصفحات'}
          </button>
        )}
        {err && <p role="alert" className="text-sm text-[#FCA5A5]">{err}</p>}

        {pages && (
          <section className="flex flex-col gap-3" aria-label="الصفحات">
            <div className="glass flex flex-col gap-2.5 rounded-[20px] p-3.5">
              <p className="text-sm font-bold">{pages.length} {pages.length === 1 ? 'صفحة' : 'صفحات'} — اختر اللي تريدها</p>
              <div className="flex items-center gap-2 text-sm">
                <span className="text-muted">من صفحة</span>
                <input aria-label="من صفحة" type="number" inputMode="numeric" min={1} max={pages.length} value={range[0]} onChange={(e) => setRange(([, b]) => [Number(e.target.value), b])} onBlur={() => setRange(([a, b]) => clampPages(a, b, pages.length))} className="h-11 w-16 rounded-xl border border-white/15 bg-ink text-center" />
                <span className="text-muted">إلى</span>
                <input aria-label="إلى صفحة" type="number" inputMode="numeric" min={1} max={pages.length} value={range[1]} onChange={(e) => setRange(([a]) => [a, Number(e.target.value)])} onBlur={() => setRange(([a, b]) => clampPages(a, b, pages.length))} className="h-11 w-16 rounded-xl border border-white/15 bg-ink text-center" />
                <button className="text-xs text-indigo-soft underline" onClick={() => setRange([1, pages.length])}>الكل</button>
              </div>
              <p className="text-xs text-muted">أو اضغط على أول صفحة وبعدين على آخر صفحة.</p>
            </div>
            <div className="grid grid-cols-3 gap-2.5" role="list">
              {pages.map((p, i) => {
                const n = i + 1;
                const on = n >= Math.min(...range) && n <= Math.max(...range);
                return (
                  <button key={i} role="listitem" aria-label={`صفحة ${n}${on ? '، مختارة' : ''}`} aria-pressed={on} onClick={() => tap(n)}
                    className={`flex flex-col items-center gap-1 rounded-xl p-1 ${on ? 'bg-[rgba(99,102,241,0.25)] ring-2 ring-indigo' : 'bg-white/5'}`}>
                    <PageThumb html={p} frame={{ subject: s.name, title: itemTitle({ kind, from, to }), number: `${n}`, density }} />
                    <span className="text-xs font-bold">{n}</span>
                  </button>
                );
              })}
            </div>
            <button onClick={save} className="btn-primary sticky bottom-24 min-h-12 shadow-lg">
              {key ? 'احفظ التعديل' : 'أضف للقائمة'} ({Math.abs(range[1] - range[0]) + 1} {Math.abs(range[1] - range[0]) + 1 === 1 ? 'صفحة' : 'صفحات'})
            </button>
          </section>
        )}
      </div>
    </main>
  );
}

/** A small, exact picture of one A4 page (same CSS as the printed file), drawn in a shadow root. */
function PageThumb({ html, frame }: { html: string; frame: { subject: string; title: string; number: string; density: Density } }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    let cancelled = false;
    void (async () => {
      const [{ PAGE_CSS, pageHtml }, { printCss }] = await Promise.all([import('../../print/book'), import('../../print/printDoc')]);
      if (cancelled) return;
      const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
      const w = host.clientWidth || 100;
      const scale = w / 793.7; // 210mm at 96 dpi
      root.innerHTML = `<style>:host{display:block;overflow:hidden;border-radius:4px;background:#fff}.wrap{width:210mm;transform:scale(${scale});transform-origin:top right}${printCss({}, false)}${PAGE_CSS()}</style><div class="wrap">${pageHtml({ ...frame, credit: CREDIT, number: `صفحة ${frame.number}` }, html)}</div>`;
    })();
    return () => {
      cancelled = true;
    };
  }, [html, frame.number, frame.subject, frame.title, frame.density]);
  return <div ref={ref} aria-hidden="true" className="aspect-[210/297] w-full" />;
}
