import { useEffect, useRef, type RefObject } from 'react';

/** Movement (px) before a press counts as a drag, so taps and small jitters stay taps. */
export const DRAG_SLOP_PX = 8;
/** Pull further than this share of the sheet's height and it closes on release. */
export const CLOSE_DISTANCE_RATIO = 0.25;
/** Or flick downward at least this fast (px per ms), however short the pull. */
export const CLOSE_VELOCITY = 0.5;
/** A flick only counts once the sheet has moved this far, so a twitch doesn't close it. */
export const MIN_FLICK_PX = 24;
/** How long the sheet takes to slide away or settle back (ms). */
export const SETTLE_MS = 220;
/**
 * How long after release the owner is asked to close (ms): the slide-away plus a margin, so
 * the transition has really finished. Closing a dialog while its transform is still moving
 * is one more thing iOS Safari may get wrong.
 */
export const SLIDE_AWAY_MS = SETTLE_MS + 60;
/**
 * After `onClose`, how long the sheet waits off-screen for its owner to close it (ms). If it
 * is still open by then (the owner kept it, e.g. to ask "discard changes?"), it comes back.
 */
export const REOPEN_AFTER_MS = 250;
/**
 * Sheet mode: when a sheet is a bottom sheet. Phones, plus touch-first screens up to 1024px
 * wide (tablets); a mouse-driven window of that width keeps the centred card. The default
 * `media` of `useSwipeToClose`, exported so an app can match the same breakpoint in JS.
 *
 * Must stay the same string as the sheet-mode `@media` of `.glass-dialog` in glass.css (and
 * the `lg-sheet` variant in tailwind.css); a test checks.
 */
export const GLASS_SHEET_MEDIA =
  '(max-width: 639.98px), (pointer: coarse) and (max-width: 1023.98px)';

const SETTLE_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

export interface ReleaseState {
  /** How far the sheet is pulled down (px). */
  offset: number;
  /** The sheet's height (px). */
  height: number;
  /** Downward speed at release (px per ms; negative means moving up). */
  velocity: number;
}

/** Whether a released drag should close the sheet or let it settle back. */
export function shouldClose({ offset, height, velocity }: ReleaseState): boolean {
  if (offset <= 0) return false;
  if (height > 0 && offset >= height * CLOSE_DISTANCE_RATIO) return true;
  return velocity >= CLOSE_VELOCITY && offset >= MIN_FLICK_PX;
}

/** Controls a press should leave alone: a drag starting on one would steal its tap. */
const INTERACTIVE =
  'button, a[href], input, select, textarea, label, summary, [contenteditable=""], [contenteditable="true"], [role="button"], [role="slider"], [data-glass-no-drag]';

/** Computed `overflow-y` values a person can scroll (`overlay` is a legacy alias of `auto`). */
const SCROLLING_OVERFLOW = new Set(['auto', 'scroll', 'overlay']);

/**
 * Whether a person can scroll `el` vertically: it has more content than fits and its
 * `overflow-y` lets them. `hidden` does not count: only a script can scroll that.
 */
const scrollsVertically = (el: Element) =>
  el.scrollHeight > el.clientHeight && SCROLLING_OVERFLOW.has(getComputedStyle(el).overflowY);

/** Whether a pan in any of `scrollers` has something to scroll, rather than chaining on. */
const anyCanScroll = (scrollers: readonly Element[]) =>
  scrollers.some((el) => el.scrollHeight > el.clientHeight);

/** Counts the hook runs per sheet, so a late tidy-up never touches a sheet that is in use again. */
const runs = new WeakMap<HTMLElement, number>();

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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

interface Drag {
  pointerId: number | 'touch';
  startX: number;
  startY: number;
  lastY: number;
  lastT: number;
  velocity: number;
  /** Null until the press has moved past the slop and we know whether it is our drag. */
  active: boolean | null;
  /** The scrollers under the press (see `scrollersUnder`), all at the top when it began. */
  scrollers: Element[];
}

