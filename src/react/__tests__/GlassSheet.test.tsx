import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { GlassSheet } from '../GlassSheet';
import { SETTLE_MS } from '../swipe';

// jsdom has no layout: give the sheet a height so the distance rule can apply.
const SHEET_HEIGHT = 400;

function setup(props: { swipeToClose?: boolean; onClose?: () => void } = {}) {
  const onClose = props.onClose ?? vi.fn();
  function Harness() {
    const [open, setOpen] = useState(true);
    return (
      <GlassSheet
        open={open}
        onClose={() => {
          onClose();
          setOpen(false);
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
    act(() => vi.advanceTimersByTime(SETTLE_MS));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(dialog.style.transform).toBe('');
  });

  it('settles back after a short, slow pull', () => {
    const { dialog, onClose } = setup();
    swipe(screen.getByText('Java Jazz'), 100, 150, 5, 120);
    act(() => vi.advanceTimersByTime(SETTLE_MS));
    expect(onClose).not.toHaveBeenCalled();
    expect(dialog).toHaveAttribute('open');
    expect(dialog.style.transform).toBe('');
  });

  it('closes on a quick downward flick', () => {
    const { onClose } = setup();
    swipe(screen.getByText('Java Jazz'), 100, 160, 3, 10);
    act(() => vi.advanceTimersByTime(SETTLE_MS));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('lets the body scroll instead of dragging when it is not at the top', () => {
    const { onClose } = setup();
    const body = screen.getByText('Body text').parentElement!;
    body.scrollTop = 50;
    swipe(screen.getByText('Body text'), 100, 100 + SHEET_HEIGHT, 5, 60);
    act(() => vi.advanceTimersByTime(SETTLE_MS));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('drags from the body when it is scrolled to the top', () => {
    const { onClose } = setup();
    swipe(screen.getByText('Body text'), 100, 100 + SHEET_HEIGHT / 2, 5, 60);
    act(() => vi.advanceTimersByTime(SETTLE_MS));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('ignores an upward drag', () => {
    const { onClose } = setup();
    swipe(screen.getByText('Java Jazz'), 300, 0, 5, 10);
    act(() => vi.advanceTimersByTime(SETTLE_MS));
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
    act(() => vi.advanceTimersByTime(SETTLE_MS));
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
      act(() => vi.advanceTimersByTime(SETTLE_MS));
      expect(onClose).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
