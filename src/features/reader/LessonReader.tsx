import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { loadIndex, loadLessons, subjectById } from '../../data/content';
import { db, recordReading } from '../../data/db';
import { Icon } from '../../ui/Icon';
import { useAsync, useLive } from '../../ui/useLive';
import { bump } from '../progress/progress';
import { Masala } from './Masala';
import { PrintSheet } from '../print/PrintSheet';
import { readPercent, resumeTarget, splitLessonHtml, COMPLETE_AT } from './reader';
import { useGuided } from '../quiz/useGuided';
import { LinkSheet } from './LinkSheet';
import '../../styles/lesson.css';
import linksJson from '../../../content/links.json';

interface LawLink { from: string; to: string; why: string; fromTitle: string; toTitle: string }
const LINKS = linksJson as LawLink[];

const FONT_SIZES = 4; // fs-0 … fs-3, default 1

export function LessonReader() {
  const { id = '', n: nStr = '' } = useParams();
  const n = Number(nStr);
  const lessonId = `${id}:${n}`;
  const [params] = useSearchParams();
  const sec = params.get('sec');
  const s = subjectById(id);
  const { data: lessons, error } = useAsync(() => loadLessons(id), [id]);
  const { data: index } = useAsync(() => loadIndex(id), [id]);
  const lesson = lessons?.find((l) => l.n === n);
  const pos = index ? index.findIndex((l) => l.n === n) : -1;
  const prev = pos > 0 ? index![pos - 1] : undefined;
  const next = index && pos >= 0 ? index[pos + 1] : undefined;
  const segments = useMemo(() => (lesson ? splitLessonHtml(lesson.html) : []), [lesson]);
  const fs = (useLive(() => db.settings.get('fontSize'), [])?.value as number | undefined) ?? 1;

  const [pct, setPct] = useState(0);
  const [focus, setFocus] = useState(false);
  const [outline, setOutline] = useState(false);
  const [resumed, setResumed] = useState<number | null>(null);
  const [zoom, setZoom] = useState<{ src: string; alt: string; big: boolean } | null>(null);
  const [link, setLink] = useState<{ id: string; title: string; why: string } | null>(null);
  const [printing, setPrinting] = useState(false);
  const related = useMemo(
    () => [
      ...LINKS.filter((l) => l.from === lessonId).map((l) => ({ id: l.to, title: l.toTitle, why: l.why })),
      ...LINKS.filter((l) => l.to === lessonId).map((l) => ({ id: l.from, title: l.fromTitle, why: l.why })),
    ],
    [lessonId],
  );
  const pctRef = useRef(0); // furthest point this visit
  const posRef = useRef(0); // where the student is now
  const savedRef = useRef('');
  const articleRef = useRef<HTMLElement>(null);
  const guided = useGuided(id);

  // a new lesson starts with no overlays open
  useEffect(() => {
    setZoom(null);
    setOutline(false);
    setFocus(false);
    setResumed(null);
    setLink(null);
    setPrinting(false);
  }, [lessonId]);

  // Escape closes whatever overlay is open
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setZoom(null);
      setOutline(false);
      setFocus(false);
      setLink(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const save = useCallback(() => {
    const key = `${pctRef.current}/${posRef.current}`;
    if (key !== savedRef.current) {
      savedRef.current = key;
      void recordReading(db, lessonId, pctRef.current, posRef.current);
    }
  }, [lessonId]);

  // open: remember it, and bring the reader back to where they stopped
  useEffect(() => {
    if (!lesson) return;
    let cancelled = false;
    savedRef.current = '';
    void (async () => {
      const old = await db.progress.get(lessonId);
      await recordReading(db, lessonId, 0);
      if (cancelled) return;
      if (sec !== null) {
        // opened from search or a link: go straight to that section
        requestAnimationFrame(() => document.getElementById(`s${sec}`)?.scrollIntoView({ block: 'start' }));
        return;
      }
      const target = resumeTarget(old?.pos ?? old?.readPct ?? 0);
      if (target === null) return;
      requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo({ top: (max * target) / 100 });
        setResumed(target);
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [lesson, lessonId, sec]);

  // track reading position; save every 2 s and when leaving
  useEffect(() => {
    if (!lesson) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        let p = readPercent(window.scrollY, document.documentElement.scrollHeight, window.innerHeight);
        // until every picture has loaded the page is shorter than the lesson: it cannot count as read yet
        const imgs = articleRef.current?.querySelectorAll('img') ?? [];
        if ([...imgs].some((im) => !im.complete)) p = Math.min(p, COMPLETE_AT - 1);
        posRef.current = p;
        pctRef.current = Math.max(pctRef.current, p);
        setPct(p);
      });
    };
    pctRef.current = 0;
    posRef.current = 0;
    onScroll();
    // reading time: count visible seconds, write every 10 s
    let unsaved = 0;
    const flushTime = () => {
      if (unsaved > 0) void bump(db, { readSec: unsaved });
      unsaved = 0;
    };
    const timer = setInterval(() => {
      save();
      if (document.visibilityState === 'visible') unsaved += 2;
      if (unsaved >= 10) flushTime();
    }, 2000);
    const onHide = () => document.visibilityState === 'hidden' && save();
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onHide);
    return () => {
      save();
      flushTime();
      clearInterval(timer);
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [lesson, save]);

  useEffect(() => {
    if (resumed === null) return;
    const t = setTimeout(() => setResumed(null), 5000);
    return () => clearTimeout(t);
  }, [resumed]);

  const setFont = (v: number) => db.settings.put({ key: 'fontSize', value: v });
  const jump = (i: number) => {
    setOutline(false);
    document.getElementById(`s${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (!s) return <main className="p-10 text-center">المادة غير موجودة.</main>;
  if (error) return <main className="p-10 text-center text-text-2">تعذّر تحميل الدرس. تأكد من الاتصال وأعد المحاولة.</main>;
  if (lessons && !lesson) return <main className="p-10 text-center">الدرس غير موجود. <Link className="text-indigo-soft underline" to={`/s/${id}`}>رجوع للمادة</Link></main>;
  if (guided.ready && guided.locked.has(lessonId)) return <LockedLesson subject={id} before={guided.before(lessonId)} />;

  return (
    <main className={`relative min-h-dvh ${focus ? 'reader-focus' : ''}`}>
      <header className="reader-chrome sticky top-0 z-10 border-b border-white/10 bg-ink/95 px-4 pt-[max(48px,env(safe-area-inset-top))] pb-3 backdrop-blur transition-opacity">
        <div className="mx-auto flex max-w-2xl flex-col gap-3">
          <div className="flex items-center gap-2">
            <Link to={`/s/${id}`} aria-label="رجوع للمادة" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[15px] border border-white/10 bg-white/5">
              <Icon name="back" size={20} color="#E2E8F0" width={2} />
            </Link>
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-xs font-semibold" style={{ color: s.accent }}>{s.short} · {lesson?.num ?? `الدرس ${n}`} من {s.counts.lessons}</span>
              <span className="truncate text-xs text-muted">{lesson?.meta}</span>
            </div>
            <button onClick={() => setOutline(true)} aria-label="فهرس الدرس" className="flex h-11 w-11 items-center justify-center rounded-[15px] border border-white/10 bg-white/5">
              <Icon name="doc" size={19} color="#E2E8F0" />
            </button>
            <button onClick={() => setPrinting(true)} aria-label="طباعة" className="flex h-11 w-11 items-center justify-center rounded-[15px] border border-white/10 bg-white/5">
              <Icon name="print" size={19} color="#E2E8F0" />
            </button>
            <button onClick={() => setFont((fs + 1) % FONT_SIZES)} aria-label="تغيير حجم الخط" className="flex h-11 w-11 items-center justify-center rounded-[15px] border border-white/10 bg-white/5 font-serif text-lg font-bold">
              أ<span className="text-[10px] text-muted">{fs + 1}</span>
            </button>
            <button onClick={() => setFocus(true)} className="h-11 rounded-[15px] border border-[rgba(129,140,248,0.4)] bg-[rgba(99,102,241,0.18)] px-3 text-[13px] font-semibold text-[#C7D2FE]">تركيز</button>
          </div>
          <div className="h-1 overflow-hidden rounded bg-white/10" role="progressbar" aria-label="تقدّم القراءة" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded" style={{ width: `${pct}%`, background: `linear-gradient(90deg, #6366F1, ${s.accent})` }} />
          </div>
        </div>
      </header>

      {focus && (
        <button onClick={() => setFocus(false)} className="fixed top-[max(16px,env(safe-area-inset-top))] left-4 z-20 h-11 rounded-full border border-white/15 bg-[rgba(22,31,51,0.94)] px-4 text-[13px] font-semibold">
          إنهاء التركيز
        </button>
      )}

      <article ref={articleRef} className="mx-auto max-w-2xl px-5 pt-6 pb-40">
        {!lesson ? (
          <div className="flex flex-col gap-3">{Array.from({ length: 8 }, (_, i) => <div key={i} className="h-5 animate-pulse rounded bg-white/5" style={{ width: `${90 - (i % 3) * 15}%` }} />)}</div>
        ) : (
          <>
            <h1 className="mb-1 font-serif text-[28px] font-bold leading-normal">{lesson.title}</h1>
            <p className="mb-5 text-sm text-muted">{lesson.num} · {lesson.minutes} دقائق قراءة · {s.credit}</p>
            {related.length > 0 && (
              <div className="no-scrollbar -mx-5 mb-5 flex gap-2 overflow-x-auto px-5" aria-label="مرتبط بمواد أخرى">
                {related.map((r) => {
                  const rs = subjectById(r.id.split(':')[0]!)!;
                  return (
                    <button key={r.id} onClick={() => setLink(r)} className="flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-dashed border-[rgba(165,180,252,0.5)] bg-[rgba(99,102,241,0.10)] px-3 text-xs font-semibold">
                      <Icon name="link" size={14} color="#C7D2FE" />
                      <span style={{ color: rs.accent }}>{rs.short}</span>
                      <span className="max-w-[160px] truncate text-[#E2E8F0]">{r.title}</span>
                    </button>
                  );
                })}
              </div>
            )}
            <div className={`lesson fs-${fs}`} onClick={(e) => {
              const t = e.target as HTMLElement;
              if (t instanceof HTMLImageElement) setZoom({ src: t.currentSrc || t.src, alt: t.alt, big: false });
            }}>
              {segments.map((seg, i) =>
                seg.kind === 'html' ? <div key={i} dangerouslySetInnerHTML={{ __html: seg.html }} /> : <Masala key={i} title={seg.title} data={seg.data} />,
              )}
            </div>
            {(index?.find((l) => l.n === n)?.wizari ?? 0) > 0 && (
              <Link to={`/s/${id}/l/${n}/wizari`} className="mt-8 flex min-h-14 items-center gap-3 rounded-[20px] border border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.10)] px-4 py-3">
                <Icon name="check" size={20} color="#7DD3FC" />
                <span className="flex flex-1 flex-col">
                  <span className="text-sm font-bold">الأسئلة الوزارية لهذا الدرس</span>
                  <span className="text-xs text-text-2">{index!.find((l) => l.n === n)!.wizari} أسئلة اختيار بنمط الامتحان الوزاري</span>
                </span>
                <Icon name="next" size={18} color="#7DD3FC" />
              </Link>
            )}
            {(index?.find((l) => l.n === n)?.essays ?? 0) > 0 && (
              <Link to={`/s/${id}/l/${n}/essays`} className="mt-8 flex min-h-14 items-center gap-3 rounded-[20px] border border-[rgba(245,158,11,0.4)] bg-[rgba(245,158,11,0.10)] px-4 py-3">
                <Icon name="pen" size={20} color="#FCD34D" />
                <span className="flex flex-1 flex-col">
                  <span className="text-sm font-bold">الأسئلة المقالية لهذا الدرس</span>
                  <span className="text-xs text-text-2">{index!.find((l) => l.n === n)!.essays} أسئلة: تعاريف، تعدادات، توضيح، فراغات</span>
                </span>
                <Icon name="next" size={18} color="#FCD34D" />
              </Link>
            )}
            {related.length > 0 && (
              <section aria-label="روابط بمواد أخرى" className="mt-8 flex flex-col gap-2 border-t border-white/10 pt-5">
                <h2 className="text-sm font-bold text-text-2">مرتبط بدروس من مواد أخرى</h2>
                {related.map((r) => {
                  const rs = subjectById(r.id.split(':')[0]!)!;
                  return (
                    <button key={r.id} onClick={() => setLink(r)} className="flex min-h-12 items-center gap-2.5 rounded-2xl border border-dashed border-[rgba(165,180,252,0.5)] bg-[rgba(99,102,241,0.10)] px-3.5 py-2.5 text-start">
                      <Icon name="link" size={16} color="#C7D2FE" />
                      <span className="flex flex-1 flex-col">
                        <span className="text-xs font-semibold" style={{ color: rs.accent }}>{rs.short} · {r.why}</span>
                        <span className="text-sm font-semibold leading-relaxed text-[#E2E8F0]">{r.title}</span>
                      </span>
                    </button>
                  );
                })}
              </section>
            )}
          </>
        )}
      </article>

      {resumed !== null && (
        <div role="status" className="fixed inset-x-4 bottom-28 z-20 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-white/15 bg-[rgba(22,31,51,0.97)] px-4 py-3 text-sm shadow-xl">
          <span className="flex-1">رجعناك لآخر مكان وصلته ({resumed}٪)</span>
          <button className="font-semibold text-indigo-soft" onClick={() => { window.scrollTo({ top: 0 }); setResumed(null); }}>من البداية</button>
        </div>
      )}

      <nav aria-label="التنقل بين الدروس" className="reader-chrome fixed inset-x-0 bottom-0 z-10 px-4 pb-[max(20px,env(safe-area-inset-bottom))] transition-opacity">
        <div className="mx-auto flex max-w-2xl gap-2.5">
          {prev ? (
            <Link to={`/s/${id}/l/${prev.n}`} aria-label={`الدرس السابق: ${prev.title}`} className="flex h-14 w-14 items-center justify-center rounded-[18px] border border-white/15 bg-[rgba(22,31,51,0.95)]">
              <Icon name="back" size={20} color="#E2E8F0" width={2} />
            </Link>
          ) : <span className="w-14" />}
          <Link to={`/s/${id}/l/${n}/quiz`} className="btn-primary flex h-14 flex-1 items-center justify-center rounded-[18px] text-[15px] shadow-[0_14px_30px_rgba(99,102,241,0.4)]">
            اختبر نفسك بهذا الدرس
          </Link>
          {next ? (
            <Link to={`/s/${id}/l/${next.n}`} aria-label={`الدرس التالي: ${next.title}`} className="flex h-14 w-14 items-center justify-center rounded-[18px] border border-white/15 bg-[rgba(22,31,51,0.95)]">
              <Icon name="next" size={20} color="#E2E8F0" width={2} />
            </Link>
          ) : <span className="w-14" />}
        </div>
      </nav>

      {zoom && (
        <div role="dialog" aria-label={zoom.alt || 'صورة'} className="fixed inset-0 z-40 flex flex-col bg-black/95">
          <div className="flex items-center gap-2 px-4 pt-[max(16px,env(safe-area-inset-top))] pb-2">
            <span className="flex-1 truncate text-sm text-text-2">{zoom.alt}</span>
            <button onClick={() => setZoom({ ...zoom, big: !zoom.big })} className="h-11 rounded-[14px] border border-white/15 px-3 text-sm">{zoom.big ? 'تصغير' : 'تكبير'}</button>
            <button onClick={() => setZoom(null)} className="h-11 rounded-[14px] bg-white/10 px-4 text-sm font-semibold">إغلاق</button>
          </div>
          <div className="flex-1 overflow-auto" style={{ touchAction: 'pan-x pan-y pinch-zoom' }}>
            <img src={zoom.src} alt={zoom.alt} style={{ width: zoom.big ? '220%' : '100%', maxWidth: 'none' }} className="bg-white" />
          </div>
        </div>
      )}

      {printing && <PrintSheet subject={id} lessonN={n} onClose={() => setPrinting(false)} />}

      {link && <LinkSheet link={link} onClose={() => setLink(null)} />}

      {outline && lesson && (
        <div className="fixed inset-0 z-30 flex items-end bg-[rgba(2,4,10,0.65)]" onClick={() => setOutline(false)}>
          <div role="dialog" aria-label="فهرس الدرس" className="max-h-[75dvh] w-full overflow-y-auto rounded-t-[28px] border-t border-[rgba(129,140,248,0.35)] bg-glass px-5 pt-3 pb-10" onClick={(e) => e.stopPropagation()}>
            <span className="mx-auto mb-3 block h-1 w-10 rounded bg-white/20" />
            <h2 className="mb-2 text-base font-bold">فهرس الدرس</h2>
            {lesson.sections.length === 0 && <p className="text-sm text-muted">هذا الدرس بدون عناوين فرعية.</p>}
            {lesson.sections.map((t, i) => (
              <button key={i} onClick={() => jump(i)} className="flex min-h-12 w-full items-center gap-3 border-b border-white/5 text-start text-sm">
                <span className="w-6 text-muted">{i + 1}</span>
                <span className="flex-1 leading-relaxed">{t}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}

export function LockedLesson({ subject, before }: { subject: string; before?: { n: number; title: string; questions: number } }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-4 px-6 text-center">
      <Icon name="lock" size={36} color="#8A93A1" />
      <h1 className="font-serif text-2xl font-bold">هذا الدرس مقفول بالمسار الموجّه</h1>
      <p className="text-text-2">{before ? (before.questions ? `يُفتح بعد ما تنجح باختبار «${before.title}» بـ80٪.` : `يُفتح بعد ما تقرأ «${before.title}» للنهاية.`) : 'أكمل الدرس السابق أولاً.'}</p>
      <div className="flex flex-wrap justify-center gap-2">
        {before && <Link to={before.questions ? `/s/${subject}/l/${before.n}/quiz` : `/s/${subject}/l/${before.n}`} className="btn-primary px-6">{before.questions ? 'اختبار الدرس السابق' : 'الدرس السابق'}</Link>}
        <Link to={`/s/${subject}`} className="btn-glass px-6">صفحة المادة</Link>
      </div>
      <p className="text-xs text-muted">تكدر تطفي المسار الموجّه من صفحة المادة.</p>
    </main>
  );
}
