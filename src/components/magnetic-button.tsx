import type { MouseEvent, ReactNode } from 'react';

export function MagneticButton({ children, href }: { children: ReactNode; href: string }) {
  const onMove = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) return;
    const link = event.currentTarget;
    const bounds = link.getBoundingClientRect();
    const x = event.clientX - bounds.left - bounds.width / 2;
    const y = event.clientY - bounds.top - bounds.height / 2;
    link.style.setProperty('--magnet-x', `${x * 0.11}px`);
    link.style.setProperty('--magnet-y', `${y * 0.16}px`);
  };

  return (
    <a
      className="magnetic-btn eyebrow"
      href={href}
      onMouseMove={onMove}
      onMouseLeave={({ currentTarget }) => {
        currentTarget.style.removeProperty('--magnet-x');
        currentTarget.style.removeProperty('--magnet-y');
      }}
    >
      <span>{children}</span>
      <span aria-hidden="true">↗</span>
    </a>
  );
}
