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
  | 'danger-outline'
  | 'outline-danger-hover'
  | 'ghost'
  | 'ghost-accent'
  | 'ghost-danger'
  | 'ghost-success'
  | 'ghost-inverse'
  | 'dashed'
  | 'inverse'
  | 'link';
export type GlassButtonSize = 'sm' | 'md' | 'lg';
export type GlassButtonDensity = 'comfortable' | 'compact';
export type GlassButtonTouchTarget = 'grow' | 'reach';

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
  'outline-danger-hover': 'glass-outline-danger-hover',
  ghost: 'glass-ghost',
  'ghost-accent': 'glass-ghost-accent',
  'ghost-danger': 'glass-ghost-danger',
  'ghost-success': 'glass-ghost-success',
  'ghost-inverse': 'glass-ghost-inverse',
  dashed: 'glass-dashed',
  inverse: 'glass-inverse',
  link: 'glass-link',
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

const TOUCH_TARGET_CLASS: Record<GlassButtonTouchTarget, string | undefined> = {
  grow: undefined,
  reach: 'glass-btn-reach',
};

export interface GlassButtonOptions {
  /**
   * The tone. `outline`, `danger-outline`, `outline-danger-hover`, `soft`, the `ghost-*`
   * variants, `dashed`, `inverse` and `link` are flat: no blur, sheen or shadow. `ghost-inverse`
   * and `inverse` are for a dark stage, a photo or an accent ground. `link` reads as a link but
   * is a button: accent text with no fill, edge or inline padding, underlined on hover.
   */
  variant?: GlassButtonVariant;
  size?: GlassButtonSize;
  /**
   * `compact` for dense desktop UIs such as tables: 32px tall (28px sm, 40px lg) with a mouse,
   * not 44px. On a touch screen (a coarse pointer) it stays 44px tall; see `touchTarget`.
   */
  density?: GlassButtonDensity;
  /**
   * How a compact button meets the 44px touch target on a touch screen (a coarse pointer).
   * `grow` (the default) makes it 44px tall. `reach` keeps its compact height, so a dense row
   * stays dense on a phone, and makes the invisible hit area 44px tall instead. No effect on a
   * comfortable button, which is 44px tall already.
   */
  touchTarget?: GlassButtonTouchTarget;
  /** Stretch to the container width. */
  block?: boolean;
  /** Fully rounded ends (`glass-pill`), at every size. */
  pill?: boolean;
}

/**
 * The class list for a button, for elements you can't swap for <GlassButton> (a router link,
 * the <label> of a file input). <GlassButton> uses it too, so the two always match.
 */
export function glassButtonClasses({
  variant = 'glass',
  size = 'md',
  density = 'comfortable',
  touchTarget = 'grow',
  block = false,
  pill = false,
}: GlassButtonOptions = {}): string {
  return cx(
    'glass-btn',
    VARIANT_CLASS[variant],
    SIZE_CLASS[size],
    DENSITY_CLASS[density],
    TOUCH_TARGET_CLASS[touchTarget],
    block && 'glass-block',
    pill && 'glass-pill',
  );
}

export interface GlassButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, GlassButtonOptions {}

/**
 * A glass button with a 44px touch target (32px when compact, with a mouse). Defaults to
 * `type="button"`.
 */
export const GlassButton = forwardRef<HTMLButtonElement, GlassButtonProps>(function GlassButton(
  { variant, size, density, touchTarget, block, pill, className, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(
        glassButtonClasses({ variant, size, density, touchTarget, block, pill }),
        className,
      )}
      {...rest}
    />
  );
});
