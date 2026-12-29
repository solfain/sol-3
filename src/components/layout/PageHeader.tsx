import type { ReactNode } from 'react';
import { Reveal } from '../ui/Reveal';

interface Props {
  eyebrow?: string;
  title: string;
  description?: string;
  children?: ReactNode;
  aside?: ReactNode;
  compact?: boolean;
}

export function PageHeader({ eyebrow, title, description, children, aside, compact }: Props) {
  return (
    <header className={`page-head${compact ? ' page-head--compact' : ''}`}>
      <div className="shell page-head__inner">
        <Reveal className="page-head__text">
          {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
          <h1 className="page-head__title">{title}</h1>
          {description ? <p className="page-head__desc">{description}</p> : null}
          {children}
        </Reveal>
        {aside ? (
          <Reveal className="page-head__aside" delay={90}>
            {aside}
          </Reveal>
        ) : null}
      </div>
    </header>
  );
}
