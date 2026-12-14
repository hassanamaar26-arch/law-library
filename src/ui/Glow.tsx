export function Glow({ color, className }: { color: string; className: string }) {
  return <div aria-hidden="true" className={`pointer-events-none absolute rounded-full ${className}`} style={{ background: `radial-gradient(circle, ${color}, transparent 70%)` }} />;
}
