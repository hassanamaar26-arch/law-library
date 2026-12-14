const P: Record<string, string> = {
  book: 'M4 5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2zM8 3v18',
  scales: 'M12 3v18M5 21h14M5 8l7-3 7 3M5 8l-3 6h6zM19 8l-3 6h6z',
  gavel: 'M14 4l6 6M11 7l6 6M12.5 5.5l-4 4 6 6 4-4M9.5 12.5L3 19',
  columns: 'M3 21h18M4 10h16M5 7l7-4 7 4M6 10v8M10 10v8M14 10v8M18 10v8',
  brief: 'M3 7h18v13H3zM8 7V4h8v3M3 13h18',
  globe: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  doc: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5',
  search: 'M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14M20 20l-4-4',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9c-4.5-1-8-4-8-9V6z',
  pen: 'M4 20h4l11-11-4-4L4 16zM14 6l4 4',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
  tree: 'M12 21v-7M12 14l-5-4M12 14l5-4M7 10a2 2 0 1 0 0-4a2 2 0 1 0 0 4M17 10a2 2 0 1 0 0-4a2 2 0 1 0 0 4',
  home: 'M4 10l8-6 8 6v10H4z',
  clock: 'M12 5a8 8 0 1 0 0 16a8 8 0 1 0 0-16M12 9v4l2.5 2M10 2h4',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  cards: 'M3 6h13v15H3zM8 3h11a2 2 0 0 1 2 2v13',
  question: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01',
  back: 'M9 6l6 6-6 6',
  next: 'M15 6l-6 6 6 6',
  check: 'M5 12l5 5 9-10',
  download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  bell: 'M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 0 0 4 0',
  image: 'M3 4h18v16H3zM9 10a2 2 0 1 0 0-4a2 2 0 1 0 0 4M21 16l-5-5-9 9',
  tool: 'M14 6a4 4 0 0 0 5 5l-9 9a2 2 0 0 1-3-3l9-9a4 4 0 0 0-2-2z',
  print: 'M6 9V3h12v6M6 18H4v-7h16v7h-2M7 14h10v7H7z',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
};

export type IconName = keyof typeof P | string;

export function Icon({ name, size = 22, color = 'currentColor', width = 1.8, className }: { name: IconName; size?: number; color?: string; width?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d={P[name] ?? P.book} />
    </svg>
  );
}
