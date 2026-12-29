import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../ui/Icon';

interface Props {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: { label: string; to: string };
  extra?: ReactNode;
  id?: string;
}

export function SectionHeader({ eyebrow, title, description, action, extra, id }: Props) {
  return (
    <div className="section-head" id={id}>
      <div className="section-head__text">
        {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
        <h2 className="section-head__title">{title}</h2>
        {description ? <p className="section-head__desc">{description}</p> : null}
      </div>
      {extra ? <div className="section-head__extra">{extra}</div> : null}
      {action ? (
        <Link to={action.to} className="section-head__action">
          {action.label}
          <Icon name="arrowRight" size={15} />
        </Link>
      ) : null}
    </div>
  );
}
