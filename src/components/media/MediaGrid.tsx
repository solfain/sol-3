import type { ReactNode } from 'react';

export function MediaGrid({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`media-grid${className ? ` ${className}` : ''}`}>{children}</div>;
}
