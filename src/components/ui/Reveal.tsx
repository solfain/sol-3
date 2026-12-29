import { useEffect, useRef, type ReactNode } from 'react';

type Tag = 'div' | 'section' | 'ul' | 'header' | 'article';

interface Props {
  children: ReactNode;
  className?: string;
  /** Delay in ms, used to stagger siblings. */
  delay?: number;
  variant?: 'up' | 'fade' | 'scale' | 'left';
  as?: Tag;
  id?: string;
}

/**
 * Fades/slides its children in the first time they enter the viewport.
 * Uses one IntersectionObserver per instance; disconnects on reveal so
 * scrolling back up does not replay the animation.
 */
export function Reveal({
  children,
  className = '',
  delay = 0,
  variant = 'up',
  as: Tag = 'div',
  id,
}: Props) {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    if (typeof IntersectionObserver === 'undefined') {
      element.classList.add('is-revealed');
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-revealed');
          observer.disconnect();
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.06 },
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <Tag
      id={id}
      ref={ref as never}
      className={`reveal reveal--${variant}${className ? ` ${className}` : ''}`}
      style={{ '--reveal-delay': `${delay}ms` } as React.CSSProperties}
    >
      {children}
    </Tag>
  );
}
