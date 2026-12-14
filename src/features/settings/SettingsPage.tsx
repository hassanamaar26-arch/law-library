import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { SUBJECTS } from '../../data/content';
import { db } from '../../data/db';
import { Icon } from '../../ui/Icon';
import { useLive } from '../../ui/useLive';
import { backupSummary, exportBackup, importBackup, parseBackup, type Backup } from './backup';
import { privacyLink } from './PrivacyPage';

const SIZES = ['صغير', 'متوسط', 'كبير', 'كبير جداً'];

export function SettingsPage() {
  const fs = (useLive(() => db.settings.get('fontSize'), [])?.value as number | undefined) ?? 1;
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState('');
  const [pending, setPending] = useState<{ name: string; b: Backup } | null>(null);
  const [undo, setUndo] = useState<Backup | null>(null);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const native = Capacitor.isNativePlatform();
  useEffect(() => {
    void navigator.storage?.persisted?.().then(setPersisted);
  }, []);

  async function doExport() {
    const data = JSON.stringify(await exportBackup(db));
    const name = `law-library-backup-${new Date().toISOString().slice(0, 10)}.json`;
    try {
      if (native) {
        // APK: write the file, then let the student send it anywhere (Telegram, Drive, …)
        const { uri } = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache, encoding: Encoding.UTF8 });
        await Share.share({ title: 'نسخة احتياطية — المكتبة القانونية', files: [uri] });
        setMsg({ ok: true, text: `تم تجهيز الملف ${name}` });
        return;
      }
      const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      setMsg({ ok: true, text: `تم حفظ الملف ${name}` });
    } catch (e) {
      // closing the share sheet is not an error
      if (!/cancel/i.test(String(e))) setMsg({ ok: false, text: 'تعذّر حفظ النسخة الاحتياطية.' });
    }
  }
  /** Step 1: read and check the file; nothing changes yet. */
  async function pickFile(f: File) {
    setMsg(null);
    try {
      setPending({ name: f.name, b: parseBackup(JSON.parse(await f.text()), db.verno) });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof SyntaxError ? 'الملف تالف أو ليس JSON.' : e instanceof Error ? e.message : String(e) });
    }
  }
  /** Step 2 (after confirm): keep the current data in memory for «تراجع», then replace. */
  async function confirmRestore() {
    if (!pending || busy) return;
    setBusy(true);
    try {
      const before = await exportBackup(db);
      const r = await importBackup(db, pending.b);
      setUndo(before);
      setPending(null);
      setMsg({ ok: true, text: `تم الاسترجاع (${r.rows} سجلاً).` });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(false);
    }
  }
  async function undoRestore() {
    if (!undo || busy) return;
    setBusy(true);
    try {
      await importBackup(db, undo);
      setUndo(null);
      setMsg({ ok: true, text: 'رجعت بياناتك مثل ما چانت قبل الاسترجاع.' });
    } finally {
      setBusy(false);
    }
  }
  async function reset() {
    await db.transaction('rw', db.tables, async () => Promise.all(db.tables.map((t) => t.clear())));
    setConfirmReset('');
    setMsg({ ok: true, text: 'تم حذف كل بياناتك من هذا الجهاز.' });
  }

  return (
    <main className="relative min-h-dvh">
      <div className="mx-auto flex max-w-xl flex-col gap-4 px-[18px] pt-14 pb-32">
        <div className="flex items-center gap-3">
          <Link to="/" aria-label="رجوع" className="flex h-11 w-11 items-center justify-center rounded-[15px] border border-white/10 bg-white/5"><Icon name="back" size={20} /></Link>
          <h1 className="font-serif text-[30px] font-bold">الإعدادات</h1>
        </div>
        {msg && <p role="status" className={`rounded-2xl border p-3.5 text-sm ${msg.ok ? 'border-[rgba(110,231,183,0.4)] bg-[rgba(16,185,129,0.12)]' : 'border-[rgba(248,113,113,0.4)] bg-[rgba(239,68,68,0.12)]'}`}>{msg.text}</p>}

        <section className="glass flex flex-col gap-3 rounded-[22px] p-4" aria-label="حجم خط الدروس">
          <h2 className="text-sm font-bold">حجم خط الدروس</h2>
          <div className="grid grid-cols-4 gap-2">
            {SIZES.map((l, k) => <button key={k} aria-pressed={fs === k} onClick={() => db.settings.put({ key: 'fontSize', value: k })} className={`h-11 rounded-xl border text-[13px] font-semibold ${fs === k ? 'border-indigo bg-indigo' : 'border-white/10 bg-white/5 text-text-2'}`}>{l}</button>)}
          </div>
          <p className={`lesson fs-${fs} rounded-xl bg-white/5 px-3 py-2 font-serif`} style={{ fontSize: [17, 19, 21.5, 24][fs] }}>الحق بلا دليل كالعدم.</p>
        </section>

        <section className="glass flex flex-col gap-3 rounded-[22px] p-4" aria-label="النسخة الاحتياطية">
          <h2 className="text-sm font-bold">النسخة الاحتياطية</h2>
          <p className="text-[13px] leading-relaxed text-text-2">تقدّمك محفوظ على هذا الجهاز فقط. احفظ نسخة قبل ما تبدّل الموبايل أو تمسح بيانات المتصفح، وارجعها بالجهاز الجديد.</p>
          <button className="btn-primary" onClick={doExport}>احفظ نسخة احتياطية</button>
          <button className="btn-glass" onClick={() => file.current?.click()}>استرجع من ملف</button>
          <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void pickFile(f); e.target.value = ''; }} />
          {pending && <RestoreConfirm p={pending} busy={busy} onSaveFirst={doExport} onConfirm={confirmRestore} onCancel={() => setPending(null)} />}
          {undo && !pending && <button className="btn-glass" disabled={busy} onClick={undoRestore}>تراجع عن الاسترجاع</button>}
          {persisted === false && <p className="text-xs text-muted">ملاحظة: المتصفح ممكن يمسح البيانات إذا امتلأت الذاكرة. ثبّت الموقع كتطبيق حتى يحفظها بثبات.</p>}
        </section>

        <section className="glass flex flex-col gap-3 rounded-[22px] p-4" aria-label="حذف البيانات">
          <h2 className="text-sm font-bold">حذف كل بياناتي</h2>
          <p className="text-[13px] leading-relaxed text-text-2">يمسح التقدّم والاختبارات وبنك الأخطاء والمراجعة من هذا الجهاز. اكتب «احذف» للتأكيد.</p>
          <div className="flex gap-2">
            <input aria-label="اكتب احذف للتأكيد" value={confirmReset} onChange={(e) => setConfirmReset(e.target.value)} className="h-12 min-w-0 flex-1 rounded-xl border border-white/15 bg-white/5 px-3 outline-none" />
            <button disabled={confirmReset.trim() !== 'احذف'} onClick={reset} className="h-12 rounded-xl bg-[#DC2626] px-4 text-sm font-bold disabled:bg-white/10 disabled:text-muted">احذف</button>
          </div>
        </section>

        <section className="glass flex flex-col gap-1.5 rounded-[22px] p-4 text-[13px] leading-relaxed text-text-2" aria-label="عن التطبيق">
          <h2 className="mb-1 text-sm font-bold text-text">عن التطبيق</h2>
          <p>المكتبة القانونية — 12 مادة: {SUBJECTS.map((s) => s.short).join('، ')}.</p>
          <p>إعداد: محمد الزمو</p>
          {privacyLink}
          <p className="text-xs text-muted">الإصدار {__APP_VERSION__}</p>
        </section>
      </div>
    </main>
  );
}

