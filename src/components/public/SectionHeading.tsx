import type { ReactNode } from 'react';
import { Sparkles } from 'lucide-react';

interface SectionHeadingProps {
  eyebrow: string;
  children: ReactNode;
  copy?: string;
  light?: boolean;
  className?: string;
}

export default function SectionHeading({
  eyebrow,
  children,
  copy,
  light = false,
  className = '',
}: SectionHeadingProps) {
  return (
    <div
      className={`clx-section-title${light ? ' is-light' : ''} ${className}`}
      data-reveal
    >
      <span>
        {light && <Sparkles size={13} style={{ marginRight: 6, display: 'inline-block', verticalAlign: '-1px' }} />}
        {eyebrow}
      </span>
      <h2>{children}</h2>
      {copy && <p>{copy}</p>}
    </div>
  );
}
