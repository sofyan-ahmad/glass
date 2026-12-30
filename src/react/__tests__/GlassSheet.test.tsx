import { act, createEvent, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { GlassSheet } from '../GlassSheet';
import {
  DRAG_SLOP_PX,
  GLASS_SHEET_MEDIA,
  REOPEN_AFTER_MS,
  SETTLE_MS,
  SLIDE_AWAY_MS,
} from '../swipe';

// jsdom has no layout: give the sheet a height so the distance rule can apply.
const SHEET_HEIGHT = 400;
const OFF_SCREEN = 'translate3d(0, 100%, 0)';

function setup(
  props: {
    swipeToClose?: boolean;
    onClose?: () => void;
    /** The owner ignores onClose (e.g. it asks "discard changes?" first). */
    keepOpen?: boolean;
  } = {},
) {
  const onClose = props.onClose ?? vi.fn();
  function Harness() {
    const [open, setOpen] = useState(true);
    return (
      <GlassSheet
        open={open}
        onClose={() => {
          onClose();
          if (!props.keepOpen) setOpen(false);
        }}
        title="Java Jazz"
        eyebrow="About event"
        closeLabel="Tutup"
        swipeToClose={props.swipeToClose}
      >
        <p>Body text</p>
      </GlassSheet>
    );
  }
  const utils = render(<Harness />);
  const dialog = utils.container.querySelector('dialog')!;
  vi.spyOn(dialog, 'getBoundingClientRect').mockReturnValue({
    height: SHEET_HEIGHT,
    top: 0,
    left: 0,
    right: 375,
    bottom: SHEET_HEIGHT,
    width: 375,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });
  return { ...utils, dialog, onClose };
}

/** One finger at y on `target`. */
const finger = (target: Element, y: number, identifier = 0) => ({
  clientX: 100,
  clientY: y,
  identifier,
  target,
});

/** A pointer event past the sheet's edge. jsdom drops the coordinates of a PointerEvent. */
const pointOutside = (target: Element, type: 'pointerdown' | 'pointerup') =>
  fireEvent(target, new MouseEvent(type, { bubbles: true, clientX: 500, clientY: 10 }));

const press = (target: Element) => {
  pointOutside(target, 'pointerdown');
  pointOutside(target, 'pointerup');
};

/** What the browser does on Esc or light dismiss: it closes the dialog unless cancelled. */
function requestClose(dialog: Element) {
  const goesOn = fireEvent(dialog, new Event('cancel', { cancelable: true }));
  if (goesOn) fireEvent(dialog, new Event('close'));
}

/** Drag with one finger from y0 to y1 on `target`, in `steps` moves `msPerStep` apart. */
function swipe(target: Element, y0: number, y1: number, steps = 5, msPerStep = 40) {
  fireEvent.touchStart(target, { touches: [finger(target, y0)] });
  for (let i = 1; i <= steps; i++) {
    vi.advanceTimersByTime(msPerStep);
    fireEvent.touchMove(target, { touches: [finger(target, y0 + ((y1 - y0) * i) / steps)] });
  }
  fireEvent.touchEnd(target, { touches: [] });
}

/** A touchmove of the first finger to y on `target`, cancelable unless said otherwise. */
const touchMoveEvent = (target: Element, y: number, cancelable = true) =>
  createEvent.touchMove(target, { touches: [finger(target, y)], cancelable });

/** Moves the finger to y on `target`; returns whether the hook cancelled the move. */
function touchMove(target: Element, y: number) {
  const event = touchMoveEvent(target, y);
  fireEvent(target, event);
  return event.defaultPrevented;
}

/** jsdom has no layout: give the body its scroll size and position. */
function layOutBody({
  scrollHeight,
  clientHeight,
  scrollTop = 0,
}: {
  scrollHeight: number;
  clientHeight: number;
  scrollTop?: number;
}) {
  const body = screen.getByText('Body text').parentElement!;
  Object.defineProperties(body, {
    scrollHeight: { configurable: true, value: scrollHeight },
    clientHeight: { configurable: true, value: clientHeight },
    scrollTop: { configurable: true, writable: true, value: scrollTop },
  });
}

/** Records every change to `data-closing` on `el`; call the result to stop and read them. */
function recordClosingChanges(el: Element) {
  const records: MutationRecord[] = [];
  const observer = new MutationObserver((batch) => records.push(...batch));
  observer.observe(el, { attributeFilter: ['data-closing'] });
  return () => {
    records.push(...observer.takeRecords());
    observer.disconnect();
    return records;
  };
}

const reduceMotion = () =>
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({ matches: true, media: query })),
  );

