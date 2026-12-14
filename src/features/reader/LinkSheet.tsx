import { Link } from 'react-router';
import { loadLessons, subjectById } from '../../data/content';
import { useAsync } from '../../ui/useLive';

/** Preview of a linked lesson from another subject: its opening, without leaving the current lesson. */
export function LinkSheet({ link, onClose }: { link: { id: string; title: string; why: string }; onClose: () => void }) {
  const [subject, n] = link.id.split(':') as [string, string];
  const s = subjectById(subject);
  const { data: preview, error } = useAsync(async () => {
    const l = (await loadLessons(subject)).find((x) => x.n === Number(n));
    if (!l) return '';
    const text = new DOMParser().parseFromString(l.html, 'text/html').body.textContent ?? '';
    const t = text.replace(/\s+/g, ' ').trim();
    return t.length > 420 ? `${t.slice(0, 420).replace(/\s\S*$/, '')}…` : t;
  }, [link.id]);
  return (
    <div className="fixed inset-0 z-30 flex items-end bg-[rgba(2,4,10,0.65)]" onClick={onClose}>
      <div role="dialog" aria-label="درس مرتبط" className="max-h-[80dvh] w-full overflow-y-auto rounded-t-[28px] border-t border-[rgba(129,140,248,0.35)] bg-glass px-5 pt-3 pb-10" onClick={(e) => e.stopPropagation()}>
        <span className="mx-auto mb-3 block h-1 w-10 rounded bg-white/20" />
        <span className="text-xs font-bold" style={{ color: s?.accent }}>{s?.name}</span>
        <p className="mt-1 font-serif text-xl font-bold leading-relaxed">{link.title}</p>
        <p className="mt-1 text-[13px] leading-relaxed text-text-2">سبب الربط: {link.why}</p>
        <div className="mt-3 rounded-2xl bg-white/5 p-3.5 font-serif text-[15px] leading-loose text-[#E2E8F0]">
          {error ? <span className="text-muted">تعذّر تحميل المعاينة.</span> : preview === undefined ? <span className="block h-16 animate-pulse rounded bg-white/5" /> : preview || <span className="text-muted">لا توجد معاينة.</span>}
        </div>
        <div className="mt-4 flex gap-2.5">
          <button onClick={onClose} className="btn-glass flex-1">رجوع للدرس</button>
          <Link to={`/s/${subject}/l/${n}`} className="btn-primary flex flex-1 items-center justify-center">افتح الدرس كاملاً</Link>
        </div>
      </div>
    </div>
  );
}
