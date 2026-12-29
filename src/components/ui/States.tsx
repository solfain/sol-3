import type { ReactNode } from 'react';
import { describeApiError } from '../../api/client';
import { Icon, type IconName } from './Icon';

interface EmptyStateProps {
  icon?: IconName;
  title: string;
  message?: string;
  action?: ReactNode;
  compact?: boolean;
}

export function EmptyState({ icon = 'sparkle', title, message, action, compact }: EmptyStateProps) {
  return (
    <div className={`empty-state${compact ? ' empty-state--compact' : ''}`}>
      <span className="empty-state__glyph">
        <Icon name={icon} size={22} />
      </span>
      <h3>{title}</h3>
      {message ? <p>{message}</p> : null}
      {action ? <div className="empty-state__action">{action}</div> : null}
    </div>
  );
}

interface ErrorStateProps {
  error: unknown;
  title?: string;
  onRetry?: () => void;
  compact?: boolean;
}

export function ErrorState({ error, title = 'That did not load', onRetry, compact }: ErrorStateProps) {
  return (
    <div className={`empty-state empty-state--error${compact ? ' empty-state--compact' : ''}`} role="alert">
      <span className="empty-state__glyph">
        <Icon name="alert" size={22} />
      </span>
      <h3>{title}</h3>
      <p>{describeApiError(error)}</p>
      {onRetry ? (
        <div className="empty-state__action">
          <button className="btn btn--ghost btn--sm" onClick={onRetry}>
            <Icon name="reload" size={15} /> Try again
          </button>
        </div>
      ) : null}
    </div>
  );
}
