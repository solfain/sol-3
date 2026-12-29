import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from '../ui/Icon';

interface Props {
  children: ReactNode;
  ariaLabel: string;
  className?: string;
}

export function CardRow({ children, ariaLabel, className }: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: true });

  const measure = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const max = track.scrollWidth - track.clientWidth;
    setEdges({
      left: track.scrollLeft > 8,
      right: track.scrollLeft < max - 8,
    });
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    measure();
    track.addEventListener('scroll', measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    return () => {
      track.removeEventListener('scroll', measure);
      observer.disconnect();
    };
  }, [measure]);

  const scroll = (direction: 1 | -1) => {
    const track = trackRef.current;
    if (!track) return;
    const amount = Math.round(track.clientWidth * 0.82);
    track.scrollBy({ left: direction * amount, behavior: 'smooth' });
  };

  return (
    <div
      className={`card-row${className ? ` ${className}` : ''}${edges.left ? ' can-left' : ''}${
        edges.right ? ' can-right' : ''
      }`}
    >
      <div
        className="card-row__track"
        ref={trackRef}
        role="group"
        aria-label={ariaLabel}
        tabIndex={-1}
      >
        {children}
      </div>
      <button
        type="button"
        className="card-row__nav card-row__nav--prev"
        onClick={() => scroll(-1)}
        aria-label="Scroll left"
        tabIndex={edges.left ? 0 : -1}
        disabled={!edges.left}
      >
        <Icon name="chevronLeft" size={18} />
      </button>
      <button
        type="button"
        className="card-row__nav card-row__nav--next"
        onClick={() => scroll(1)}
        aria-label="Scroll right"
        tabIndex={edges.right ? 0 : -1}
        disabled={!edges.right}
      >
        <Icon name="chevronRight" size={18} />
      </button>
    </div>
  );
}
