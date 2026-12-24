/** Space between the anchor and the menu (px). */
export const MENU_GAP_PX = 6;
/** The menu keeps at least this far from every edge of the viewport (px). */
export const MENU_MARGIN_PX = 8;

export type MenuAlign = 'start' | 'center' | 'end';
export type MenuSide = 'top' | 'bottom';

/** The edges of a box in viewport coordinates, as getBoundingClientRect() gives them. */
export interface MenuAnchorBox {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface PlaceMenuOptions {
  anchor: MenuAnchorBox;
  /** The menu's size before any max-height cuts it short. */
  menu: { width: number; height: number };
  /**
   * The visible part of the viewport. `top` and `left` are its offset in the coordinates of
   * `position: fixed` (the visual viewport's offsetTop / offsetLeft); 0 when left out.
   */
  viewport: { width: number; height: number; top?: number; left?: number };
  /**
   * `start` lines up the menu's inline-start edge with the anchor's, `end` the other edge,
   * `center` the middles.
   */
  align: MenuAlign;
  /** The side to use when the menu fits there. Default `bottom`. */
  prefer?: MenuSide;
  /** Right to left: the inline-start edge is the right one. */
  rtl: boolean;
  gap?: number;
  margin?: number;
}

export interface MenuPlacement {
  /** For `position: fixed`. */
  top: number;
  left: number;
  /** The room on the chosen side: a taller menu scrolls inside. */
  maxHeight: number;
  /** Which side of the anchor the menu is on. */
  side: MenuSide;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));

/**
 * Where a dropdown menu goes. Pure, so it is tested without a layout engine.
 *
 * On the preferred side (below the anchor by default) when it fits there; otherwise on the
 * side with more room, so a menu near the bottom of the screen opens upward. Either way it is kept `margin` inside the viewport,
 * and `maxHeight` is the room on its side, so a long menu scrolls instead of running off.
 * An anchor scrolled partly out of view counts only as far as it is on screen.
 */
export function placeMenu({
  anchor,
  menu,
  viewport,
  align,
  prefer = 'bottom',
  rtl,
  gap = MENU_GAP_PX,
  margin = MENU_MARGIN_PX,
}: PlaceMenuOptions): MenuPlacement {
  const viewTop = viewport.top ?? 0;
  const viewLeft = viewport.left ?? 0;
  const minTop = viewTop + margin;
  const maxBottom = viewTop + viewport.height - margin;
  const minLeft = viewLeft + margin;
  const maxRight = viewLeft + viewport.width - margin;

  const belowTop = Math.max(anchor.bottom + gap, minTop);
  const aboveBottom = Math.min(anchor.top - gap, maxBottom);
  const roomBelow = Math.max(0, maxBottom - belowTop);
  const roomAbove = Math.max(0, aboveBottom - minTop);
  const roomier: MenuSide = roomBelow >= roomAbove ? 'bottom' : 'top';
  const preferredRoom = prefer === 'bottom' ? roomBelow : roomAbove;
  const side = menu.height <= preferredRoom ? prefer : roomier;
  const maxHeight = side === 'bottom' ? roomBelow : roomAbove;
  const height = Math.min(menu.height, maxHeight);
  const top = side === 'bottom' ? belowTop : aboveBottom - height;

  // The left edges line up for `start` in a left-to-right layout and for `end` in a
  // right-to-left one; otherwise the right edges do.
  const leftEdges = (align === 'start') !== rtl;
  const lined = leftEdges ? anchor.left : anchor.right - menu.width;
  const centred = (anchor.left + anchor.right - menu.width) / 2;
  const preferred = align === 'center' ? centred : lined;
  // Wider than the viewport: `clamp` lets the left edge win, so a menu never starts off-screen.
  const left = clamp(preferred, minLeft, maxRight - menu.width);

  return { top, left, maxHeight, side };
}
