import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { SUBJECTS, subjectById } from '../../data/content';
import { Icon } from '../../ui/Icon';
import { engine, type Hit, type Results } from './search';

export function SearchScreen() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const only = params.get('s') ?? '';
  const [text, setText] = useState(q);
  const [res, setRes] = useState<Results | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [open, setOpen] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    input.current?.focus();
    void engine.warm();
  }, []);
  // debounce typing into the URL (so the back button keeps the query)
  useEffect(() => {
    const t = setTimeout(() => setParams((p) => { const n = new URLSearchParams(p); if (text.trim()) n.set('q', text); else n.delete('q'); return n; }, { replace: true }), 220);
    return () => clearTimeout(t);
  }, [text, setParams]);
  useEffect(() => {
    let alive = true;
    if (!q.trim()) return setRes(null);
    setState('loading');
    engine.search(q, only ? [only] : undefined).then(
      (r) => alive && (setRes(r), setState('idle')),
      () => alive && setState('error'),
    );
    return () => {
      alive = false;
    };
  }, [q, only]);

  const setOnly = (s: string) => setParams((p) => { const n = new URLSearchParams(p); if (s) n.set('s', s); else n.delete('s'); return n; }, { replace: true });
  const total = res ? res.lessons.length + res.questions.length + res.cards.length : 0;

  const Meta = ({ h }: { h: Hit }) => {
    const s = subjectById(h.subject)!;
    return <span className="text-xs font-semibold" style={{ color: s.accent }}>{s.short}{h.lesson ? ` · الدرس ${h.lesson}` : ''}</span>;
  };

  return (
    <main className="relative min-h-dvh">
      <div className="sticky top-0 z-10 border-b border-white/10 bg-ink/95 px-[18px] pt-[max(48px,env(safe-area-inset-top))] pb-3 backdrop-blur">
        <div className="mx-auto flex max-w-2xl flex-col gap-3">
          <div className="flex items-center gap-2">
            <Link to="/" aria-label="رجوع" className="flex h-[52px] w-11 shrink-0 items-center justify-center rounded-[16px] border border-white/10 bg-white/5"><Icon name="back" size={20} /></Link>
            <label className="flex h-[52px] min-w-0 flex-1 items-center gap-2.5 rounded-[18px] border border-[rgba(129,140,248,0.4)] bg-white/5 px-4">
              <Icon name="search" size={18} color="#A5B4FC" />
              <input ref={input} value={text} onChange={(e) => setText(e.target.value)} type="search" enterKeyHint="search" aria-label="بحث"
                placeholder="كلمة، مادة قانونية، مصطلح…" className="min-w-0 flex-1 bg-transparent text-[15px] text-text outline-none placeholder:text-[#8A94A8]" />
            </label>
          </div>
          <div className="no-scrollbar -mx-[18px] flex gap-2 overflow-x-auto px-[18px]">
            <button onClick={() => setOnly('')} className={`h-9 shrink-0 rounded-xl border px-3 text-[13px] font-semibold ${!only ? 'border-indigo bg-indigo' : 'border-white/10 bg-white/5 text-text-2'}`}>كل المواد</button>
            {SUBJECTS.map((s) => (
              <button key={s.id} onClick={() => setOnly(s.id)} className={`h-9 shrink-0 rounded-xl border px-3 text-[13px] font-semibold ${only === s.id ? 'border-indigo bg-indigo' : 'border-white/10 bg-white/5 text-text-2'}`}>{s.short}</button>
            ))}
          </div>
        </div>
      </div>

      <div className="mx-auto flex max-w-2xl flex-col gap-3 px-[18px] pt-4 pb-32">
        {state === 'error' && <p role="alert" className="glass rounded-2xl p-4 text-sm text-text-2">تعذّر تحميل فهرس البحث. تأكد من الاتصال (أول بحث يحتاج إنترنت) وأعد المحاولة.</p>}
        {!q.trim() && <p className="py-8 text-center text-sm leading-relaxed text-muted">ابحث بكل الدروس والأسئلة والبطاقات بالمواد الـ12.<br />الهمزات والتاء المربوطة والتشكيل ما تأثر على النتيجة.</p>}
        {q.trim() && state === 'loading' && !res && <p className="py-8 text-center text-sm text-muted">جارٍ البحث…</p>}
        {res?.missing && <p role="status" className="rounded-xl bg-[rgba(245,158,11,0.12)] px-3 py-2 text-xs text-amber-soft">ما تحمّل البحث في: {res.missing.map((m) => subjectById(m)?.short ?? m).join('، ')}. افتح البحث مرة وأنت متصل بالإنترنت، أو نزّل المادة من صفحتها.</p>}
        {res && q.trim() && total === 0 && state !== 'loading' && <p className="py-8 text-center text-sm text-muted">ماكو نتائج لـ«{q}». جرّب كلمة أقصر أو مرادفاً.</p>}
        {res && res.lessons.length > 0 && (
          <section aria-label="الدروس" className="flex flex-col gap-2">
            <h2 className="text-sm font-bold text-text-2">الدروس ({res.lessons.length})</h2>
            {res.lessons.map((h) => (
              <Link key={`${h.ref}|${h.sec}|${h.title}`} to={`/s/${h.subject}/l/${h.lesson}${h.sec >= 0 ? `?sec=${h.sec}` : ''}`} className="glass flex flex-col gap-1 rounded-[18px] p-3.5">
                <Meta h={h} />
                <span className="font-serif text-[17px] font-bold leading-relaxed">{h.title}</span>
                <span className="line-clamp-2 text-[13px] leading-relaxed text-muted">{h.pre}</span>
              </Link>
            ))}
          </section>
        )}
        {res && res.questions.length > 0 && (
          <section aria-label="الأسئلة" className="flex flex-col gap-2">
            <h2 className="mt-2 text-sm font-bold text-text-2">الأسئلة ({res.questions.length})</h2>
            {res.questions.map((h) => (
              <button key={h.ref} onClick={() => setOpen(open === h.ref ? null : h.ref)} aria-expanded={open === h.ref} className="glass flex flex-col gap-1 rounded-[18px] p-3.5 text-start">
                <Meta h={h} />
                <span className="text-[15px] font-semibold leading-relaxed">{h.title}</span>
                {open === h.ref ? <span className="text-sm text-[#6EE7B7]">{h.pre}</span> : <span className="text-xs text-indigo-soft">اضغط لإظهار الجواب</span>}
              </button>
            ))}
          </section>
        )}
        {res && res.cards.length > 0 && (
          <section aria-label="البطاقات" className="flex flex-col gap-2">
            <h2 className="mt-2 text-sm font-bold text-text-2">البطاقات ({res.cards.length})</h2>
            {res.cards.map((h) => (
              <button key={h.ref} onClick={() => setOpen(open === h.ref ? null : h.ref)} aria-expanded={open === h.ref} className="glass flex flex-col gap-1 rounded-[18px] p-3.5 text-start">
                <Meta h={h} />
                <span className="text-[15px] font-semibold leading-relaxed">{h.title}</span>
                {open === h.ref && <span className="text-sm leading-relaxed whitespace-pre-line text-text-2">{h.pre}</span>}
              </button>
            ))}
          </section>
        )}
      </div>
    </main>
  );
}
