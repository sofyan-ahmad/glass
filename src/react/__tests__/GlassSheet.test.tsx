import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { GlassSheet } from '../GlassSheet';
import { REOPEN_AFTER_MS, SETTLE_MS, SLIDE_AWAY_MS } from '../swipe';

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

/** Drag with one finger from y0 to y1 on `target`, in `steps` moves `msPerStep` apart. */
function swipe(target: Element, y0: number, y1: number, steps = 5, msPerStep = 40) {
  const touch = (y: number) => ({ clientX: 100, clientY: y, identifier: 0, target });
  fireEvent.touchStart(target, { touches: [touch(y0)] });
  for (let i = 1; i <= steps; i++) {
    vi.advanceTimersByTime(msPerStep);
    fireEvent.touchMove(target, { touches: [touch(y0 + ((y1 - y0) * i) / steps)] });
  }
  fireEvent.touchEnd(target, { touches: [] });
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

  it('only drags in the bottom-sheet layout', () => {
    const matchMedia = vi.fn((query: string) => ({
      matches: !query.includes('max-width'),
      media: query,
    }));
    vi.stubGlobal('matchMedia', matchMedia);
    try {
      const { onClose } = setup();
      swipe(screen.getByText('Java Jazz'), 100, 100 + SHEET_HEIGHT, 5, 60);
      act(() => vi.advanceTimersByTime(SLIDE_AWAY_MS));
      expect(onClose).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
