import { Component, type ReactNode } from 'react';
import { Link } from 'react-router';

/** Shows a way out instead of a white screen if a screen crashes. Resets when the route changes. */
export class ErrorBoundary extends Component<{ children: ReactNode; resetKey: string }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidUpdate(prev: { resetKey: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }
  componentDidCatch(error: Error) {
    console.error('[law-library] screen crashed:', error);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return <Problem title="صار خطأ بهذه الشاشة" text="بياناتك سالمة. ارجع للرئيسية أو أعد تحميل التطبيق." reload />;
  }
}

export function Problem({ title, text, reload }: { title: string; text: string; reload?: boolean }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="font-serif text-2xl font-bold">{title}</h1>
      <p className="text-text-2">{text}</p>
      <div className="flex gap-2">
        <Link to="/" className="btn-primary px-6">الرئيسية</Link>
        {reload && <button className="btn-glass px-6" onClick={() => location.reload()}>أعد التحميل</button>}
      </div>
    </main>
  );
}

export const NotFound = () => <Problem title="الصفحة غير موجودة" text="الرابط غير صحيح أو قديم." />;
