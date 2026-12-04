import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cx } from './cx';

export type GlassButtonVariant =
  | 'glass'
  | 'dark'
  | 'clear'
  | 'primary'
  | 'secondary'
  | 'danger'
  | 'success'
  | 'outline'
  | 'soft'
  | 'danger-outline';
export type GlassButtonSize = 'sm' | 'md' | 'lg';
export type GlassButtonDensity = 'comfortable' | 'compact';

const VARIANT_CLASS: Record<GlassButtonVariant, string | undefined> = {
  glass: undefined,
  dark: 'glass-dark',
  clear: 'glass-clear',
  primary: 'glass-tinted',
  secondary: 'glass-tinted-secondary',
  danger: 'glass-danger',
  success: 'glass-success',
  outline: 'glass-outline',
  soft: 'glass-soft',
  'danger-outline': 'glass-outline-danger',
};

const SIZE_CLASS: Record<GlassButtonSize, string | undefined> = {
  sm: 'glass-btn-sm',
  md: undefined,
  lg: 'glass-btn-lg',
};

const DENSITY_CLASS: Record<GlassButtonDensity, string | undefined> = {
  comfortable: undefined,
  compact: 'glass-btn-compact',
};

export interface GlassButtonOptions {
  variant?: GlassButtonVariant;
  size?: GlassButtonSize;
  /**
   * `compact` for dense desktop UIs such as tables: 32px tall (28px sm, 40px lg) with a mouse,
   * not 44px. On a touch screen (a coarse pointer) it stays 44px tall.
   */
  density?: GlassButtonDensity;
  /** Stretch to the container width. */
  block?: boolean;
}

/**
 * The class list for a button, for elements you can't swap for <GlassButton> (a router link,
 * the <label> of a file input). <GlassButton> uses it too, so the two always match.
 */
export function glassButtonClasses({
  variant = 'glass',
  size = 'md',
  density = 'comfortable',
  block = false,
}: GlassButtonOptions = {}): string {
  return cx(
    'glass-btn',
    VARIANT_CLASS[variant],
    SIZE_CLASS[size],
    DENSITY_CLASS[density],
    block && 'glass-block',
  );
}

export interface GlassButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, GlassButtonOptions {}

/**
 * A glass button with a 44px touch target (32px when compact, with a mouse). Defaults to
 * `type="button"`.
 */
export const GlassButton = forwardRef<HTMLButtonElement, GlassButtonProps>(function GlassButton(
  { variant, size, density, block, className, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(glassButtonClasses({ variant, size, density, block }), className)}
      {...rest}
    />
  );
});