describe('GlassSheet', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('is a labelled modal dialog with the title and content', () => {
    const { dialog } = setup();
    expect(dialog).toHaveAttribute('open');
    expect(dialog).toHaveAttribute('aria-labelledby');
    expect(screen.getByRole('heading', { name: 'Java Jazz' }).id).toBe(
      dialog.getAttribute('aria-labelledby'),
    );
    expect(screen.getByText('Body text')).toBeTruthy();
  });

  it('focuses the dialog itself on open, not the close button', () => {
    const { dialog } = setup();
    expect(document.activeElement).toBe(dialog);
  });

  it('closes on a press on the backdrop, not on one in a menu that reaches past its edge', () => {
    const { dialog, onClose } = setup();
    vi.advanceTimersByTime(1000);

    press(screen.getByText('Body text'));
    expect(onClose).not.toHaveBeenCalled();

    press(dialog);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('stays open when the second click of a double click on the opener lands outside', () => {
    const { dialog, onClose } = setup();

    pointOutside(dialog, 'pointerdown');
    requestClose(dialog);
    expect(onClose).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1000);
    pointOutside(dialog, 'pointerdown');
    requestClose(dialog);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('closes on Esc, also just after it opens', () => {
    const { dialog, onClose } = setup();

    requestClose(dialog);

    expect(onClose).toHaveBeenCalledOnce();
  });

  it('closes on the first Esc after a press outside that did not ask it to close', () => {
    const { dialog, onClose } = setup();
    pointOutside(dialog, 'pointerdown');

    fireEvent.keyDown(dialog, { key: 'Escape' });
    requestClose(dialog);

    expect(onClose).toHaveBeenCalledOnce();
  });

  it('ignores a press outside just after it opens where light dismiss is not native', () => {
    const { dialog, onClose } = setup();

    press(dialog);
    expect(onClose).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1000);
    press(dialog);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('closes from the close button, named by closeLabel', () => {
    const { dialog, onClose } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(dialog).not.toHaveAttribute('open');
  });

  it('closes when pulled down past a quarter of its height', () => {
    const { dialog, onClose } = setup();
    swipe(screen.getByText('Java Jazz'), 100, 100 + SHEET_HEIGHT / 2, 5, 60);
    expect(onClose).not.toHaveBeenCalled(); // still sliding away
    act(() => vi.advanceTimersByTime(SLIDE_AWAY_MS));
    expect(onClose).toHaveBeenCalledTimes(1);
    // It closes as it is, off-screen: its styles are only cleared when it next opens.
    expect(dialog).not.toHaveAttribute('open');
    expect(dialog.style.transform).toBe(OFF_SCREEN);
    expect(dialog.style.animation).toBe('none');
  });

  it('leaves the sheet untouched in the frame it closes, and tidies up after', () => {
    const { dialog } = setup();
    swipe(screen.getByText('Java Jazz'), 100, 150, 5, 120); // short pull: settling back
    const settling = dialog.style.transition;
    expect(settling).toContain('transform');

    fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));

    expect(dialog).not.toHaveAttribute('open');
    expect(dialog.style.transition).toBe(settling);
    expect(dialog.style.animation).toBe('none');
    act(() => vi.advanceTimersByTime(SLIDE_AWAY_MS));
    expect(dialog.style.transition).toBe('');
    expect(dialog.style.animation).toBe('');
  });

  it('opens clean again after a swipe-close', () => {
    function Reopenable() {
      const [open, setOpen] = useState(true);
      return (
        <>
          <button onClick={() => setOpen(true)}>Open</button>
          <GlassSheet open={open} onClose={() => setOpen(false)} title="Java Jazz">
            <p>Body text</p>
          </GlassSheet>
        </>
      );
    }
    const { container } = render(<Reopenable />);
    const dialog = container.querySelector('dialog')!;
    vi.spyOn(dialog, 'getBoundingClientRect').mockReturnValue({
      height: SHEET_HEIGHT,
    } as DOMRect);
    swipe(screen.getByText('Java Jazz'), 100, 100 + SHEET_HEIGHT / 2, 5, 60);
    act(() => vi.advanceTimersByTime(SLIDE_AWAY_MS));
    expect(dialog).not.toHaveAttribute('open');

    fireEvent.click(screen.getByText('Open'));

    expect(dialog).toHaveAttribute('open');
    expect(dialog.style.transform).toBe('');
    expect(dialog.style.animation).toBe('');
  });

  it('stays off-screen until the close is committed, so it never flashes at rest', () => {
    let transformAtClose: string | undefined;
    const { dialog } = setup({
      onClose: () => {
        transformAtClose = document.querySelector('dialog')!.style.transform;
      },
    });
    swipe(screen.getByText('Java Jazz'), 100, 100 + SHEET_HEIGHT / 2, 5, 60);
    let beforeCommit: { transform: string; open: boolean } | undefined;
    act(() => {
      vi.advanceTimersByTime(SLIDE_AWAY_MS);
      // onClose has run, but React only commits the close when act exits: the frame where
      // a reset transform would show the sheet at rest.
      beforeCommit = { transform: dialog.style.transform, open: dialog.hasAttribute('open') };
    });
    expect(transformAtClose).toBe(OFF_SCREEN);
    expect(beforeCommit).toEqual({ transform: OFF_SCREEN, open: true });
    expect(dialog).not.toHaveAttribute('open');
    // Closed where it was: nothing about the sheet changes in the frame it closes.
    expect(dialog.style.transform).toBe(OFF_SCREEN);
  });

  it('comes back when the owner does not close it, and can be dragged again', () => {
    const { dialog, onClose } = setup({ keepOpen: true });
    swipe(screen.getByText('Java Jazz'), 100, 100 + SHEET_HEIGHT / 2, 5, 60);
    act(() => vi.advanceTimersByTime(SLIDE_AWAY_MS));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(dialog).toHaveAttribute('open');
    expect(dialog.style.transform).toBe(OFF_SCREEN); // waiting for the owner

    act(() => vi.advanceTimersByTime(REOPEN_AFTER_MS + SETTLE_MS));
    expect(dialog).toHaveAttribute('open');
    expect(dialog.style.transform).toBe('');
    expect(dialog.style.transition).toBe('');
    expect(dialog).not.toHaveAttribute('data-dragging');

    swipe(screen.getByText('Java Jazz'), 100, 100 + SHEET_HEIGHT / 2, 5, 60);
    act(() => vi.advanceTimersByTime(SLIDE_AWAY_MS));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('still closes when tapped while sliding away', () => {
    const { dialog, onClose } = setup();
    const title = screen.getByText('Java Jazz');
    swipe(title, 100, 100 + SHEET_HEIGHT / 2, 5, 60);
    vi.advanceTimersByTime(SLIDE_AWAY_MS / 2);
    fireEvent.touchStart(title, { touches: [{ clientX: 100, clientY: 300, identifier: 0 }] });
    fireEvent.touchEnd(title, { touches: [] });
    act(() => vi.advanceTimersByTime(SLIDE_AWAY_MS / 2));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(dialog).not.toHaveAttribute('open');
  });

  it('marks the sheet data-closing on release, before onClose, so the backdrop fades first', () => {
    const { dialog, onClose } = setup();

    swipe(screen.getByText('Java Jazz'), 100, 100 + SHEET_HEIGHT / 2, 5, 60);

    expect(dialog).toHaveAttribute('data-closing', '');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps data-closing in the frame the owner closes it, and drops it with the tidy-up', () => {
    const { dialog } = setup();
    swipe(screen.getByText('Java Jazz'), 100, 100 + SHEET_HEIGHT / 2, 5, 60);

    act(() => vi.advanceTimersByTime(SLIDE_AWAY_MS)); // onClose, then open={false} commits

    expect(dialog).not.toHaveAttribute('open');
    expect(dialog).toHaveAttribute('data-closing');
    act(() => vi.advanceTimersByTime(SLIDE_AWAY_MS));
    expect(dialog).not.toHaveAttribute('data-closing');
    expect(dialog.style.transform).toBe('');
  });

  it('drops data-closing as soon as the sheet starts to come back', () => {
    const { dialog } = setup({ keepOpen: true });
    swipe(screen.getByText('Java Jazz'), 100, 100 + SHEET_HEIGHT / 2, 5, 60);
    act(() => vi.advanceTimersByTime(SLIDE_AWAY_MS));
    expect(dialog).toHaveAttribute('data-closing'); // waiting for the owner

    act(() => vi.advanceTimersByTime(REOPEN_AFTER_MS));

    expect(dialog).not.toHaveAttribute('data-closing');
    expect(dialog.style.transition).toContain('transform'); // still sliding back
  });

  it('never marks the sheet data-closing for a short pull that settles back', () => {
    const { dialog } = setup();
    const closingChanges = recordClosingChanges(dialog);

    swipe(screen.getByText('Java Jazz'), 100, 150, 5, 120);
    act(() => vi.advanceTimersByTime(SLIDE_AWAY_MS));

    expect(closingChanges()).toEqual([]);
    expect(dialog).not.toHaveAttribute('data-closing');
  });

  it('with reduced motion, hides the sheet at once but closes only after SLIDE_AWAY_MS', () => {
    reduceMotion();
    try {
      let atClose: { transform: string; closing: boolean } | undefined;
      const onClose = vi.fn(() => {
        const sheet = document.querySelector('dialog')!;
        atClose = { transform: sheet.style.transform, closing: sheet.hasAttribute('data-closing') };
      });
      const { dialog } = setup({ onClose });

      act(() => swipe(screen.getByText('Java Jazz'), 100, 100 + SHEET_HEIGHT / 2, 5, 60));

      // No slide, but no close in the frame the backdrop changes either.
      expect(onClose).not.toHaveBeenCalled();
      expect(dialog.style.transition).toBe('none');
      expect(dialog.style.transform).toBe(OFF_SCREEN);
      expect(dialog).toHaveAttribute('data-closing');
      act(() => vi.advanceTimersByTime(SLIDE_AWAY_MS - 1));
      expect(onClose).not.toHaveBeenCalled();
      act(() => vi.advanceTimersByTime(1));
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(atClose).toEqual({ transform: OFF_SCREEN, closing: true });
      expect(dialog).not.toHaveAttribute('open');
      expect(dialog.style.transform).toBe(OFF_SCREEN); // closed where it was, no jump back
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('with reduced motion, snaps back when the owner does not close it', () => {
    reduceMotion();
    try {
      const { dialog, onClose } = setup({ keepOpen: true });
      act(() => swipe(screen.getByText('Java Jazz'), 100, 100 + SHEET_HEIGHT / 2, 5, 60));
      act(() => vi.advanceTimersByTime(SLIDE_AWAY_MS));
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(dialog.style.transform).toBe(OFF_SCREEN); // hidden, waiting for the owner
      expect(dialog).toHaveAttribute('data-closing');

      act(() => vi.advanceTimersByTime(REOPEN_AFTER_MS));

      expect(dialog).toHaveAttribute('open');
      expect(dialog.style.transform).toBe('');
      expect(dialog.style.transition).toBe('');
      expect(dialog).not.toHaveAttribute('data-closing');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('settles back after a short, slow pull', () => {
    const { dialog, onClose } = setup();
    swipe(screen.getByText('Java Jazz'), 100, 150, 5, 120);
    act(() => vi.advanceTimersByTime(SLIDE_AWAY_MS));
    expect(onClose).not.toHaveBeenCalled();
    expect(dialog).toHaveAttribute('open');
    expect(dialog.style.transform).toBe('');
    // The open animation stays off, or it would replay now that the drag is over.
    expect(dialog.style.animation).toBe('none');
  });

  it('closes on a quick downward flick', () => {
    const { onClose } = setup();
    swipe(screen.getByText('Java Jazz'), 100, 160, 3, 10);
    act(() => vi.advanceTimersByTime(SLIDE_AWAY_MS));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('lets the body scroll instead of dragging when it is not at the top', () => {
    const { onClose } = setup();
    const body = screen.getByText('Body text').parentElement!;
    body.scrollTop = 50;
    swipe(screen.getByText('Body text'), 100, 100 + SHEET_HEIGHT, 5, 60);
    act(() => vi.advanceTimersByTime(SLIDE_AWAY_MS));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('drags from the body when it is scrolled to the top', () => {
    const { onClose } = setup();
    swipe(screen.getByText('Body text'), 100, 100 + SHEET_HEIGHT / 2, 5, 60);
    act(() => vi.advanceTimersByTime(SLIDE_AWAY_MS));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('ignores an upward drag', () => {
    const { onClose } = setup();
    swipe(screen.getByText('Java Jazz'), 300, 0, 5, 10);
    act(() => vi.advanceTimersByTime(SLIDE_AWAY_MS));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('does not start a drag on the close button', () => {
    const { dialog } = setup();
    const button = screen.getByRole('button', { name: 'Tutup' });
    fireEvent.touchStart(button, { touches: [{ clientX: 0, clientY: 0, identifier: 0 }] });
    fireEvent.touchMove(button, { touches: [{ clientX: 0, clientY: 200, identifier: 0 }] });
    expect(dialog.style.transform).toBe('');
  });

  it('does not drag when swipeToClose is off, and shows no grabber', () => {
    const { container, onClose } = setup({ swipeToClose: false });
    expect(container.querySelector('.glass-dialog-grabber')).toBeNull();
    swipe(screen.getByText('Java Jazz'), 100, 100 + SHEET_HEIGHT, 5, 60);
    act(() => vi.advanceTimersByTime(SLIDE_AWAY_MS));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('does not drag outside sheet mode (a mouse-driven window)', () => {
    const matchMedia = vi.fn((query: string) => ({
      matches: query !== GLASS_SHEET_MEDIA,
      media: query,
    }));
    vi.stubGlobal('matchMedia', matchMedia);
    try {
      const { onClose } = setup();
      swipe(screen.getByText('Java Jazz'), 100, 100 + SHEET_HEIGHT, 5, 60);
      act(() => vi.advanceTimersByTime(SLIDE_AWAY_MS));
      expect(matchMedia).toHaveBeenCalledWith(GLASS_SHEET_MEDIA);
      expect(onClose).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('drags in sheet mode (a phone or touch tablet)', () => {
    const matchMedia = vi.fn((query: string) => ({
      matches: query === GLASS_SHEET_MEDIA,
      media: query,
    }));
    vi.stubGlobal('matchMedia', matchMedia);
    try {
      const { onClose } = setup();
      swipe(screen.getByText('Java Jazz'), 100, 100 + SHEET_HEIGHT / 2, 5, 60);
      act(() => vi.advanceTimersByTime(SLIDE_AWAY_MS));
      expect(onClose).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  // iOS Safari decides at the first touchmove whether the page behind the dialog pans.
  describe('keeping the page behind still', () => {
    const Y = 300; // where the finger goes down
    const SMALL = DRAG_SLOP_PX / 2; // still within the slop
    const FAR = DRAG_SLOP_PX * 3; // past the slop

    it('cancels the first small downward move on the header', () => {
      setup();
      const header = screen.getByText('Java Jazz');
      fireEvent.touchStart(header, { touches: [finger(header, Y)] });

      const cancelled = touchMove(header, Y + SMALL);

      expect(cancelled).toBe(true);
    });

    it('cancels upward moves on the header, also once they are past the slop', () => {
      const { dialog } = setup();
      const header = screen.getByText('Java Jazz');
      fireEvent.touchStart(header, { touches: [finger(header, Y)] });

      const cancelled = [Y - SMALL, Y - FAR, Y - 2 * FAR].map((y) => touchMove(header, y));

      expect(cancelled).toEqual([true, true, true]);
      expect(dialog).not.toHaveAttribute('data-dragging'); // not a drag, still held
    });

    it('cancels a small first pull down in the body at the top, even with more to read', () => {
      setup();
      layOutBody({ scrollHeight: 1000, clientHeight: 300 });
      const text = screen.getByText('Body text');
      fireEvent.touchStart(text, { touches: [finger(text, Y)] });

      const cancelled = touchMove(text, Y + SMALL);

      expect(cancelled).toBe(true);
    });

    it('lets the body scroll natively from the top when there is more to read', () => {
      setup();
      layOutBody({ scrollHeight: 1000, clientHeight: 300 });
      const text = screen.getByText('Body text');
      fireEvent.touchStart(text, { touches: [finger(text, Y)] });

      const cancelled = [Y - SMALL, Y - FAR, Y - 2 * FAR].map((y) => touchMove(text, y));

      expect(cancelled).toEqual([false, false, false]);
    });

    it('cancels every upward move, from the first, in a body with nothing to scroll', () => {
      setup();
      layOutBody({ scrollHeight: 300, clientHeight: 300 });
      const text = screen.getByText('Body text');
      fireEvent.touchStart(text, { touches: [finger(text, Y)] });

      const cancelled = [Y - SMALL, Y - FAR, Y - 2 * FAR].map((y) => touchMove(text, y));

      expect(cancelled).toEqual([true, true, true]);
    });

    it('leaves every move to the browser in a body scrolled down', () => {
      setup();
      layOutBody({ scrollHeight: 1000, clientHeight: 300, scrollTop: 50 });
      const text = screen.getByText('Body text');
      fireEvent.touchStart(text, { touches: [finger(text, Y)] });

      const cancelled = [Y + SMALL, Y + FAR, Y - FAR].map((y) => touchMove(text, y));

      expect(cancelled).toEqual([false, false, false]);
    });

    it('never cancels a touch that starts on a button', () => {
      setup();
      const button = screen.getByRole('button', { name: 'Tutup' });
      fireEvent.touchStart(button, { touches: [finger(button, Y)] });

      const cancelled = [Y + SMALL, Y + FAR, Y - FAR].map((y) => touchMove(button, y));

      expect(cancelled).toEqual([false, false, false]);
    });

    it('never cancels a two-finger touch', () => {
      setup();
      const header = screen.getByText('Java Jazz');
      fireEvent.touchStart(header, { touches: [finger(header, Y)] });
      fireEvent.touchStart(header, { touches: [finger(header, Y), finger(header, Y + 100, 1)] });
      const pinch = createEvent.touchMove(header, {
        touches: [finger(header, Y + SMALL), finger(header, Y + 100 + FAR, 1)],
      });

      fireEvent(header, pinch);

      expect(pinch.defaultPrevented).toBe(false);
    });

    it('does not try to cancel a non-cancelable move', () => {
      setup();
      const header = screen.getByText('Java Jazz');
      fireEvent.touchStart(header, { touches: [finger(header, Y)] });
      const moves = [Y + SMALL, Y + FAR].map((y) => touchMoveEvent(header, y, false));
      const preventDefaults = moves.map((event) => vi.spyOn(event, 'preventDefault'));

      for (const event of moves) expect(() => fireEvent(header, event)).not.toThrow();

      for (const spy of preventDefaults) expect(spy).not.toHaveBeenCalled();
      expect(moves.map((event) => event.defaultPrevented)).toEqual([false, false]);
    });
  });
});
