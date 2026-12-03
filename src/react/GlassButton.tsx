import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cx } from './cx';

export type GlassButtonVariant =
  'glass' | 'dark' | 'clear' | 'primary' | 'secondary' | 'danger' | 'success';
export type GlassButtonSize = 'sm' | 'md' | 'lg';

const VARIANT_CLASS: Record<GlassButtonVariant, string | undefined> = {
  glass: undefined,
  dark: 'glass-dark',
  clear: 'glass-clear',
  primary: 'glass-tinted',
  secondary: 'glass-tinted-secondary',
  danger: 'glass-danger',
  success: 'glass-success',
};

const SIZE_CLASS: Record<GlassButtonSize, string | undefined> = {
  sm: 'glass-btn-sm',
  md: undefined,
  lg: 'glass-btn-lg',
};

export interface GlassButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: GlassButtonVariant;
  size?: GlassButtonSize;
  /** Stretch to the container width. */
  block?: boolean;
}

/** A glass button with a 44px touch target. Defaults to `type="button"`. */
export const GlassButton = forwardRef<HTMLButtonElement, GlassButtonProps>(function GlassButton(
  { variant = 'glass', size = 'md', block = false, className, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(
        'glass-btn',
        VARIANT_CLASS[variant],
        SIZE_CLASS[size],
        block && 'glass-block',
        className,
      )}
      {...rest}
    />
  );
});
