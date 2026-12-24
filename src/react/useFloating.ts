import { useState, type RefObject } from 'react';
import { placeMenu, type MenuAlign, type MenuPlacement, type MenuSide } from './placeMenu';
import { useIsomorphicLayoutEffect } from './refs';
import { visibleViewport } from './viewport';

export interface FloatingOptions {
  /** The panel to place, with `position: fixed`. */
  panelRef: RefObject<HTMLElement | null>;
  /** The element it is placed against. Read again on each placement. */
  getAnchor: () => Element | null;
  align: MenuAlign;
  prefer: MenuSide;
}

/**
 * Keeps a mounted panel next to its anchor: placed before the first paint, and again when
 * anything scrolls, the viewport changes or the panel changes size. Null until it is placed.
 */
export function useFloating({
  panelRef,
  getAnchor,
  align,
  prefer,
}: FloatingOptions): (MenuPlacement & { rtl: boolean }) | null {
  const [placement, setPlacement] = useState<(MenuPlacement & { rtl: boolean }) | null>(null);

  useIsomorphicLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;

    const place = () => {
      const anchor = getAnchor();
      if (!anchor) return;
      const rtl = getComputedStyle(anchor).direction === 'rtl';
      const next = placeMenu({
        anchor: anchor.getBoundingClientRect(),
        // Layout sizes, not getBoundingClientRect: the open animation scales the panel. The
        // full height, even when an earlier max-height cuts the panel short.
        menu: {
          width: panel.offsetWidth,
          height: panel.offsetHeight - panel.clientHeight + panel.scrollHeight,
        },
        viewport: visibleViewport(),
        align,
        prefer,
        rtl,
      });
      setPlacement((last) =>
        last &&
        last.top === next.top &&
        last.left === next.left &&
        last.maxHeight === next.maxHeight &&
        last.side === next.side &&
        last.rtl === rtl
          ? last
          : { ...next, rtl },
      );
    };

    place();
    // Capture: scroll events do not bubble, and any scroller around the anchor may move it.
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    window.visualViewport?.addEventListener('resize', place);
    // Feature-checked: jsdom has none.
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(place) : undefined;
    observer?.observe(panel);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
      window.visualViewport?.removeEventListener('resize', place);
      observer?.disconnect();
    };
  }, [panelRef, getAnchor, align, prefer]);

  return placement;
}
