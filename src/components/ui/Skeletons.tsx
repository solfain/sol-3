export function CardSkeleton() {
  return (
    <div className="card card--skeleton" aria-hidden="true">
      <div className="card__media skeleton" />
      <div className="card__body">
        <span className="skeleton skeleton--line" style={{ width: '78%' }} />
        <span className="skeleton skeleton--line" style={{ width: '44%' }} />
      </div>
    </div>
  );
}

export function RowSkeleton({ count = 7, title = true }: { count?: number; title?: boolean }) {
  return (
    <section className="section section--skeleton" aria-hidden="true">
      {title ? (
        <div className="section-head">
          <div className="section-head__label">
            <span className="skeleton skeleton--line" style={{ width: '28px', height: '9px' }} />
            <span className="skeleton skeleton--line" style={{ width: '96px', height: '9px' }} />
          </div>
          <div className="section-head__row">
            <span className="skeleton skeleton--line" style={{ width: '220px', height: '22px' }} />
          </div>
        </div>
      ) : null}
      <div className="card-row">
        <div className="card-row__track">
          {Array.from({ length: count }).map((_, index) => (
            <CardSkeleton key={index} />
          ))}
        </div>
      </div>
    </section>
  );
}

export function GridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className="media-grid" aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <CardSkeleton key={index} />
      ))}
    </div>
  );
}

export function HeroSkeleton() {
  return (
    <section className="hero hero--skeleton" aria-hidden="true">
      <div className="hero__backdrop skeleton" />
      <div className="shell hero__inner">
        <div className="hero__content">
          <span className="skeleton skeleton--line" style={{ width: '120px', height: '12px' }} />
          <span className="skeleton skeleton--line" style={{ width: 'min(520px, 70%)', height: '56px' }} />
          <span className="skeleton skeleton--line" style={{ width: 'min(420px, 60%)', height: '14px' }} />
          <span className="skeleton skeleton--line" style={{ width: 'min(480px, 66%)', height: '14px' }} />
          <div className="hero__actions">
            <span className="skeleton" style={{ width: '148px', height: '48px', borderRadius: '999px' }} />
            <span className="skeleton" style={{ width: '128px', height: '48px', borderRadius: '999px' }} />
          </div>
        </div>
      </div>
    </section>
  );
}
