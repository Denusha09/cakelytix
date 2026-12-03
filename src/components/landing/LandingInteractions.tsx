import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Cake } from 'lucide-react';

export function LandingLoadingScreen({ onComplete }: { onComplete: () => void }) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const alreadySeen = sessionStorage.getItem('cakelytix-landing-seen') === '1';
    if (reduce || alreadySeen) {
      onComplete();
      return;
    }
    const started = performance.now();
    const timer = window.setInterval(() => {
      const next = Math.min(100, Math.round(((performance.now() - started) / 900) * 100));
      setProgress(next);
      if (next === 100) {
        window.clearInterval(timer);
        sessionStorage.setItem('cakelytix-landing-seen', '1');
        window.setTimeout(onComplete, 220);
      }
    }, 32);
    const failsafe = window.setTimeout(onComplete, 1600);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(failsafe);
    };
  }, [onComplete]);

  return (
    <div className="clx-loader" role="status" aria-label="Loading Cakelytix">
      <div className="clx-loader-mark" aria-hidden="true"><Cake /></div>
      <p>Cakelytix</p>
      <div className="clx-loader-track"><i style={{ transform: `scaleX(${progress / 100})` }} /></div>
      <span>{progress.toString().padStart(2, '0')}%</span>
    </div>
  );
}

export function CustomCursor() {
  const dot = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!window.matchMedia('(pointer: fine) and (min-width: 1025px) and (prefers-reduced-motion: no-preference)').matches) return;
    const move = (event: PointerEvent) => {
      if (dot.current) dot.current.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;
    };
    const over = (event: PointerEvent) => dot.current?.classList.toggle('is-active', Boolean((event.target as Element).closest('a,button,[data-cursor]')));
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerover', over, { passive: true });
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerover', over);
    };
  }, []);
  return <div ref={dot} className="clx-cursor" aria-hidden="true" />;
}

export function MagneticLink({ to, className, children }: { to: string; className: string; children: ReactNode }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const move = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!window.matchMedia('(pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left - rect.width / 2) * 0.14;
    const y = (event.clientY - rect.top - rect.height / 2) * 0.14;
    ref.current?.style.setProperty('transform', `translate3d(${x}px, ${y}px, 0)`);
  };
  const reset = () => ref.current?.style.removeProperty('transform');
  return <Link ref={ref} to={to} className={className} onMouseMove={move} onMouseLeave={reset}>{children}</Link>;
}
