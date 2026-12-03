import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { GlassToasts, dismissToast, toast, type GlassToastId } from '../GlassToast';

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
    let first: GlassToastId = 0;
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

  it('puts a success toast in the status region, in green, and removes it after 5 seconds', () => {
    render(<GlassToasts />);
    act(() => {
      toast.success('Saved');
    });
    const item = within(screen.getByRole('status')).getByText('Saved').closest('.glass-toast');
    expect(item).toHaveClass('glass-toast-success');

    act(() => vi.advanceTimersByTime(4999));
    expect(screen.getByText('Saved')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));

    expect(screen.queryByText('Saved')).toBeNull();
  });

  it('puts toast.error in the alert region and keeps it, with a dismiss button', () => {
    render(<GlassToasts />);
    act(() => {
      toast.error('Upload failed');
    });

    act(() => vi.advanceTimersByTime(60_000));

    const item = within(screen.getByRole('alert'))
      .getByText('Upload failed')
      .closest('.glass-toast');
    expect(item).toHaveClass('glass-toast-danger');
    expect(screen.getByRole('button', { name: 'Dismiss' })).toBeInTheDocument();
  });

  it('shows toast.loading with a hidden spinner, in the status region, until it is dismissed', () => {
    render(<GlassToasts />);
    act(() => {
      toast.loading('Uploading…');
    });

    act(() => vi.advanceTimersByTime(60_000));

    const item = within(screen.getByRole('status'))
      .getByText('Uploading…')
      .closest('.glass-toast')!;
    expect(item.querySelector('.glass-toast-spinner')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('button', { name: 'Dismiss' })).toBeInTheDocument();
  });

  it('never marks a loading toast or its region aria-busy', () => {
    render(<GlassToasts />);

    act(() => {
      toast.loading('Uploading…');
    });

    expect(document.querySelector('[aria-busy]')).toBeNull();
  });

  it('shows no spinner on a toast that is not busy', () => {
    render(<GlassToasts />);

    act(() => {
      toast('Saved');
      toast.success('Done');
      toast.error('Failed');
    });

    expect(document.querySelector('.glass-toast-spinner')).toBeNull();
  });

  it('removes a loading toast after a duration it is given', () => {
    render(<GlassToasts />);
    act(() => {
      toast.loading('Syncing…', { duration: 3000 });
    });

    act(() => vi.advanceTimersByTime(2999));
    expect(screen.getByText('Syncing…')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));

    expect(screen.queryByText('Syncing…')).toBeNull();
  });

  it('replaces the toast with the same id in its place in the stack', () => {
    render(<GlassToasts />);
    act(() => {
      toast('one', { duration: Infinity });
      toast.loading('Uploading…', { id: 'upload' });
      toast('three', { duration: Infinity });
    });

    act(() => {
      toast.success('Uploaded', { id: 'upload' });
    });

    expect(messages()).toEqual(['one', 'Uploaded', 'three']);
    expect(document.querySelector('.glass-toast-spinner')).toBeNull();
  });

  it('reads a replaced toast again: it enters its live region as a new node', () => {
    render(<GlassToasts />);
    act(() => {
      toast.loading('Uploading…', { id: 'upload' });
    });
    const before = screen.getByText('Uploading…').closest('.glass-toast')!;

    act(() => {
      toast.loading('Uploading… 50%', { id: 'upload' });
    });

    const after = within(screen.getByRole('status')).getByText('Uploading… 50%');
    expect(after.closest('.glass-toast')).not.toBe(before);
    expect(before.isConnected).toBe(false);
  });

  it('moves a replaced toast to the alert region when it becomes an error', () => {
    render(<GlassToasts />);
    act(() => {
      toast.loading('Uploading…', { id: 'upload' });
    });

    act(() => {
      toast.error('Upload failed', { id: 'upload' });
    });

    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(within(screen.getByRole('alert')).getByText('Upload failed')).toBeInTheDocument();
    expect(messages()).toEqual(['Upload failed']);
  });

  it('removes a loading toast replaced by a success toast 5 seconds after the replacement', () => {
    render(<GlassToasts />);
    act(() => {
      toast.loading('Uploading…', { id: 'upload' });
    });
    act(() => vi.advanceTimersByTime(60_000));

    act(() => {
      toast.success('Uploaded', { id: 'upload' });
    });

    act(() => vi.advanceTimersByTime(4999));
    expect(screen.getByText('Uploaded')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByText('Uploaded')).toBeNull();
  });

  it('starts the clock over from the new duration when a toast is replaced', () => {
    render(<GlassToasts />);
    act(() => {
      toast('Saving…', { id: 'save', duration: 1000 });
    });
    act(() => vi.advanceTimersByTime(800));

    act(() => {
      toast.success('Saved', { id: 'save' });
    });

    act(() => vi.advanceTimersByTime(4999));
    expect(screen.getByText('Saved')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByText('Saved')).toBeNull();
  });

  it('shows a new toast for an id that is not showing, which toast.dismiss(id) removes', () => {
    render(<GlassToasts />);
    let id: GlassToastId = 0;
    act(() => {
      id = toast.loading('Uploading…', { id: 'upload' });
    });
    expect(id).toBe('upload');
    expect(messages()).toEqual(['Uploading…']);

    act(() => toast.dismiss('upload'));

    expect(messages()).toEqual([]);
  });

  it('never gives a new toast an id that a showing toast already has', () => {
    render(<GlassToasts />);
    let auto: GlassToastId = 0;
    let next: GlassToastId = 0;

    act(() => {
      auto = toast('auto', { duration: Infinity });
      toast('mine', { id: (auto as number) + 1, duration: Infinity });
      next = toast('next', { duration: Infinity });
    });

    expect(next).not.toBe((auto as number) + 1);
    expect(messages()).toEqual(['auto', 'mine', 'next']);
  });

  it('lets the tone or busy state a shorthand implies win over the options passed', () => {
    render(<GlassToasts />);

    act(() => {
      toast.success('Saved', { tone: 'danger' });
      toast.error('Failed', { tone: 'neutral' });
      toast.loading('Loading…', { busy: false });
    });

    const saved = within(screen.getByRole('status')).getByText('Saved').closest('.glass-toast');
    expect(saved).toHaveClass('glass-toast-success');
    expect(within(screen.getByRole('alert')).getByText('Failed')).toBeInTheDocument();
    const loading = screen.getByText('Loading…').closest('.glass-toast')!;
    expect(loading.querySelector('.glass-toast-spinner')).not.toBeNull();
  });

  it('pushes out a loading or success toast before an error when over the limit', () => {
    render(<GlassToasts />);

    act(() => {
      toast.error('failed');
      toast.loading('loading');
      toast.success('saved', { duration: Infinity });
      toast('news', { duration: Infinity });
    });

    expect(messages()).toEqual(expect.arrayContaining(['failed', 'saved', 'news']));
    expect(messages()).not.toContain('loading');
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
