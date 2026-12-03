import { useEffect, useRef, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import PublicHeader from './PublicHeader';
import PublicFooter from './PublicFooter';
import { CustomCursor } from '../landing/LandingInteractions';
import { useSmoothScroll } from '../landing/useLandingMotion';
import '../../styles/landing.css';

interface PublicPageLayoutProps {
  children: ReactNode;
  className?: string;
}

export default function PublicPageLayout({
  children,
  className = '',
}: PublicPageLayoutProps) {
  const location = useLocation();
  const rootRef = useRef<HTMLDivElement>(null);

  useSmoothScroll(true);

  // Handle incoming or changed URL hash with fixed navbar offset awareness
  useEffect(() => {
    if (!location.hash) return;
    const targetId = location.hash.replace('#', '');
    const element = document.getElementById(targetId);
    if (!element) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(() => {
      element.scrollIntoView({
        behavior: reduceMotion ? 'auto' : 'smooth',
        block: 'start',
      });
    }, 120);

    return () => clearTimeout(timer);
  }, [location.hash, location.pathname]);

  return (
    <div ref={rootRef} className={`clx-page ${className}`}>
      <CustomCursor />
      <PublicHeader />
      <main id="main-content" className="clx-main-entry">
        {children}
      </main>
      <PublicFooter />
    </div>
  );
}
