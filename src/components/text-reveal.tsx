import type { ReactNode } from 'react';

export function Reveal({
  children,
  delay = 0,
  as: Tag = 'span',
  className = '',
}: {
  children: ReactNode;
  delay?: number;
  as?: 'span' | 'div';
  className?: string;
}) {
  return (
    <Tag className={`reveal-line ${className}`}>
      <span style={{ transitionDelay: `${delay}ms` }}>{children}</span>
    </Tag>
  );
}

export function Fade({
  children,
  delay = 0,
  className = '',
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <div className={`fade-item ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}
