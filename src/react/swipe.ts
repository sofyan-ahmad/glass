import { useEffect, useRef, type RefObject } from 'react';
import { attachSwipeToClose, GLASS_SHEET_MEDIA } from '../core/swipe';

// The gesture lives in core/swipe.ts, framework-free. Re-exported so imports of this file
// keep working.
export {
  DRAG_SLOP_PX,
  CLOSE_DISTANCE_RATIO,
  CLOSE_VELOCITY,
  MIN_FLICK_PX,
  SETTLE_MS,
  SLIDE_AWAY_MS,
  REOPEN_AFTER_MS,
  GLASS_SHEET_MEDIA,
  shouldClose,
} from '../core/swipe';
export type { ReleaseState } from '../core/swipe';

export interface SwipeToCloseOptions {
  /** Turn the gesture on or off (e.g. only while open, only in the bottom-sheet layout). */
  enabled: boolean;
  /**
   * Optional. The scrolling areas under the finger are found by themselves: every element
   * from the press up to the sheet (itself included) with `overflow-y` auto, scroll or
   * overlay and more content than fits. A press inside one drags only while all of them are
   * scrolled to the top. Pass a scroller here only when that test misses it, e.g. one with
   * `overflow-y: hidden` that a script scrolls; it then counts whenever it holds the press.
   */
  scrollRef?: RefObject<HTMLElement | null>;
  /**
   * Called once the sheet has slid away. The sheet stays off-screen until `enabled` turns
   * false; if that has not happened `REOPEN_AFTER_MS` later, it slides back.
   *
   * From release until the sheet is closed and tidied up (or comes back) it carries
   * `data-closing`. Style the backdrop with it, so the dim is gone before the close.
   */
  onClose: () => void;
  /** Media query for when the gesture applies. Default: `GLASS_SHEET_MEDIA` (sheet mode). */
  media?: string;
}

/**
 * Pull-down-to-close for a sheet: `attachSwipeToClose` (see there for how the gesture
 * works) while `enabled` is true. Enabling attaches it, disabling detaches it, so turn
 * `enabled` off once the sheet has closed: the inline transform of a slide-away is kept
 * until then.
 *
 * From release until the sheet is closed and tidied up, or comes back, the sheet has the
 * attribute `data-closing`. Fade the backdrop out with it (`[data-closing]::backdrop`): iOS
 * Safari can leave a dialog's backdrop painted after it closes, so it must be clear by then.
 */
export function useSwipeToClose(
  sheetRef: RefObject<HTMLElement | null>,
  { enabled, scrollRef, onClose, media = GLASS_SHEET_MEDIA }: SwipeToCloseOptions,
): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const sheet = sheetRef.current;
    if (!enabled || !sheet) return;
    return attachSwipeToClose(sheet, {
      onClose: () => onCloseRef.current(),
      scroller: () => scrollRef?.current,
      media,
    });
  }, [enabled, media, scrollRef, sheetRef]);
}
