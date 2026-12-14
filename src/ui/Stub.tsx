import { Link } from 'react-router';
import { Icon } from './Icon';

/** A screen that arrives in a later milestone. */
export function Stub({ title, milestone, back = '/' }: { title: string; milestone: string; back?: string }) {
  return (
    <main className="min-h-dvh px-[18px] pt-14 pb-28">
      <div className="mx-auto flex max-w-xl flex-col gap-4">
        <Link to={back} aria-label="رجوع" className="btn-glass flex w-11 items-center justify-center">
          <Icon name="back" size={20} />
        </Link>
        <h1 className="font-serif text-3xl font-bold">{title}</h1>
        <div className="glass rounded-3xl p-5 text-text-2">هذه الشاشة تُبنى في المرحلة {milestone}.</div>
      </div>
    </main>
  );
}
