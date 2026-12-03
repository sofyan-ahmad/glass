import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { GlassToasts, dismissToast, toast } from '../GlassToast';

/** The messages on screen, top to bottom. */
const messages = () =>
  Array.from(document.querySelectorAll('.glass-toast-message'), (el) => el.textContent);

describe('GlassToasts', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  });
  afterEach(() => {
    // The store lives in the module: empty it so no test sees another's toasts.
    act(() => dismissToast());
    vi.useRealTimers();
  });

  it('has both live regions in the page before any toast arrives', () => {
    render(<GlassToasts />);

    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(screen.getByRole('alert')).toBeEmptyDOMElement();
  });

  it('renders into document.body, not where it is mounted', () => {
    const { container } = render(<GlassToasts />);

    expect(container).toBeEmptyDOMElement();
    expect(document.body.querySelector(':scope > .glass-toasts')).not.toBeNull();
  });

  it('renders nothing on the server', () => {
    act(() => {
      toast('Saved');
    });

    expect(renderToString(<GlassToasts />)).toBe('');
  });

  it('puts neutral toasts in the status region and danger toasts in the alert region', () => {
    render(<GlassToasts />);

    act(() => {
      toast('Saved');
      toast('Upload failed', { tone: 'danger' });
    });

    expect(within(screen.getByRole('status')).getByText('Saved')).toBeInTheDocument();
    expect(within(screen.getByRole('alert')).getByText('Upload failed')).toBeInTheDocument();
  });

  it('reads each new toast on its own, not with the ones already showing', () => {
    render(<GlassToasts />);

    expect(screen.getByRole('status')).toHaveAttribute('aria-atomic', 'false');
    expect(screen.getByRole('alert')).toHaveAttribute('aria-atomic', 'false');
  });

  it('never moves focus', () => {
    render(
      <>
        <button type="button">Keep me</button>
        <GlassToasts />
      </>,
    );
    screen.getByRole('button', { name: 'Keep me' }).focus();

    act(() => {
      toast('Saved');
      toast('Failed', { tone: 'danger' });
    });

    expect(screen.getByRole('button', { name: 'Keep me' })).toHaveFocus();
  });

  it('removes a neutral toast after 5 seconds by default', () => {
    render(<GlassToasts />);
    act(() => {
      toast('Saved');
    });

    act(() => vi.advanceTimersByTime(4999));
    expect(screen.getByText('Saved')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));

    expect(screen.queryByText('Saved')).toBeNull();
  });

  it('removes a neutral toast after its own duration', () => {
    render(<GlassToasts />);
    act(() => {
      toast('Copied', { duration: 1000 });
    });

    act(() => vi.advanceTimersByTime(1000));

    expect(screen.queryByText('Copied')).toBeNull();
  });

  it('shows no dismiss button on a toast that leaves by itself', () => {
    render(<GlassToasts />);

    act(() => {
      toast('Saved');
    });

    expect(screen.queryByRole('button')).toBeNull();
  });

  it.each([Infinity, 0])('keeps a neutral toast with duration %s, with a dismiss button', (d) => {
    render(<GlassToasts />);
    act(() => {
      toast('Connecting…', { duration: d });
    });

    act(() => vi.advanceTimersByTime(60_000));

    expect(screen.getByText('Connecting…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dismiss' })).toBeInTheDocument();
  });

  it('keeps a danger toast, whatever its duration, until its dismiss button is pressed', () => {
    render(<GlassToasts dismissLabel="Tutup" />);
    act(() => {
      toast('Upload failed', { tone: 'danger', duration: 1000 });
    });
    act(() => vi.advanceTimersByTime(60_000));
    expect(screen.getByText('Upload failed')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));

    expect(screen.queryByText('Upload failed')).toBeNull();
  });

  it('pauses while hovered, then finishes the time that was left', () => {
    render(<GlassToasts />);
    act(() => {
      toast('Saved', { duration: 1000 });
    });
    act(() => vi.advanceTimersByTime(600));
    const item = screen.getByText('Saved').closest('.glass-toast')!;

    fireEvent.mouseEnter(item);
    act(() => vi.advanceTimersByTime(10_000));
    expect(screen.getByText('Saved')).toBeInTheDocument();
    fireEvent.mouseLeave(item);
    act(() => vi.advanceTimersByTime(399));
    expect(screen.getByText('Saved')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));

    expect(screen.queryByText('Saved')).toBeNull();
  });

  it('pauses while focus is inside it', () => {
    render(
      <>
        <button type="button">Elsewhere</button>
        <GlassToasts />
      </>,
    );
    act(() => {
      toast(
        <>
          Message deleted <button type="button">Undo</button>
        </>,
        { duration: 1000 },
      );
    });

    act(() => screen.getByRole('button', { name: 'Undo' }).focus());
    act(() => vi.advanceTimersByTime(10_000));
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument();
    act(() => screen.getByRole('button', { name: 'Elsewhere' }).focus());
    act(() => vi.advanceTimersByTime(1000));

    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });

  it('shows at most three, newest last, dropping the oldest', () => {
    render(<GlassToasts />);

    act(() => {
      for (const n of ['one', 'two', 'three', 'four']) toast(n, { duration: Infinity });
    });

    expect(messages()).toEqual(['two', 'three', 'four']);
  });

  it('keeps an undismissed error when newer toasts go over the limit', () => {
    render(<GlassToasts />);

    act(() => {
      toast('failed', { tone: 'danger' });
      for (const n of ['one', 'two', 'three']) toast(n, { duration: Infinity });
    });

    expect(messages()).toEqual(expect.arrayContaining(['failed', 'two', 'three']));
    expect(messages()).not.toContain('one');
  });

  it('dismisses one toast by the id toast() returned, or all of them without an id', () => {
    render(<GlassToasts />);
    let first = 0;
    act(() => {
      first = toast('one', { duration: Infinity });
      toast('two', { duration: Infinity });
      toast('three', { tone: 'danger' });
    });

    act(() => dismissToast(first));
    expect(messages()).toEqual(['two', 'three']);
    act(() => dismissToast());

    expect(messages()).toEqual([]);
  });

  it('places the stack at the bottom when asked', () => {
    render(<GlassToasts position="bottom" className="app-toasts" />);

    expect(document.querySelector('.glass-toasts')).toHaveClass(
      'glass-toasts',
      'glass-toasts-bottom',
      'app-toasts',
    );
  });
});
