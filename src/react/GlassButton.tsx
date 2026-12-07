import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { glassButtonClasses, type GlassButtonOptions } from '../core/buttonClasses';
import { cx } from './cx';

// The class list lives in core/buttonClasses.ts, framework-free. Re-exported so imports of
// this file keep working.
export { glassButtonClasses } from '../core/buttonClasses';
export type {
  GlassButtonOptions,
  GlassButtonVariant,
  GlassButtonSize,
  GlassButtonDensity,
  GlassButtonTouchTarget,
} from '../core/buttonClasses';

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
