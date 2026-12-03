import { act, cleanup, createEvent, fireEvent, renderHook } from '@testing-library/react';
import type { RefObject } from 'react';
import {
  shouldClose,
  useSwipeToClose,
  CLOSE_DISTANCE_RATIO,
  CLOSE_VELOCITY,
  DRAG_SLOP_PX,
  GLASS_SHEET_MEDIA,
  MIN_FLICK_PX,
  SLIDE_AWAY_MS,
} from '../swipe';

describe('shouldClose', () => {
  const height = 600;

  it('closes once the pull passes a quarter of the height', () => {
    expect(shouldClose({ offset: height * CLOSE_DISTANCE_RATIO, height, velocity: 0 })).toBe(true);
  });

  it('settles back from a short, slow pull', () => {
    expect(shouldClose({ offset: 100, height, velocity: 0.1 })).toBe(false);
  });

  it('closes on a fast downward flick even when the pull is short', () => {
    expect(shouldClose({ offset: MIN_FLICK_PX, height, velocity: CLOSE_VELOCITY })).toBe(true);
  });

  it('ignores a fast twitch that barely moved the sheet', () => {
    expect(shouldClose({ offset: MIN_FLICK_PX - 1, height, velocity: 3 })).toBe(false);
  });

  it('settles back when the finger was moving up at release', () => {
    expect(shouldClose({ offset: 100, height, velocity: -1 })).toBe(false);
  });

  it('never closes when the sheet is not pulled down', () => {
    expect(shouldClose({ offset: 0, height, velocity: 5 })).toBe(false);
  });
});

describe('useSwipeToClose applies in sheet mode only', () => {
  const SHEET_HEIGHT = 400;
  const Y = 100;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  });
  afterEach(() => {
    cleanup(); // unmount first, so the hook's tidy-up timer is a fake one
    vi.useRealTimers();
    vi.unstubAllGlobals();
    document.body.replaceChildren();
  });

  /** jsdom has no matchMedia: stub one where only `query` matches (none for null). */
  function matchOnly(query: string | null) {
    const matchMedia = vi.fn((q: string) => ({ matches: q === query, media: q }));
    vi.stubGlobal('matchMedia', matchMedia);
    return matchMedia;
  }

  /** Mounts the hook on a bare panel and pulls it down well past the close distance. */
  function mountAndPull(media?: string) {
    const panel = document.createElement('div');
    panel.textContent = 'Sheet';
    document.body.append(panel);
    vi.spyOn(panel, 'getBoundingClientRect').mockReturnValue({ height: SHEET_HEIGHT } as DOMRect);
    const onClose = vi.fn();
    renderHook(() => useSwipeToClose({ current: panel }, { enabled: true, onClose, media }));
    const finger = (y: number) => ({ clientX: 100, clientY: y, identifier: 0, target: panel });

    fireEvent.touchStart(panel, { touches: [finger(Y)] });
    for (let i = 1; i <= 5; i++) {
      vi.advanceTimersByTime(60);
      fireEvent.touchMove(panel, { touches: [finger(Y + (SHEET_HEIGHT / 2) * (i / 5))] });
    }
    fireEvent.touchEnd(panel, { touches: [] });
    act(() => vi.advanceTimersByTime(SLIDE_AWAY_MS));
    return { panel, onClose };
  }

  it('checks GLASS_SHEET_MEDIA by default', () => {
    const matchMedia = matchOnly(GLASS_SHEET_MEDIA);

    mountAndPull();

    expect(matchMedia).toHaveBeenCalledWith(GLASS_SHEET_MEDIA);
  });

  it('drags and closes while GLASS_SHEET_MEDIA matches (a phone or touch tablet)', () => {
    matchOnly(GLASS_SHEET_MEDIA);

    const { onClose } = mountAndPull();

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not drag while GLASS_SHEET_MEDIA does not match (a mouse-driven window)', () => {
    matchOnly(null);

    const { panel, onClose } = mountAndPull();

    expect(onClose).not.toHaveBeenCalled();
    expect(panel).not.toHaveAttribute('data-dragging');
    expect(panel.style.transform).toBe('');
  });

  it('checks the media query it is given instead of the default', () => {
    const custom = '(max-width: 479.98px)';
    const matchMedia = matchOnly(custom);

    const { onClose } = mountAndPull(custom);

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(matchMedia).not.toHaveBeenCalledWith(GLASS_SHEET_MEDIA);
  });
});

