// Small shared UI primitives.
import type { ReactNode } from 'react';
import type { Urgency } from '../../shared/types';

export const URGENCY_LABEL: Record<Urgency, string> = { low: 'Low', medium: 'Medium', high: 'Critical' };

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      title={label}
      className={`toggle ${checked ? 'on' : ''}`}
      onClick={(e) => {
        e.stopPropagation();
        onChange(!checked);
      }}
    >
      <span />
    </button>
  );
}

export function UrgencyPill({ urgency }: { urgency: Urgency }) {
  return <span className={`pill u-${urgency}`}>{URGENCY_LABEL[urgency]}</span>;
}

export function Chips<T extends string | number>({
  options,
  value,
  onChange,
  render = (v) => String(v),
}: {
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
  render?: (v: T) => ReactNode;
}) {
  return (
    <div className="chips">
      {options.map((o) => (
        <button type="button" key={String(o)} className={`chip ${o === value ? 'active' : ''}`} onClick={() => onChange(o)}>
          {render(o)}
        </button>
      ))}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}
