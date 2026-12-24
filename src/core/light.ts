/** A mouse or trackpad, and no wish for less motion: the only case the light follows. */
export const GLASS_LIGHT_MEDIA =
  '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';

/** Past this distance (px) the glow of `.glass-lit` has faded out, so it need not move. */
const REACH_PX = 320;

/**
 * Lets the pointer light up every `.glass-lit` surface inside `root`: the rim and the fill
 * brighten where the pointer is near. One listener serves all of them, also those added
 * later. It writes `--lg-light-x` and `--lg-light-y` on each surface, at most once a frame.
 *
 * Does nothing on a touch screen or with reduced motion. Returns a function that stops it.
 */
export function attachGlassLight(root: Document | HTMLElement = document): () => void {
  if (typeof window.matchMedia !== 'function') return () => {};
  const media = window.matchMedia(GLASS_LIGHT_MEDIA);
  const lit = root.getElementsByClassName('glass-lit') as HTMLCollectionOf<HTMLElement>;
  const near = new Set<HTMLElement>();
  let frame = 0;
  let x = 0;
  let y = 0;

  const unlight = (element: HTMLElement) => {
    element.style.removeProperty('--lg-light-x');
    element.style.removeProperty('--lg-light-y');
    near.delete(element);
  };

  const paint = () => {
    frame = 0;
    // One that left the page, or is no longer lit, is not kept alive here.
    for (const element of [...near]) {
      if (!element.isConnected || !element.classList.contains('glass-lit')) unlight(element);
    }
    // Every read before any write, so the browser lays the page out once.
    const boxes = Array.from(lit, (element) => ({ element, box: element.getBoundingClientRect() }));
    for (const { element, box } of boxes) {
      const inReach =
        x > box.left - REACH_PX &&
        x < box.right + REACH_PX &&
        y > box.top - REACH_PX &&
        y < box.bottom + REACH_PX;
      if (inReach) {
        element.style.setProperty('--lg-light-x', `${Math.round(x - box.left)}px`);
        element.style.setProperty('--lg-light-y', `${Math.round(y - box.top)}px`);
        near.add(element);
      } else if (near.has(element)) {
        unlight(element);
      }
    }
  };

  const clear = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    for (const element of [...near]) unlight(element);
  };

  const onMove = (event: Event) => {
    if (!media.matches) return;
    const pointer = event as PointerEvent;
    x = pointer.clientX;
    y = pointer.clientY;
    frame ||= requestAnimationFrame(paint);
  };
  const onMediaChange = () => {
    if (!media.matches) clear();
  };

  const page = document.documentElement;
  root.addEventListener('pointermove', onMove, { passive: true });
  // The pointer left the window: the light goes with it.
  page.addEventListener('pointerleave', clear);
  media.addEventListener('change', onMediaChange);
  return () => {
    root.removeEventListener('pointermove', onMove);
    page.removeEventListener('pointerleave', clear);
    media.removeEventListener('change', onMediaChange);
    clear();
  };
}
