import { Icon } from './Icon';

export function Spinner({ size = 18, label }: { size?: number; label?: string }) {
  return (
    <span className="spinner" role="status" aria-live="polite">
      <Icon name="spinner" size={size} className="spinner__glyph" />
      {label ? <span className="sr-only">{label}</span> : null}
    </span>
  );
}
