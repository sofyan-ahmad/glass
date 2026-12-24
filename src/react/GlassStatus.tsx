import { useId, type CSSProperties, type ReactNode } from 'react';
import { cx } from './cx';

export interface GlassProgressProps {
  /** Names it. Shown above the bar unless `hideLabel`. */
  label: ReactNode;
  hideLabel?: boolean;
  /** How far it is, from 0 to `max`. Leave it out while that is not known. */
  value?: number;
  /** Default 100. */
  max?: number;
  /** Show the value beside the label. */
  showValue?: boolean;
  /** The value as people read it. Default: a whole percentage. */
  formatValue?: (value: number, max: number) => string;
  className?: string;
}

const percentage = (value: number, max: number) => `${Math.round((value / max) * 100)}%`;

/** How far a task is. Without a `value` it only says that the task is running. */
export function GlassProgress({
  label,
  hideLabel = false,
  value,
  max = 100,
  showValue = false,
  formatValue = percentage,
  className,
}: GlassProgressProps) {
  const labelId = useId();
  const known = value !== undefined && Number.isFinite(value) && max > 0;
  const now = known ? Math.min(max, Math.max(0, value)) : 0;
  const text = known ? formatValue(now, max) : undefined;
  return (
    <div className={cx('glass-progress', className)}>
      <div className={cx(showValue && 'glass-slider-head')}>
        <span
          id={labelId}
          className={cx('glass-field-label', hideLabel && 'glass-field-label-hidden')}
        >
          {label}
        </span>
        {showValue && known && (
          <span className="glass-slider-value" aria-hidden="true">
            {text}
          </span>
        )}
      </div>
      <div
        role="progressbar"
        aria-labelledby={labelId}
        aria-valuemin={known ? 0 : undefined}
        aria-valuemax={known ? max : undefined}
        aria-valuenow={known ? now : undefined}
        aria-valuetext={text}
        className={cx('glass-progress-track', !known && 'glass-progress-indeterminate')}
      >
        <div
          className="glass-progress-bar"
          style={known ? { width: `${(now / max) * 100}%` } : undefined}
        />
      </div>
    </div>
  );
}

export interface GlassSpinnerProps {
  /** What is happening, read politely when the spinner appears. Leave it out next to text. */
  label?: string;
  /** Diameter: pixels, or any CSS length. Default 1.25rem. */
  size?: number | string;
  className?: string;
}

/** A small spinner in the text colour. Decoration only, unless it has a `label`. */
export function GlassSpinner({ label, size, className }: GlassSpinnerProps) {
  const length = typeof size === 'number' ? `${size}px` : size;
  return (
    <span
      role={label ? 'status' : undefined}
      aria-hidden={label ? undefined : true}
      className={cx('glass-spinner', className)}
      style={length ? ({ '--lg-spinner-size': length } as CSSProperties) : undefined}
    >
      <span className="glass-spinner-arc" aria-hidden="true" />
      {label && <span className="glass-sr-only">{label}</span>}
    </span>
  );
}

export interface GlassSkeletonProps {
  /** How many lines of text it stands for. Default 1; the last of several is shorter. */
  lines?: number;
  width?: number | string;
  height?: number | string;
  circle?: boolean;
  className?: string;
}

/**
 * The shape of content that is still loading. Hidden from screen readers: put `aria-busy` on
 * the region it fills, or a <GlassSpinner label> beside it.
 */
export function GlassSkeleton({
  lines = 1,
  width,
  height,
  circle = false,
  className,
}: GlassSkeletonProps) {
  const bars = Array.from({ length: lines }, (_, line) => (
    <span
      key={line}
      aria-hidden="true"
      className={cx('glass-skeleton', circle && 'glass-skeleton-circle', className)}
      style={{ width: lines > 1 && line === lines - 1 ? '60%' : width, height }}
    />
  ));
  return <>{bars}</>;
}
