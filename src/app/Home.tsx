import { Link } from 'react-router';

export function Home() {
  return (
    <main className="relative min-h-dvh overflow-hidden px-[18px] pt-14 pb-10">
      <div aria-hidden="true" className="pointer-events-none absolute -top-20 -right-16 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(99,102,241,0.35),transparent_70%)]" />
      <div className="relative mx-auto flex max-w-xl flex-col gap-4">
        <header className="flex items-center gap-3">
          <img src="./icon.svg" alt="" className="h-11 w-11 rounded-[15px]" />
          <div>
            <p className="text-xs text-muted">إعداد: محمد الزمو</p>
            <h1 className="text-xl font-bold">المكتبة القانونية</h1>
          </div>
        </header>
        <section className="glass rounded-3xl p-5">
          <p className="text-sm font-semibold text-amber-soft">قيد البناء · المرحلة M0</p>
          <p className="mt-2 font-serif text-xl leading-relaxed">12 مادة قانونية في تطبيق واحد. الشاشات تُبنى مرحلة بعد مرحلة.</p>
        </section>
        <Link to="/spike/print" className="btn-primary flex items-center justify-center">
          تجربة الطباعة
        </Link>
      </div>
    </main>
  );
}
