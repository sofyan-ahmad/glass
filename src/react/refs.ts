import { useEffect, useLayoutEffect, type ForwardedRef } from 'react';

/** Gives a forwarded ref its value, whichever kind it is. */
export function setRef<T>(ref: ForwardedRef<T>, value: T | null): void {
  if (typeof ref === 'function') ref(value);
  else if (ref) ref.current = value;
}

/**
 * A layout effect runs before the browser paints. On the server, where layout effects never
 * run, a plain effect avoids React 18's warning about them.
 */
export const useIsomorphicLayoutEffect =
  typeof document === 'undefined' ? useEffect : useLayoutEffect;
