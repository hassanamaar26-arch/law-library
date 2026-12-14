import { useEffect, useState } from 'react';
import { Icon } from '../../ui/Icon';
import { downloadSubject, offlineNeeded, offlineStatus } from './offline';

/** «نزّل المادة للعمل بلا إنترنت» — hidden in the APK, where everything is already inside the app. */
export function OfflineButton({ subject }: { subject: string }) {
  const [state, setState] = useState<'checking' | 'missing' | 'ready' | 'busy' | 'error'>('checking');
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const show = offlineNeeded();
  useEffect(() => {
    if (!show) return;
    let alive = true;
    setState('checking');
    offlineStatus(subject).then((s) => alive && setState(s.missing ? 'missing' : 'ready'), () => alive && setState('missing'));
    return () => {
      alive = false;
    };
  }, [subject, show]);
  if (!show) return null;

  async function go() {
    setState('busy');
    const { failed } = await downloadSubject(subject, (done, total) => setProgress({ done, total }));
    setState(failed ? 'error' : 'ready');
  }
  const label = {
    checking: 'نزّل المادة للعمل بلا إنترنت',
    missing: 'نزّل المادة للعمل بلا إنترنت',
    busy: `جارٍ التنزيل… ${progress.done}/${progress.total}`,
    ready: 'المادة جاهزة بلا إنترنت',
    error: 'ما اكتمل التنزيل — اضغط للإكمال',
  }[state];
  return (
    <button onClick={go} disabled={state === 'busy' || state === 'ready' || state === 'checking'} aria-live="polite"
      className={`flex min-h-12 items-center gap-3 rounded-[18px] border px-3.5 py-2.5 text-start text-sm font-semibold ${state === 'ready' ? 'border-[rgba(110,231,183,0.35)] bg-[rgba(16,185,129,0.10)] text-[#A7F3D0]' : state === 'error' ? 'border-[rgba(248,113,113,0.4)] bg-[rgba(239,68,68,0.1)]' : 'glass'}`}>
      <Icon name={state === 'ready' ? 'check' : 'download'} size={18} color={state === 'ready' ? '#6EE7B7' : '#A5B4FC'} />
      <span className="flex-1">{label}</span>
      {state === 'busy' && progress.total > 0 && <span className="h-1.5 w-16 overflow-hidden rounded bg-white/10"><span className="block h-full bg-indigo" style={{ width: `${(100 * progress.done) / progress.total}%` }} /></span>}
    </button>
  );
}
