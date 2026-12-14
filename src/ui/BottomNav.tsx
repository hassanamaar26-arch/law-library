import { NavLink, useLocation } from 'react-router';
import { Icon } from './Icon';

const ITEMS = [
  { to: '/', icon: 'home', label: 'الرئيسية', end: true },
  { to: '/subjects', icon: 'book', label: 'المواد' },
  { to: '/court', icon: 'gavel', label: 'المحكمة', amber: true },
  { to: '/exam', icon: 'clock', label: 'الامتحانات' },
  { to: '/print', icon: 'print', label: 'الطباعة' },
  { to: '/progress', icon: 'chart', label: 'تقدّمي' },
];

export function BottomNav() {
  // the lesson reader and its quiz have their own bottom bar
  if (/^\/s\/[^/]+\/(l\/|questions)|^\/mistakes\/practice|^\/exam\/run|^\/review/.test(useLocation().pathname)) return null;
  return (
    <nav aria-label="التنقل الرئيسي" className="no-print fixed inset-x-0 bottom-0 z-20 flex justify-center px-4 pb-[max(16px,env(safe-area-inset-bottom))]">
      <div className="grid h-16 w-full max-w-md grid-cols-6 items-center rounded-[32px] border border-white/15 bg-[rgba(22,31,51,0.94)] shadow-[0_20px_40px_rgba(0,0,0,0.5)] backdrop-blur">
        {ITEMS.map((it) => (
          <NavLink key={it.to} to={it.to} end={it.end} aria-label={it.label} className="flex h-12 items-center justify-center">
            {({ isActive }) =>
              isActive ? (
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-indigo">
                  <Icon name={it.icon} size={20} color="#fff" width={1.9} />
                </span>
              ) : (
                <Icon name={it.icon} color={it.amber ? '#FCD34D' : '#94A3B8'} />
              )
            }
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
