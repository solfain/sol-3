import type { ReactNode } from 'react';
import { PageHeader } from './PageHeader';
import { useDocumentTitle } from '../../lib/useDocumentTitle';

export interface LegalSection {
  id: string;
  title: string;
  body: ReactNode;
}

interface Props {
  eyebrow: string;
  title: string;
  description: string;
  updated: string;
  sections: LegalSection[];
}

export function LegalPage({ eyebrow, title, description, updated, sections }: Props) {
  useDocumentTitle(title);
  return (
    <div className="page">
      <PageHeader eyebrow={eyebrow} title={title} description={description} />
      <div className="shell legal">
        <aside className="legal__toc">
          <span className="eyebrow eyebrow--plain">On this page</span>
          <nav aria-label="Sections">
            {sections.map((section) => (
              <a key={section.id} href={`#${section.id}`}>
                {section.title}
              </a>
            ))}
          </nav>
          <p className="legal__updated">Last updated {updated}</p>
        </aside>

        <div className="legal__body">
          {sections.map((section) => (
            <section key={section.id} id={section.id} className="legal__section">
              <h2>{section.title}</h2>
              <div className="prose">{section.body}</div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
