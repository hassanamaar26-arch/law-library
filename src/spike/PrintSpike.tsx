import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import sample from './sample-lesson.json';
import { buildPrintDocument } from '../print/printDoc';
import { isNative, printCurrentPage, printStandalone } from '../print/print';

const lesson = { id: 'ithbat:' + sample.n, num: sample.num, name: sample.name, meta: sample.meta, html: sample.html };

export function PrintSpike() {
  const [status, setStatus] = useState('');
  const doc = useMemo(() => buildPrintDocument({ subject: sample.subject, lessons: [lesson] }), []);
  const run = async (mode: 'page' | 'standalone') => {
    setStatus('جاري فتح نافذة الطباعة…');
    try {
      if (mode === 'page') await printCurrentPage(sample.name);
      else await printStandalone({ subject: sample.subject, lessons: [lesson] }, sample.name);
      setStatus('تم فتح نافذة الطباعة.');
    } catch (e) {
      setStatus('فشلت الطباعة: ' + (e instanceof Error ? e.message : String(e)));
    }
  };
  return (
    <main className="min-h-dvh pb-10">
      <div className="no-print sticky top-0 z-10 flex flex-col gap-3 border-b border-white/10 bg-ink/95 px-4 pt-12 pb-3">
        <div className="flex items-center gap-3">
          <Link to="/" aria-label="رجوع" className="btn-glass flex w-12 items-center justify-center">›</Link>
          <div>
            <p className="text-xs text-muted">تجربة الطباعة · {isNative() ? 'تطبيق أندرويد' : 'المتصفح'}</p>
            <h1 className="text-base font-bold">{sample.num}: {sample.name}</h1>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-primary px-3 text-sm" onClick={() => run('page')}>طريقة أ: اطبع الصفحة</button>
          <button className="btn-glass px-3 text-sm" onClick={() => run('standalone')}>طريقة ب: مستند مستقل</button>
        </div>
        <p role="status" className="min-h-5 text-xs text-text-2">{status}</p>
      </div>
      <style>{doc.css}</style>
      <article className="print-paper mx-auto mt-4 max-w-[794px] rounded-xl bg-white p-6 text-[#111] shadow-2xl"
        dangerouslySetInnerHTML={{ __html: doc.body }} />
    </main>
  );
}
