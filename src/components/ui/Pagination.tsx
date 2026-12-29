import { Icon } from './Icon';

interface Props {
  page: number;
  lastPage: number;
  onChange: (page: number) => void;
}

function pageWindow(page: number, lastPage: number): (number | 'gap')[] {
  const pages: (number | 'gap')[] = [];
  const push = (value: number) => {
    if (!pages.includes(value)) pages.push(value);
  };
  const gap = () => {
    if (pages[pages.length - 1] !== 'gap') pages.push('gap');
  };

  if (lastPage <= 7) {
    for (let index = 1; index <= lastPage; index += 1) push(index);
    return pages;
  }

  push(1);
  if (page > 3) gap();
  for (let index = Math.max(2, page - 1); index <= Math.min(lastPage - 1, page + 1); index += 1) {
    push(index);
  }
  if (page < lastPage - 2) gap();
  push(lastPage);
  return pages;
}

export function Pagination({ page, lastPage, onChange }: Props) {
  if (lastPage <= 1) return null;
  const pages = pageWindow(page, lastPage);

  return (
    <nav className="pagination" aria-label="Pagination">
      <button
        className="pagination__step"
        onClick={() => onChange(Math.max(1, page - 1))}
        disabled={page <= 1}
        aria-label="Previous page"
      >
        <Icon name="chevronLeft" size={16} />
        <span>Prev</span>
      </button>

      <div className="pagination__pages">
        {pages.map((entry, index) =>
          entry === 'gap' ? (
            <span key={`gap-${index}`} className="pagination__gap" aria-hidden="true">
              …
            </span>
          ) : (
            <button
              key={entry}
              className={`pagination__page numeric${entry === page ? ' is-active' : ''}`}
              onClick={() => onChange(entry)}
              aria-current={entry === page ? 'page' : undefined}
              aria-label={`Page ${entry}`}
            >
              {entry}
            </button>
          ),
        )}
      </div>

      <button
        className="pagination__step"
        onClick={() => onChange(Math.min(lastPage, page + 1))}
        disabled={page >= lastPage}
        aria-label="Next page"
      >
        <span>Next</span>
        <Icon name="chevronRight" size={16} />
      </button>
    </nav>
  );
}