function RestoreConfirm({ p, busy, onSaveFirst, onConfirm, onCancel }: { p: { name: string; b: Backup }; busy: boolean; onSaveFirst: () => void; onConfirm: () => void; onCancel: () => void }) {
  const n = backupSummary(p.b);
  const read = (p.b.tables.progress ?? []).filter((r) => (r as { completedAt?: number }).completedAt !== undefined).length;
  const date = p.b.exportedAt ? new Date(p.b.exportedAt).toLocaleDateString('ar-IQ-u-nu-latn', { year: 'numeric', month: 'long', day: 'numeric' }) : 'غير معروف';
  return (
    <div role="alertdialog" aria-label="تأكيد الاسترجاع" className="flex flex-col gap-2.5 rounded-2xl border border-[rgba(245,158,11,0.45)] bg-[rgba(245,158,11,0.1)] p-3.5 text-[13px] leading-relaxed">
      <p className="font-bold">هذا الملف راح يحلّ محل كل بياناتك الحالية</p>
      <p className="text-text-2">تاريخ النسخة: {date} · دروس مقروءة: {read} · إجابات: {n.attempts ?? 0} · بطاقات: {n.fsrs ?? 0} · أخطاء: {n.mistakes ?? 0}</p>
      <button className="btn-glass" onClick={onSaveFirst}>احفظ نسختي الحالية أولاً</button>
      <div className="flex gap-2">
        <button className="btn-primary flex-1" disabled={busy} onClick={onConfirm}>استبدل بياناتي</button>
        <button className="btn-glass flex-1" disabled={busy} onClick={onCancel}>إلغاء</button>
      </div>
    </div>
  );
}
