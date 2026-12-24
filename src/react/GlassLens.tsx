import {
  forwardRef,
  useCallback,
  useEffect,
  useRef,
  type ComponentPropsWithoutRef,
  type RefObject,
} from 'react';
import { attachGlassLens, type GlassLensOptions } from '../core/lens';
import { attachGlassLight } from '../core/light';
import { cx } from './cx';
import { glassClasses, type GlassShape } from './Glass';
import { setRef } from './refs';

/**
 * Makes the element of `ref` a real lens (see `attachGlassLens`). Give it the class
 * `glass-lens`. In a browser that cannot refract it stays clear, blurred glass.
 *
 * It follows the element's size by itself, but not its corners: when those change, pass
 * another `corners` (any string that names them) and the lens is drawn again.
 */
export function useGlassLens(
  ref: RefObject<HTMLElement | null>,
  { bezel, depth, ior }: GlassLensOptions = {},
  corners?: string,
): void {
  useEffect(() => {
    const element = ref.current;
    return element ? attachGlassLens(element, { bezel, depth, ior }) : undefined;
  }, [ref, bezel, depth, ior, corners]);
}

export interface GlassLensProps extends ComponentPropsWithoutRef<'div'>, GlassLensOptions {
  /** Default `pill`. */
  shape?: GlassShape;
  /** The rim and fill brighten near the pointer. Needs <GlassLight /> mounted once. */
  lit?: boolean;
}

/**
 * A piece of clear glass whose edge bends the page behind it. For a few small surfaces over
 * rich content (a photo, a map, a video): what is under it stays visible, so text on it needs
 * a ground that gives it contrast.
 */
export const GlassLens = forwardRef<HTMLDivElement, GlassLensProps>(function GlassLens(
  { bezel, depth, ior, shape = 'pill', lit, className, ...rest },
  forwardedRef,
) {
  const ref = useRef<HTMLDivElement | null>(null);
  const setElement = useCallback(
    (element: HTMLDivElement | null) => {
      ref.current = element;
      setRef(forwardedRef, element);
    },
    [forwardedRef],
  );
  useGlassLens(ref, { bezel, depth, ior }, shape);
  return (
    <div
      ref={setElement}
      className={cx(glassClasses({ shape, lit }), 'glass-lens', className)}
      {...rest}
    />
  );
});

/**
 * Mount once near the app root: every surface with the class `glass-lit` (the `lit` option)
 * then brightens near the pointer. Renders nothing.
 */
export function GlassLight() {
  useEffect(() => attachGlassLight(), []);
  return null;
}