// The hook on a sheet built the way an app might build its own: no scrollRef unless a test
// passes one, and the scrolling parts nested at different depths.
describe('useSwipeToClose finds the scrollers under the finger', () => {
  // jsdom has no layout: give the sheet a height so the distance rule can apply.
  const SHEET_HEIGHT = 400;
  const Y = 100; // where the finger goes down
  const PAST_THRESHOLD = Y + SHEET_HEIGHT / 2;
  const SMALL = DRAG_SLOP_PX / 2; // still within the slop
  const FAR = DRAG_SLOP_PX * 3; // past the slop

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  });
  afterEach(() => {
    cleanup(); // unmount first, so the hook's tidy-up timer is a fake one
    vi.useRealTimers();
    window.getSelection()?.removeAllRanges();
    document.body.replaceChildren();
  });

  /** panel > header + tabs (a tab panel) > chips (a sideways row) + list > item. */
  function mountSheet(scrollRef?: RefObject<HTMLElement | null>) {
    const panel = document.createElement('div');
    const header = document.createElement('header');
    header.textContent = 'Chats';
    const tabs = document.createElement('div');
    const chips = document.createElement('div');
    const chip = document.createElement('span');
    chip.textContent = 'Unread';
    const list = document.createElement('ul');
    const item = document.createElement('li');
    item.textContent = 'Message';
    chips.append(chip);
    list.append(item);
    tabs.append(chips, list);
    panel.append(header, tabs);
    document.body.append(panel);
    vi.spyOn(panel, 'getBoundingClientRect').mockReturnValue({ height: SHEET_HEIGHT } as DOMRect);
    const onClose = vi.fn();
    const sheetRef = { current: panel };
    renderHook(() => useSwipeToClose(sheetRef, { enabled: true, onClose, scrollRef }));
    return { panel, header, tabs, chips, chip, list, item, onClose };
  }

  /** jsdom has no layout: give `el` its overflow and scroll box. */
  function layOut(
    el: HTMLElement,
    {
      overflowX,
      overflowY,
      ...box
    }: {
      overflowX?: string;
      overflowY?: string;
      scrollHeight?: number;
      clientHeight?: number;
      scrollTop?: number;
      scrollWidth?: number;
      clientWidth?: number;
      scrollLeft?: number;
    },
  ) {
    if (overflowX) el.style.overflowX = overflowX;
    if (overflowY) el.style.overflowY = overflowY;
    for (const [name, value] of Object.entries(box)) {
      Object.defineProperty(el, name, { configurable: true, writable: true, value });
    }
  }

  /** A vertical scroller with more to show than fits, scrolled down by `scrollTop`. */
  const scrollable = (el: HTMLElement, scrollTop = 0) =>
    layOut(el, { overflowY: 'auto', scrollHeight: 1000, clientHeight: 300, scrollTop });

  const finger = (target: Element, y: number) => ({
    clientX: 100,
    clientY: y,
    identifier: 0,
    target,
  });

  /** Pulls one finger down on `target` from Y to `toY`, then waits out the slide-away. */
  function pull(target: Element, toY: number) {
    fireEvent.touchStart(target, { touches: [finger(target, Y)] });
    for (let i = 1; i <= 5; i++) {
      vi.advanceTimersByTime(60);
      fireEvent.touchMove(target, { touches: [finger(target, Y + ((toY - Y) * i) / 5)] });
    }
    fireEvent.touchEnd(target, { touches: [] });
    act(() => vi.advanceTimersByTime(SLIDE_AWAY_MS));
  }

  /** Moves the finger to y on `target`; returns whether the hook cancelled the move. */
  function touchMove(target: Element, y: number) {
    const event = createEvent.touchMove(target, {
      touches: [finger(target, y)],
      cancelable: true,
    });
    fireEvent(target, event);
    return event.defaultPrevented;
  }

  /** A mouse event; jsdom has no PointerEvent, so a MouseEvent carries the pointer fields. */
  function mouse(target: EventTarget, type: string, y: number) {
    const event = new MouseEvent(type, {
      bubbles: true,
      cancelable: true,
      clientX: 100,
      clientY: y,
      button: 0,
    });
    Object.defineProperties(event, {
      pointerId: { value: 1 },
      pointerType: { value: 'mouse' },
    });
    target.dispatchEvent(event);
  }

  function selectText(el: Element) {
    const range = document.createRange();
    range.selectNodeContents(el);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
  }

  it('leaves a pull down to a nested list that is scrolled part way', () => {
    const { panel, list, item, onClose } = mountSheet();
    scrollable(list, 120);

    pull(item, PAST_THRESHOLD);

    expect(onClose).not.toHaveBeenCalled();
    expect(panel.style.transform).toBe('');
  });

  it('drags and closes from a nested list scrolled to the top', () => {
    const { list, item, onClose } = mountSheet();
    scrollable(list, 0);

    pull(item, PAST_THRESHOLD);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('leaves the pull to an outer scroller that is scrolled, though the inner one is at the top', () => {
    const { panel, tabs, list, item, onClose } = mountSheet();
    scrollable(tabs, 80);
    scrollable(list, 0);

    pull(item, PAST_THRESHOLD);

    expect(onClose).not.toHaveBeenCalled();
    expect(panel.style.transform).toBe('');
  });

  it('leaves the pull alone when the sheet itself scrolls and is scrolled down', () => {
    const { panel, item, onClose } = mountSheet();
    scrollable(panel, 50);

    pull(item, PAST_THRESHOLD);

    expect(onClose).not.toHaveBeenCalled();
    expect(panel.style.transform).toBe('');
  });

  it('drags through an overflow-y: auto ancestor whose content fits', () => {
    const { tabs, item, onClose } = mountSheet();
    layOut(tabs, { overflowY: 'auto', scrollHeight: 300, clientHeight: 300 });

    pull(item, PAST_THRESHOLD);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('drags down through a sideways scroller that is scrolled sideways', () => {
    const { chips, chip, onClose } = mountSheet();
    // overflow-y is what browsers compute it to next to overflow-x: auto.
    layOut(chips, {
      overflowX: 'auto',
      overflowY: 'auto',
      scrollWidth: 800,
      clientWidth: 300,
      scrollLeft: 120,
      scrollHeight: 40,
      clientHeight: 40,
    });

    pull(chip, PAST_THRESHOLD);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('lets a sideways swipe on a sideways scroller go without moving the sheet', () => {
    const { panel, chips, chip, onClose } = mountSheet();
    layOut(chips, { overflowX: 'auto', overflowY: 'auto', scrollWidth: 800, clientWidth: 300 });

    fireEvent.touchStart(chip, { touches: [finger(chip, Y)] });
    for (const dx of [10, 40, 80]) {
      vi.advanceTimersByTime(40);
      fireEvent.touchMove(chip, { touches: [{ ...finger(chip, Y + 4), clientX: 100 - dx }] });
    }
    fireEvent.touchEnd(chip, { touches: [] });
    act(() => vi.advanceTimersByTime(SLIDE_AWAY_MS));

    expect(onClose).not.toHaveBeenCalled();
    expect(panel).not.toHaveAttribute('data-dragging');
    expect(panel.style.transform).toBe('');
  });

  it('ignores an overflow-y: hidden ancestor that a script has scrolled', () => {
    const { tabs, item, onClose } = mountSheet();
    layOut(tabs, { overflowY: 'hidden', scrollHeight: 1000, clientHeight: 300, scrollTop: 200 });

    pull(item, PAST_THRESHOLD);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('still honours a scrollRef the walk cannot see as a scroller', () => {
    const scrollRef: { current: HTMLElement | null } = { current: null };
    const { panel, tabs, item, onClose } = mountSheet(scrollRef);
    scrollRef.current = tabs;
    layOut(tabs, { overflowY: 'hidden', scrollHeight: 1000, clientHeight: 300, scrollTop: 200 });

    pull(item, PAST_THRESHOLD);

    expect(onClose).not.toHaveBeenCalled();
    expect(panel.style.transform).toBe('');
  });

  it('does not drag while text is selected inside a scroller under the finger', () => {
    const { panel, list, item, onClose } = mountSheet();
    scrollable(list, 0);
    selectText(item);

    pull(item, PAST_THRESHOLD);

    expect(onClose).not.toHaveBeenCalled();
    expect(panel.style.transform).toBe('');
  });

  it('still drags from outside every scroller while text is selected', () => {
    const { header, list, item, onClose } = mountSheet();
    scrollable(list, 0);
    selectText(item);

    pull(header, PAST_THRESHOLD);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not start a mouse drag inside a nested list that is scrolled part way', () => {
    const { panel, list, item, onClose } = mountSheet();
    scrollable(list, 120);

    mouse(item, 'pointerdown', Y);
    for (let i = 1; i <= 5; i++) {
      vi.advanceTimersByTime(60);
      mouse(window, 'pointermove', Y + ((PAST_THRESHOLD - Y) * i) / 5);
    }
    mouse(window, 'pointerup', PAST_THRESHOLD);
    act(() => vi.advanceTimersByTime(SLIDE_AWAY_MS));

    expect(onClose).not.toHaveBeenCalled();
    expect(panel.style.transform).toBe('');
  });

  // iOS Safari decides at the first touchmove whether the page behind the sheet pans.
  describe('keeping the page behind still', () => {
    it('lets a nested list with more to show scroll natively from its top', () => {
      const { list, item } = mountSheet();
      scrollable(list, 0);
      fireEvent.touchStart(item, { touches: [finger(item, Y)] });

      const cancelled = [Y - SMALL, Y - FAR, Y - 2 * FAR].map((y) => touchMove(item, y));

      expect(cancelled).toEqual([false, false, false]);
    });

    it('cancels a small first pull down at the top of a nested list', () => {
      const { list, item } = mountSheet();
      scrollable(list, 0);
      fireEvent.touchStart(item, { touches: [finger(item, Y)] });

      const cancelled = touchMove(item, Y + SMALL);

      expect(cancelled).toBe(true);
    });

    it('leaves every move to the browser in a nested list scrolled part way', () => {
      const { list, item } = mountSheet();
      scrollable(list, 120);
      fireEvent.touchStart(item, { touches: [finger(item, Y)] });

      const cancelled = [Y + SMALL, Y + FAR, Y - FAR].map((y) => touchMove(item, y));

      expect(cancelled).toEqual([false, false, false]);
    });

    it('cancels every upward move where nothing under the finger can scroll', () => {
      const { tabs, item } = mountSheet();
      layOut(tabs, { overflowY: 'auto', scrollHeight: 300, clientHeight: 300 });
      fireEvent.touchStart(item, { touches: [finger(item, Y)] });

      const cancelled = [Y - SMALL, Y - FAR, Y - 2 * FAR].map((y) => touchMove(item, y));

      expect(cancelled).toEqual([true, true, true]);
    });
  });
});
