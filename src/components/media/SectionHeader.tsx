import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../ui/Icon';

interface Props {
  index?: string;
  eyebrow?: string;
  title: string;
  description?: string;
  action?: { label: string; to: string };
  extra?: ReactNode;
  id?: string;
}

export function SectionHeader({ index, eyebrow, title, description, action, extra, id }: Props) {
  return (
    <div className="section-head" id={id}>
      <div className="section-head__label">
        {index ? <span className="section-head__index numeric">{index}</span> : null}
        {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
        <span className="section-head__line" aria-hidden="true" />
      </div>
      <div className="section-head__row">
        <h2 className="section-head__title">{title}</h2>
        {extra ? <div className="section-head__extra">{extra}</div> : null}
        {action ? (
          <Link to={action.to} className="section-head__action">
            {action.label}
            <Icon name="arrowRight" size={13} />
          </Link>
        ) : null}
      </div>
      {description ? <p className="section-head__desc">{description}</p> : null}
    </div>
  );
}
