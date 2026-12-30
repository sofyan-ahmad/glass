import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ReactNode } from 'react';
import {
  GlassConfirm,
  useGlassConfirm,
  type GlassConfirmHook,
  type GlassConfirmProps,
} from '../GlassConfirm';

type DisplayProps = Partial<
  Pick<
    GlassConfirmProps,
    'message' | 'tone' | 'confirmDisabled' | 'confirmLabel' | 'cancelLabel' | 'className'
  >
> & { children?: ReactNode };

/** A page with an opener button and a controlled confirm, opened by the test. */
function setup(props: DisplayProps = { message: 'It cannot be undone.' }) {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  function Page() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Delete chat
        </button>
        <GlassConfirm
          open={open}
          onConfirm={() => {
            onConfirm();
            setOpen(false);
          }}
          onCancel={() => {
            onCancel();
            setOpen(false);
          }}
          title="Delete this chat?"
          {...props}
        />
      </>
    );
  }
  const user = userEvent.setup();
  const utils = render(<Page />);
  const dialog = utils.container.querySelector('dialog')!;
  const open = () => fireEvent.click(screen.getByRole('button', { name: 'Delete chat' }));
  return { ...utils, user, dialog, open, onConfirm, onCancel };
}

// Only the clock is faked: it stands still until a test moves it.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['performance'] });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('GlassConfirm', () => {
  it('is a modal alertdialog named by its title and described by its message', () => {
    const { dialog, open } = setup();

    open();

    const alert = screen.getByRole('alertdialog', {
      name: 'Delete this chat?',
      description: 'It cannot be undone.',
    });
    expect(alert).toBe(dialog);
    expect(dialog).toHaveAttribute('open');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
  });

  it('has no aria-describedby without a message', () => {
    const { dialog, open } = setup({});

    open();

    expect(dialog).not.toHaveAttribute('aria-describedby');
  });

  it('renders no content while closed', () => {
    const { dialog } = setup();

    expect(dialog).not.toHaveAttribute('open');
    expect(dialog).toBeEmptyDOMElement();
  });

  it('focuses the confirm button on open', () => {
    const { open } = setup();

    open();

    expect(screen.getByRole('button', { name: 'Confirm' })).toHaveFocus();
  });

  it('focuses Cancel on open when the tone is danger, so Enter does not destroy', () => {
    const { open } = setup({ tone: 'danger', confirmLabel: 'Delete' });

    open();

    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  });

  it('focuses Cancel on open when confirm is disabled', () => {
    const { open } = setup({ confirmDisabled: true });

    open();

    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  });

  it('leaves focus on an element in children that has autoFocus', () => {
    const { open } = setup({
      tone: 'danger',
      children: <input aria-label="Type DELETE" autoFocus />,
    });

    open();

    expect(screen.getByRole('textbox', { name: 'Type DELETE' })).toHaveFocus();
  });

  it('focuses an element in children marked with the autofocus attribute', () => {
    const { open } = setup({
      children: <div dangerouslySetInnerHTML={{ __html: '<input aria-label="Code" autofocus>' }} />,
    });

    open();

    expect(screen.getByRole('textbox', { name: 'Code' })).toHaveFocus();
  });

  it('renders children between the message and the buttons', () => {
    const { dialog, open } = setup({ message: 'Message', children: <p>Details</p> });

    open();

    const text = dialog.textContent ?? '';
    expect(text.indexOf('Message')).toBeLessThan(text.indexOf('Details'));
    expect(text.indexOf('Details')).toBeLessThan(text.indexOf('Cancel'));
  });

  it('calls onConfirm from the confirm button, and closes', async () => {
    const { user, dialog, open, onConfirm, onCancel } = setup({ confirmLabel: 'Delete' });
    open();

    await user.click(screen.getByRole('button', { name: 'Delete' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
    expect(dialog).not.toHaveAttribute('open');
  });

  it('ignores the second click of a double click just after it opens, and stays open', () => {
    const { dialog, open, onConfirm, onCancel } = setup({ confirmLabel: 'Delete' });
    open();

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }), { detail: 2 });

    expect(onConfirm).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
    expect(dialog).toHaveAttribute('open');
  });

  it('calls onConfirm for the second click of a double click later on, e.g. a fast retry', () => {
    const { open, onConfirm } = setup({ confirmLabel: 'Delete' });
    open();
    vi.advanceTimersByTime(1000);

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }), { detail: 2 });

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('calls onConfirm on Enter just after it opens', async () => {
    const { user, open, onConfirm } = setup();
    open();

    await user.keyboard('{Enter}');

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('calls onCancel on Enter just after it opens when the tone is danger', async () => {
    const { user, open, onConfirm, onCancel } = setup({ tone: 'danger' });
    open();

    await user.keyboard('{Enter}');

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('calls onCancel from the cancel button, named by cancelLabel', async () => {
    const { user, open, onConfirm, onCancel } = setup({ cancelLabel: 'Batal' });
    open();

    await user.click(screen.getByRole('button', { name: 'Batal' }));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('ignores the second click of a double click on Cancel just after it opens', () => {
    const { dialog, open, onConfirm, onCancel } = setup();
    open();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }), { detail: 2 });

    expect(onCancel).not.toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
    expect(dialog).toHaveAttribute('open');
  });

  it('calls onCancel for the second click of a double click later on', () => {
    const { open, onCancel } = setup();
    open();
    vi.advanceTimersByTime(1000);

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }), { detail: 2 });

    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('cancels on Esc', async () => {
    const { user, dialog, open, onCancel } = setup();
    open();

    await user.keyboard('{Escape}');

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(dialog).not.toHaveAttribute('open');
  });

  it('answers a close request (the cancel event) with onCancel, leaving the close to `open`', () => {
    const { dialog, open, onCancel } = setup();
    open();
    const request = new Event('cancel', { cancelable: true });

    fireEvent(dialog, request);

    expect(request.defaultPrevented).toBe(true);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('counts a close while still open (e.g. a form with method="dialog") as a cancel', () => {
    const { dialog, open, onCancel } = setup();
    open();

    dialog.removeAttribute('open');
    fireEvent(dialog, new Event('close'));

    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('ignores a stale close event while the dialog is open', () => {
    const { dialog, open, onCancel } = setup();
    open();

    fireEvent(dialog, new Event('close'));

    expect(onCancel).not.toHaveBeenCalled();
  });

  it('does not close on a tap outside: there is no light dismiss', () => {
    const { dialog, open, onCancel } = setup();
    open();

    fireEvent.pointerDown(dialog, { clientX: 1, clientY: 1 });
    fireEvent.pointerUp(dialog, { clientX: 1, clientY: 1 });
    fireEvent.click(dialog, { clientX: 1, clientY: 1 });

    expect(dialog).not.toHaveAttribute('closedby');
    expect(onCancel).not.toHaveBeenCalled();
    expect(dialog).toHaveAttribute('open');
  });

  it('disables the confirm button with confirmDisabled', () => {
    const { open } = setup({ confirmDisabled: true });

    open();

    expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled();
  });

  it('gives the confirm button the danger look when the tone is danger', () => {
    const { open } = setup({ tone: 'danger', confirmLabel: 'Delete' });

    open();

    expect(screen.getByRole('button', { name: 'Delete' })).toHaveClass('glass-btn', 'glass-danger');
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveClass('glass-btn');
  });

  it('gives the confirm button the success look and focuses it when the tone is success', () => {
    const { open } = setup({ tone: 'success', confirmLabel: 'Publish' });

    open();

    const confirm = screen.getByRole('button', { name: 'Publish' });
    expect(confirm).toHaveClass('glass-btn', 'glass-success');
    expect(confirm).not.toHaveClass('glass-tinted');
    expect(confirm).toHaveFocus();
  });
});

describe('useGlassConfirm', () => {
  function setupHook() {
    const hook: { current?: GlassConfirmHook } = {};
    function Page() {
      hook.current = useGlassConfirm();
      return <>{hook.current.dialog}</>;
    }
    const user = userEvent.setup();
    const utils = render(<Page />);
    /** Calls confirm() inside act, so the dialog has opened when it returns. */
    const ask = (options: Parameters<GlassConfirmHook['confirm']>[0]) => {
      let answer!: Promise<boolean>;
      act(() => {
        answer = hook.current!.confirm(options);
      });
      return answer;
    };
    const dialog = utils.container.querySelector('dialog')!;
    return { ...utils, user, ask, dialog };
  }

  it('resolves true when confirmed, and closes', async () => {
    const { user, ask, dialog } = setupHook();
    const answer = ask({ title: 'Leave the group?', confirmLabel: 'Leave' });

    await user.click(screen.getByRole('button', { name: 'Leave' }));

    await expect(answer).resolves.toBe(true);
    expect(dialog).not.toHaveAttribute('open');
  });

  it('does not answer on the second click of a double click just after it opens', async () => {
    const { ask, dialog } = setupHook();
    const settled = vi.fn();
    void ask({ title: 'Leave the group?', confirmLabel: 'Leave' }).then(settled);

    fireEvent.click(screen.getByRole('button', { name: 'Leave' }), { detail: 2 });
    await act(async () => {}); // lets a resolved promise call `settled`

    expect(settled).not.toHaveBeenCalled();
    expect(dialog).toHaveAttribute('open');
  });

  it('does not cancel on the second click of a double click just after it opens', async () => {
    const { ask, dialog } = setupHook();
    const settled = vi.fn();
    void ask({ title: 'Leave the group?' }).then(settled);

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }), { detail: 2 });
    await act(async () => {}); // lets a resolved promise call `settled`

    expect(settled).not.toHaveBeenCalled();
    expect(dialog).toHaveAttribute('open');
  });

  it('resolves false when cancelled', async () => {
    const { user, ask } = setupHook();
    const answer = ask({ title: 'Leave the group?' });

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await expect(answer).resolves.toBe(false);
  });

  it('resolves false on Esc', async () => {
    const { user, ask } = setupHook();
    const answer = ask({ title: 'Leave the group?' });

    await user.keyboard('{Escape}');

    await expect(answer).resolves.toBe(false);
  });

  it('shows the text, tone and details it was given', () => {
    const { ask } = setupHook();

    void ask({
      title: 'Delete 3 files?',
      message: 'They go for everyone.',
      tone: 'danger',
      confirmLabel: 'Delete',
      cancelLabel: 'Keep',
      details: <p>report.pdf</p>,
    });

    expect(
      screen.getByRole('alertdialog', {
        name: 'Delete 3 files?',
        description: 'They go for everyone.',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('report.pdf')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveClass('glass-danger');
    expect(screen.getByRole('button', { name: 'Keep' })).toHaveFocus();
  });

  it('resolves an open question as false when a second one is asked, and shows the second', async () => {
    const { user, ask, dialog } = setupHook();
    const first = ask({ title: 'First?' });

    const second = ask({ title: 'Second?', confirmLabel: 'Yes' });

    await expect(first).resolves.toBe(false);
    expect(dialog).toHaveAttribute('open');
    expect(screen.getByRole('alertdialog', { name: 'Second?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Yes' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Yes' }));
    await expect(second).resolves.toBe(true);
  });

  it('opens the second question when two are asked at once', async () => {
    const hook: { current?: GlassConfirmHook } = {};
    function Page() {
      hook.current = useGlassConfirm();
      return <>{hook.current.dialog}</>;
    }
    render(<Page />);
    let first!: Promise<boolean>;

    act(() => {
      first = hook.current!.confirm({ title: 'First?' });
      void hook.current!.confirm({ title: 'Second?' });
    });

    await expect(first).resolves.toBe(false);
    expect(screen.getByRole('alertdialog', { name: 'Second?' })).toBeInTheDocument();
  });

  it('resolves only once, with the first answer', async () => {
    const { user, ask, dialog } = setupHook();
    const answer = ask({ title: 'Leave the group?' });
    const settled = vi.fn();
    void answer.then(settled);

    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    await answer;

    expect(settled).toHaveBeenCalledTimes(1);
    expect(settled).toHaveBeenCalledWith(true);
  });

  it('resolves a pending question as false when the component unmounts', async () => {
    const { ask, unmount } = setupHook();
    const answer = ask({ title: 'Leave the group?' });

    unmount();

    await expect(answer).resolves.toBe(false);
  });
});
