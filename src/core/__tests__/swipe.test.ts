// The gesture with no framework, used the way a plain-DOM or Vue app would: attach when the
// sheet opens, detach once it has closed. No React here on purpose.
import {
  attachSwipeToClose,
  DRAG_SLOP_PX,
  GLASS_SHEET_MEDIA,
  REOPEN_AFTER_MS,
  SETTLE_MS,
  SLIDE_AWAY_MS,
  type AttachSwipeToCloseOptions,
} from '../swipe';

describe('attachSwipeToClose', () => {
  // jsdom has no layout: give the sheet a height so the distance rule can apply.
  const SHEET_HEIGHT = 400;
  const Y = 100; // where the finger goes down
  const PAST_THRESHOLD = Y + SHEET_HEIGHT / 2;
  const SHORT = Y + DRAG_SLOP_PX * 3; // past the slop, well short of the close distance
  const OFF_SCREEN = 'translate3d(0, 100%, 0)';

  let detaches: (() => void)[] = [];

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  });
  afterEach(() => {
    for (const detach of detaches) detach(); // first, so the tidy-up timers are fake ones
    detaches = [];
    vi.useRealTimers();
    vi.unstubAllGlobals();
    document.body.replaceChildren();
  });

  /** sheet > list > item, sized the way jsdom cannot. */
  function mountSheet() {
    const sheet = document.createElement('div');
    const list = document.createElement('ul');
    const item = document.createElement('li');
    item.textContent = 'Message';
    list.append(item);
    sheet.append(list);
    document.body.append(sheet);
    vi.spyOn(sheet, 'getBoundingClientRect').mockReturnValue({ height: SHEET_HEIGHT } as DOMRect);
    return { sheet, list, item };
  }

  function attach(sheet: HTMLElement, options: Omit<AttachSwipeToCloseOptions, 'onClose'> = {}) {
    const onClose = vi.fn();
    const detach = attachSwipeToClose(sheet, { onClose, ...options });
    detaches.push(detach);
    return { onClose, detach };
  }

  /** jsdom has no matchMedia: stub one where only `query` matches (none for null). */
  function matchOnly(query: string | null) {
    const matchMedia = vi.fn((q: string) => ({ matches: q === query, media: q }));
    vi.stubGlobal('matchMedia', matchMedia);
    return matchMedia;
  }

  /** jsdom has no layout: give `el` its overflow and scroll box. */
  function layOut(
    el: HTMLElement,
    {
      overflowY,
      ...box
    }: { overflowY: string; scrollHeight: number; clientHeight: number; scrollTop: number },
  ) {
    el.style.overflowY = overflowY;
    for (const [name, value] of Object.entries(box)) {
      Object.defineProperty(el, name, { configurable: true, writable: true, value });
    }
  }

  /**
   * A one-finger touch event at y on `target` (no finger for null), built as fireEvent
   * builds it; jsdom takes plain objects for the touches. Returns whether it was cancelled.
   */
  function touch(target: Element, type: string, y: number | null) {
    const touches = y === null ? [] : [{ clientX: 100, clientY: y, identifier: 0, target }];
    const event = new TouchEvent(type, {
      bubbles: true,
      cancelable: true,
      touches: touches as unknown as Touch[],
    });
    target.dispatchEvent(event);
    return event.defaultPrevented;
  }

  /** Puts one finger down on `target` at Y and moves it to `toY`, without letting go. */
  function press(target: Element, toY: number) {
    touch(target, 'touchstart', Y);
    for (let i = 1; i <= 5; i++) {
      vi.advanceTimersByTime(60);
      touch(target, 'touchmove', Y + ((toY - Y) * i) / 5);
    }
  }

  /** Pulls one finger down on `target` from Y to `toY`, then lets go. */
  function pull(target: Element, toY: number) {
    press(target, toY);
    touch(target, 'touchend', null);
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

  it('slides a sheet pulled past the close distance away, then calls onClose once', () => {
    const { sheet, item } = mountSheet();
    const { onClose } = attach(sheet);

    pull(item, PAST_THRESHOLD);
    vi.advanceTimersByTime(SLIDE_AWAY_MS - 1);

    expect(sheet).toHaveAttribute('data-closing');
    expect(sheet.style.transform).toBe(OFF_SCREEN);
    expect(onClose).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('slides the sheet back when it is still attached REOPEN_AFTER_MS after onClose', () => {
    const { sheet, item } = mountSheet();
    const { onClose } = attach(sheet);

    pull(item, PAST_THRESHOLD);
    vi.advanceTimersByTime(SLIDE_AWAY_MS + REOPEN_AFTER_MS + SETTLE_MS);

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(sheet).not.toHaveAttribute('data-closing');
    expect(sheet.style.transform).toBe('');
  });

  it('settles a short pull back without calling onClose', () => {
    const { sheet, item } = mountSheet();
    const { onClose } = attach(sheet);

    pull(item, SHORT);
    vi.advanceTimersByTime(SETTLE_MS);

    expect(sheet.style.transform).toBe('');
    expect(sheet).not.toHaveAttribute('data-dragging');
    expect(sheet).not.toHaveAttribute('data-closing');
    vi.advanceTimersByTime(SLIDE_AWAY_MS + REOPEN_AFTER_MS);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('does not drag while GLASS_SHEET_MEDIA does not match', () => {
    const matchMedia = matchOnly(null);
    const { sheet, item } = mountSheet();
    const { onClose } = attach(sheet);

    press(item, PAST_THRESHOLD);

    expect(matchMedia).toHaveBeenCalledWith(GLASS_SHEET_MEDIA);
    expect(sheet).not.toHaveAttribute('data-dragging');
    expect(sheet.style.transform).toBe('');
    touch(item, 'touchend', null);
    vi.advanceTimersByTime(SLIDE_AWAY_MS);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('checks the media query it is given instead of the default', () => {
    const custom = '(max-width: 479.98px)';
    const matchMedia = matchOnly(custom);
    const { sheet, item } = mountSheet();
    const { onClose } = attach(sheet, { media: custom });

    pull(item, PAST_THRESHOLD);
    vi.advanceTimersByTime(SLIDE_AWAY_MS);

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(matchMedia).not.toHaveBeenCalledWith(GLASS_SHEET_MEDIA);
  });

  describe('the scroller option', () => {
    /** Scrolled down by a script: the walk up from the finger does not count it. */
    const scrolledByScript = (el: HTMLElement) =>
      layOut(el, { overflowY: 'hidden', scrollHeight: 1000, clientHeight: 300, scrollTop: 200 });

    it('leaves the pull to a given scroller that is scrolled down', () => {
      const { sheet, list, item } = mountSheet();
      let given: HTMLElement | null = null;
      const { onClose } = attach(sheet, { scroller: () => given });
      given = list; // read at the press, not at attach
      scrolledByScript(list);

      pull(item, PAST_THRESHOLD);
      vi.advanceTimersByTime(SLIDE_AWAY_MS);

      expect(onClose).not.toHaveBeenCalled();
      expect(sheet.style.transform).toBe('');
    });

    it('drags through the same scroller when it is not given', () => {
      const { sheet, list, item } = mountSheet();
      const { onClose } = attach(sheet);
      scrolledByScript(list);

      pull(item, PAST_THRESHOLD);
      vi.advanceTimersByTime(SLIDE_AWAY_MS);

      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  describe('detach', () => {
    it('stops listening to touch: a pull afterwards does nothing', () => {
      const { sheet, item } = mountSheet();
      const { onClose, detach } = attach(sheet);
      detach();
      vi.advanceTimersByTime(SLIDE_AWAY_MS); // past the tidy-up

      touch(item, 'touchstart', Y);
      const cancelled = [SHORT, PAST_THRESHOLD].map((y) => touch(item, 'touchmove', y));

      expect(cancelled).toEqual([false, false]);
      expect(sheet).not.toHaveAttribute('data-dragging');
      expect(sheet.style.transform).toBe('');
      touch(item, 'touchend', null);
      vi.advanceTimersByTime(SLIDE_AWAY_MS + REOPEN_AFTER_MS);
      expect(onClose).not.toHaveBeenCalled();
    });

    it('stops listening to the mouse: a drag afterwards does nothing', () => {
      const { sheet, item } = mountSheet();
      const { onClose, detach } = attach(sheet);
      detach();
      vi.advanceTimersByTime(SLIDE_AWAY_MS); // past the tidy-up

      mouse(item, 'pointerdown', Y);
      for (let i = 1; i <= 5; i++) {
        vi.advanceTimersByTime(60);
        mouse(window, 'pointermove', Y + ((PAST_THRESHOLD - Y) * i) / 5);
      }

      expect(sheet).not.toHaveAttribute('data-dragging');
      expect(sheet.style.transform).toBe('');
      mouse(window, 'pointerup', PAST_THRESHOLD);
      vi.advanceTimersByTime(SLIDE_AWAY_MS + REOPEN_AFTER_MS);
      expect(onClose).not.toHaveBeenCalled();
    });

    it('stops following a finger that is still down', () => {
      const { sheet, item } = mountSheet();
      const { detach } = attach(sheet);
      press(item, SHORT);
      const at = sheet.style.transform;

      detach();
      const cancelled = touch(item, 'touchmove', PAST_THRESHOLD);

      expect(at).toMatch(/^translate3d/);
      expect(sheet.style.transform).toBe(at);
      expect(cancelled).toBe(false);
    });

    it('stops following a mouse that is still pressed', () => {
      const { sheet, item } = mountSheet();
      const { detach } = attach(sheet);
      mouse(item, 'pointerdown', Y);
      mouse(window, 'pointermove', SHORT);
      const at = sheet.style.transform;

      detach();
      mouse(window, 'pointermove', PAST_THRESHOLD);

      expect(at).toMatch(/^translate3d/);
      expect(sheet.style.transform).toBe(at);
    });

    it('keeps a closed sheet off-screen until a moment later, then clears data-closing', () => {
      const { sheet, item } = mountSheet();
      const { onClose, detach } = attach(sheet);
      pull(item, PAST_THRESHOLD);
      vi.advanceTimersByTime(SLIDE_AWAY_MS);
      expect(onClose).toHaveBeenCalledTimes(1);

      detach(); // the owner closed it

      expect(sheet).toHaveAttribute('data-closing');
      expect(sheet.style.transform).toBe(OFF_SCREEN);
      vi.advanceTimersByTime(SLIDE_AWAY_MS);
      expect(sheet).not.toHaveAttribute('data-closing');
      expect(sheet.style.transform).toBe('');
      expect(sheet.style.transition).toBe('');
    });

    it('clears data-dragging and the open-animation switch a moment after a detach mid-drag', () => {
      const { sheet, item } = mountSheet();
      const { detach } = attach(sheet);
      press(item, PAST_THRESHOLD);
      expect(sheet).toHaveAttribute('data-dragging');

      detach();

      expect(sheet).toHaveAttribute('data-dragging');
      vi.advanceTimersByTime(SLIDE_AWAY_MS);
      expect(sheet).not.toHaveAttribute('data-dragging');
      expect(sheet.style.transform).toBe('');
      expect(sheet.style.animation).toBe('');
    });

    it('lets the same sheet be attached again before the tidy-up, which then leaves it be', () => {
      const { sheet, item } = mountSheet();
      const first = attach(sheet);
      pull(item, PAST_THRESHOLD);
      vi.advanceTimersByTime(SLIDE_AWAY_MS);
      first.detach();

      const second = attach(sheet); // opened again at once
      expect(sheet).not.toHaveAttribute('data-closing');
      expect(sheet.style.transform).toBe('');
      press(item, PAST_THRESHOLD);
      vi.advanceTimersByTime(SLIDE_AWAY_MS); // the first tidy-up is due by now

      expect(sheet).toHaveAttribute('data-dragging');
      expect(sheet.style.transform).not.toBe('');
      expect(sheet.style.animation).toBe('none');
      touch(item, 'touchend', null);
      vi.advanceTimersByTime(SLIDE_AWAY_MS);
      expect(second.onClose).toHaveBeenCalledTimes(1);
      expect(first.onClose).toHaveBeenCalledTimes(1);
    });

    it('ignores a second call, so it cannot tidy up a sheet attached again since', () => {
      const { sheet, item } = mountSheet();
      const first = attach(sheet);
      first.detach();
      attach(sheet);

      first.detach();
      press(item, PAST_THRESHOLD);
      vi.advanceTimersByTime(SLIDE_AWAY_MS);

      expect(sheet).toHaveAttribute('data-dragging');
      expect(sheet.style.animation).toBe('none');
    });
  });
});
