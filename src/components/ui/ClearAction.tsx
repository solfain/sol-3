import { useEffect, useState } from 'react';
import { Icon } from './Icon';

interface Props {
  label: string;
  onConfirm: () => void;
  confirmLabel?: string;
}

/** Two-step destructive action — no native confirm dialogs. */
export function ClearAction({ label, onConfirm, confirmLabel = 'Yes, clear' }: Props) {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(false), 5000);
    return () => window.clearTimeout(timer);
  }, [armed]);

  if (!armed) {
    return (
      <button className="link-quiet" onClick={() => setArmed(true)}>
        <Icon name="trash" size={14} /> {label}
      </button>
    );
  }

  return (
    <span className="confirm-inline">
      <span>Are you sure?</span>
      <button
        className="confirm-inline__yes"
        onClick={() => {
          onConfirm();
          setArmed(false);
        }}
      >
        {confirmLabel}
      </button>
      <button className="confirm-inline__no" onClick={() => setArmed(false)}>
        Cancel
      </button>
    </span>
  );
}