/**
 * Pull-down-to-close for a sheet. Touch uses touch events, because a pointer-events drag
 * over scrollable content is cancelled by the browser as soon as it starts to pan; with
 * a non-passive touchmove we can stop that pan. Mouse and pen use pointer events. The sheet
 * follows the finger via an inline transform and either slides away (then `onClose`) or
 * settles back.
 *
 * The scrolling areas need no wiring: at each press the hook walks from the element under
 * the finger up to the sheet and takes every element a person can scroll vertically. If any
 * of them is scrolled down, the gesture is theirs (a pull down scrolls back up) and no drag
 * starts. A sideways scroller does not block a drag (only vertical scrolling counts), and a
 * sideways move lets go of one. Outside every vertical scroller the page is held (below),
 * which stops a sideways scroller there too: mark it `data-glass-no-drag`.
 *
 * iOS Safari decides at the first touchmove of a gesture whether the page pans, and later
 * moves can no longer stop it. So wherever nothing in the sheet would scroll for that touch
 * (outside every scroller, such as the header, grabber and backdrop; a downward pull at the
 * top of a scroller; a scroller with nothing to scroll), touchmoves are cancelled from the
 * first one; taps still click.
 *
 * After a slide-away the inline transform is kept until the effect is torn down (the owner
 * closed the sheet and `enabled` turned false). Clearing it earlier would show the sheet at
 * rest for a frame before the close is committed.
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

    let drag: Drag | null = null;
    // Cancel every touchmove until this touch ends: nothing under it scrolls, so a pan would
    // move the page behind the dialog. Cleared on touchstart, touchend and touchcancel.
    let holdPage = false;
    let suppressClick = false;
    // False once the effect is torn down, so nothing is scheduled on a sheet we let go of.
    let alive = true;
    // True from release until the owner closes the sheet or it comes back.
    let closing = false;
    // The release phases (slide away, wait for the owner, settle back) run one after
    // another, so a single timer handle covers them.
    let timer: ReturnType<typeof setTimeout> | undefined;

    const clearTimer = () => {
      clearTimeout(timer);
      timer = undefined;
    };

    const applies = () =>
      typeof window.matchMedia !== 'function' || window.matchMedia(media).matches;

    const resetStyles = () => {
      sheet.style.transform = '';
      sheet.style.transition = '';
      sheet.removeAttribute('data-dragging');
      sheet.removeAttribute('data-closing');
    };

    // Start clean: an earlier run may have left its inline styles (see the cleanup).
    runs.set(sheet, (runs.get(sheet) ?? 0) + 1);
    resetStyles();
    sheet.style.animation = '';

    /** Animate back to rest, then drop the inline styles. */
    const settleBack = () => {
      // Now, not once it has settled: the backdrop fades back in while the sheet slides up.
      sheet.removeAttribute('data-closing');
      sheet.style.transition = `transform ${SETTLE_MS}ms ${SETTLE_EASE}`;
      sheet.style.transform = '';
      // A timer, not transitionend: that event never fires if nothing moved or the tab hid.
      timer = setTimeout(resetStyles, SETTLE_MS);
    };

    /**
     * Ask the owner to close, leaving the sheet where it is. The effect cleanup clears the
     * styles once the sheet really closes; if it is still open after REOPEN_AFTER_MS,
     * `comeBack` runs.
     */
    const requestClose = (comeBack: () => void) => {
      try {
        onCloseRef.current();
      } finally {
        // The owner may have closed the sheet synchronously, tearing this effect down.
        if (alive) {
          timer = setTimeout(() => {
            closing = false;
            comeBack();
          }, REOPEN_AFTER_MS);
        }
      }
    };

    /**
     * The scrollers under a press: every element from `target` up to the sheet (itself
     * included) that a person can scroll vertically, plus `scrollRef` when it holds `target`.
     * Once per press, a handful of elements: read on the spot, nothing cached or observed.
     */
    const scrollersUnder = (target: Element): Element[] => {
      const found: Element[] = [];
      for (let el: Element | null = target; el; el = el.parentElement) {
        if (scrollsVertically(el)) found.push(el);
        if (el === sheet) break;
      }
      const given = scrollRef?.current;
      if (given?.contains(target) && !found.includes(given)) found.push(given);
      return found;
    };

    const begin = (id: Drag['pointerId'], x: number, y: number, target: EventTarget | null) => {
      // While closing, the sheet is sliding away or waiting for its owner: leave it be.
      if (drag || closing || !applies()) return;
      const el = target instanceof Element ? target : null;
      if (!el || !sheet.contains(el) || el.closest(INTERACTIVE)) return;
      const scrollers = scrollersUnder(el);
      // A scroller under the finger is scrolled down: the gesture scrolls it, not the sheet.
      if (scrollers.some((s) => s.scrollTop > 0)) return;
      // Text selected inside a scroller: the press is probably adjusting it.
      if (scrollers.length > 0 && window.getSelection()?.isCollapsed === false) return;
      clearTimer();
      drag = {
        pointerId: id,
        startX: x,
        startY: y,
        lastY: y,
        lastT: performance.now(),
        velocity: 0,
        active: null,
        scrollers,
      };
    };

    /** Returns true while the move belongs to the drag (so the caller can stop scrolling). */
    const move = (x: number, y: number): boolean => {
      if (!drag) return false;
      const dy = y - drag.startY;
      const dx = x - drag.startX;
      if (drag.active === null) {
        if (Math.abs(dy) < DRAG_SLOP_PX && Math.abs(dx) < DRAG_SLOP_PX) return false;
        // Upward or sideways: a scroll or a swipe for something else. Let it go.
        if (dy <= 0 || Math.abs(dx) > Math.abs(dy)) {
          drag = null;
          return false;
        }
        drag.active = true;
        sheet.setAttribute('data-dragging', '');
        sheet.style.transition = 'none';
        // Off until the sheet closes (see cleanup). An open animation with a fill mode would
        // override the inline transform, and switching it off only for the drag would replay
        // it on release.
        sheet.style.animation = 'none';
      }
      const now = performance.now();
      const dt = now - drag.lastT;
      if (dt > 0) drag.velocity = (y - drag.lastY) / dt;
      drag.lastY = y;
      drag.lastT = now;
      sheet.style.transform = `translate3d(0, ${Math.max(0, dy - DRAG_SLOP_PX)}px, 0)`;
      return true;
    };

    const end = () => {
      if (!drag) return;
      const wasActive = drag.active === true;
      const wasTouch = drag.pointerId === 'touch';
      const offset = Math.max(0, drag.lastY - drag.startY - DRAG_SLOP_PX);
      // A long pause before letting go means the flick is over.
      const velocity = performance.now() - drag.lastT > 100 ? 0 : drag.velocity;
      drag = null;
      if (!wasActive) return;
      // Only a mouse or pen drag ends in a click to swallow. A touch drag does not, and the
      // flag would then eat the next real activation (e.g. from a screen reader).
      suppressClick = !wasTouch;
      sheet.removeAttribute('data-dragging');

      const close = shouldClose({ offset, height: sheet.getBoundingClientRect().height, velocity });
      const reduceMotion = prefersReducedMotion();
      if (!close) {
        if (reduceMotion) resetStyles();
        else settleBack();
        return;
      }
      closing = true;
      // The backdrop fades out from now, so nothing dark is left to repaint at the close.
      sheet.setAttribute('data-closing', '');
      // Reduced motion: no slide, the sheet goes at once. The close still waits, so it never
      // lands in the frame the backdrop changes.
      sheet.style.transition = reduceMotion ? 'none' : `transform ${SETTLE_MS}ms ${SETTLE_EASE}`;
      sheet.style.transform = 'translate3d(0, 100%, 0)';
      // A timer, not transitionend: that event never fires if nothing moved or the tab hid.
      const comeBack = reduceMotion ? resetStyles : settleBack;
      timer = setTimeout(() => requestClose(comeBack), SLIDE_AWAY_MS);
    };

    const cancel = () => {
      const wasActive = drag?.active === true;
      drag = null;
      if (wasActive) resetStyles();
    };

    // Touch
    const onTouchStart = (e: TouchEvent) => {
      holdPage = false;
      const t = e.touches[0];
      if (e.touches.length !== 1 || !t) return cancel();
      begin('touch', t.clientX, t.clientY, e.target);
      // Outside every scroller (header, grabber, footer, the backdrop) nothing scrolls
      // natively; nor in scrollers whose content fits. Hold from the start: the first move
      // decides.
      holdPage = drag?.pointerId === 'touch' && !anyCanScroll(drag.scrollers);
    };
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      let stopPan = holdPage;
      if (t && drag?.pointerId === 'touch') {
        const { startY, scrollers } = drag;
        const pulledDown = t.clientY > startY;
        if (move(t.clientX, t.clientY)) {
          stopPan = true; // our drag
        } else if (drag) {
          // Within the slop. At the top of a scroller a pull down has nothing to scroll.
          stopPan ||= pulledDown;
        } else if (!anyCanScroll(scrollers)) {
          // Dropped as not ours, and nothing under it can scroll: keep the page still.
          holdPage = true;
          stopPan = true;
        }
      }
      if (stopPan && e.cancelable) e.preventDefault();
    };
    const onTouchEnd = () => {
      holdPage = false;
      if (drag?.pointerId === 'touch') end();
    };
    const onTouchCancel = () => {
      holdPage = false;
      cancel();
    };

    // Mouse and pen (touch is handled above)
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || e.button !== 0) return;
      begin(e.pointerId, e.clientX, e.clientY, e.target);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (drag?.pointerId !== e.pointerId) return;
      if (move(e.clientX, e.clientY)) e.preventDefault();
    };
    const onPointerUp = (e: PointerEvent) => {
      if (drag?.pointerId === e.pointerId) end();
    };
    const onPointerCancel = (e: PointerEvent) => {
      if (drag?.pointerId === e.pointerId) cancel();
    };

    // A mouse drag ends with a click on whatever is under it; that click must not count.
    const onClickCapture = (e: MouseEvent) => {
      if (!suppressClick) return;
      suppressClick = false;
      e.preventDefault();
      e.stopPropagation();
    };
    const clearSuppress = () => {
      suppressClick = false;
    };

    sheet.addEventListener('touchstart', onTouchStart, { passive: true });
    sheet.addEventListener('touchmove', onTouchMove, { passive: false });
    sheet.addEventListener('touchend', onTouchEnd);
    sheet.addEventListener('touchcancel', onTouchCancel);
    sheet.addEventListener('pointerdown', onPointerDown);
    sheet.addEventListener('click', onClickCapture, true);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    window.addEventListener('pointerdown', clearSuppress, true);

    return () => {
      alive = false;
      clearTimer();
      // Never change the sheet in the frame it closes: moving it or restarting its open
      // animation together with dialog.close() is the suspected cause of the backdrop staying
      // painted on iOS Safari. Tidy up a moment later (styles and `data-closing`), unless the
      // sheet is in use again.
      const mine = runs.get(sheet);
      setTimeout(() => {
        if (runs.get(sheet) !== mine) return;
        resetStyles();
        sheet.style.animation = '';
      }, SLIDE_AWAY_MS);
      sheet.removeEventListener('touchstart', onTouchStart);
      sheet.removeEventListener('touchmove', onTouchMove);
      sheet.removeEventListener('touchend', onTouchEnd);
      sheet.removeEventListener('touchcancel', onTouchCancel);
      sheet.removeEventListener('pointerdown', onPointerDown);
      sheet.removeEventListener('click', onClickCapture, true);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('pointerdown', clearSuppress, true);
    };
  }, [enabled, media, scrollRef, sheetRef]);
}
