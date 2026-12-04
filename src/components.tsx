import type { ReactNode } from 'react';

export type Run = <T>(fn: () => Promise<T>, success?: string) => Promise<T | null>;

export function Money({ value }: { value: number }) {
  return (
    <span className="money">
      {new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(value)}
    </span>
  );
}

export function Modal({
  title,
  onClose,
  children,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className={`modal${wide ? ' wide' : ''}`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-button" onClick={onClose} aria-label="Tutup">
            ×
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {children && <p>{children}</p>}
    </div>
  );
}

export function SummaryCards({
  items,
}: {
  items: Array<{ label: string; value: string; tone?: 'good' | 'warn' | 'bad' }>;
}) {
  return (
    <div className="summary-cards">
      {items.map((item) => (
        <div key={item.label} className={`summary-card ${item.tone ?? ''}`}>
          <div className="summary-label">{item.label}</div>
          <div className="summary-value">{item.value}</div>
        </div>
      ))}
    </div>
  );
}
