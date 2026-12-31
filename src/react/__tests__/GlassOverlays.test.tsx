import { act, createEvent, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GlassButton } from '../GlassButton';
import { GlassPopover, useGlassPopover } from '../GlassPopover';
import { GlassTooltip, TOOLTIP_CLOSE_MS, TOOLTIP_OPEN_MS } from '../GlassTooltip';

const tooltip = () => screen.queryByRole('tooltip');
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe('GlassTooltip', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function setup() {
    render(
      <GlassTooltip content="Copy the link">
        <button aria-label="Copy" />
      </GlassTooltip>,
    );
    return screen.getByRole('button', { name: 'Copy' });
  }

  it('describes the element once the pointer has rested on it', () => {
    const button = setup();
    fireEvent.pointerEnter(button, { pointerType: 'mouse' });
    wait(TOOLTIP_OPEN_MS - 1);
    expect(tooltip()).toBeNull();
    wait(1);

    expect(tooltip()).toBeInTheDocument();
    expect(button).toHaveAccessibleDescription('Copy the link');
  });

  it('stays while the pointer moves onto it, and goes once the pointer has left', () => {
    const button = setup();
    fireEvent.pointerEnter(button, { pointerType: 'mouse' });
    wait(TOOLTIP_OPEN_MS);
    fireEvent.pointerLeave(button);
    wait(TOOLTIP_CLOSE_MS - 1);
    fireEvent.pointerEnter(tooltip()!);
    wait(5000);
    expect(tooltip()).toBeInTheDocument();

    fireEvent.pointerLeave(tooltip()!);
    wait(TOOLTIP_CLOSE_MS);
    expect(tooltip()).toBeNull();
  });

  it('hides on Esc, and keeps that Esc from what is around it', () => {
    const button = setup();
    const outer = vi.fn();
    document.body.addEventListener('keydown', outer);
    fireEvent.pointerEnter(button, { pointerType: 'mouse' });
    wait(TOOLTIP_OPEN_MS);

    const notPrevented = fireEvent.keyDown(button, { key: 'Escape' });

    expect(tooltip()).toBeNull();
    expect(notPrevented).toBe(false);
    expect(outer).not.toHaveBeenCalled();
    fireEvent.keyDown(button, { key: 'Escape' });
    expect(outer).toHaveBeenCalledOnce();
    document.body.removeEventListener('keydown', outer);
  });

  it('stays when the pointer leaves but the keyboard focus does not', () => {
    const button = setup();
    act(() => button.focus());
    expect(tooltip()).toBeInTheDocument();
    fireEvent.pointerEnter(button, { pointerType: 'mouse' });
    fireEvent.pointerLeave(button);
    wait(5000);
    expect(tooltip()).toBeInTheDocument();
    act(() => button.blur());
    expect(tooltip()).toBeNull();
  });

  it('does not show for a finger', () => {
    const button = setup();
    // React makes its pointerenter from pointerover. jsdom drops pointerType from the init.
    const over = createEvent.pointerOver(button);
    Object.defineProperty(over, 'pointerType', { value: 'touch' });
    fireEvent(button, over);
    wait(TOOLTIP_OPEN_MS * 2);
    expect(tooltip()).toBeNull();
  });
});

function Filter({ children }: { children?: React.ReactNode }) {
  const popover = useGlassPopover();
  return (
    <>
      <button>Before</button>
      <GlassButton {...popover.trigger}>Filter</GlassButton>
      <button>After</button>
      <GlassPopover {...popover.popover}>
        {children ?? (
          <>
            <button>First</button>
            <button>Last</button>
          </>
        )}
      </GlassPopover>
    </>
  );
}

describe('GlassPopover', () => {
  const trigger = () => screen.getByRole('button', { name: 'Filter' });
  const panel = () => screen.queryByRole('dialog', { name: 'Filter' });

  it('opens with focus on its first control, tied to its trigger', async () => {
    render(<Filter />);
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(trigger());

    expect(panel()).toBeInTheDocument();
    expect(trigger()).toHaveAttribute('aria-expanded', 'true');
    expect(trigger()).toHaveAttribute('aria-controls', panel()!.id);
    expect(screen.getByRole('button', { name: 'First' })).toHaveFocus();
  });

  it('leaves focus to an autoFocus control', async () => {
    render(
      <Filter>
        <button>First</button>
        <input autoFocus aria-label="Name" />
      </Filter>,
    );
    await userEvent.click(trigger());
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus();
  });

  it('counts a radio group as one stop, so Tab from its checked radio closes the panel', async () => {
    render(
      <Filter>
        <input type="radio" name="seat" aria-label="Stalls" defaultChecked />
        <input type="radio" name="seat" aria-label="Balcony" />
      </Filter>,
    );
    await userEvent.click(trigger());
    expect(screen.getByRole('radio', { name: 'Stalls' })).toHaveFocus();
    await userEvent.tab();
    expect(panel()).toBeNull();
  });

  it('focuses the panel itself when nothing in it takes focus', async () => {
    render(<Filter>Only text</Filter>);
    await userEvent.click(trigger());
    expect(panel()).toHaveFocus();
  });

  it('closes on Esc and gives focus back', async () => {
    render(<Filter />);
    await userEvent.click(trigger());
    await userEvent.keyboard('{Escape}');

    expect(panel()).toBeNull();
    expect(trigger()).toHaveFocus();
  });

  it('closes on a press outside, but not on one inside', async () => {
    render(<Filter />);
    await userEvent.click(trigger());
    await userEvent.click(screen.getByRole('button', { name: 'Last' }));
    expect(panel()).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'After' }));
    expect(panel()).toBeNull();
  });

  it('is toggled by its trigger', async () => {
    render(<Filter />);
    await userEvent.click(trigger());
    await userEvent.click(trigger());
    expect(panel()).toBeNull();
  });

  describe('two clicks in a row on its trigger', () => {
    // Only the clock is faked: it stands still until a test moves it.
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['performance'] });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it('stays open on the second click of a double click', () => {
      render(<Filter />);

      fireEvent.click(trigger(), { detail: 1 });
      fireEvent.click(trigger(), { detail: 2 });

      expect(panel()).toBeInTheDocument();
      expect(trigger()).toHaveAttribute('aria-expanded', 'true');
    });

    it('takes focus back from the trigger on a double click, so Esc closes it', () => {
      render(<Filter />);

      fireEvent.click(trigger(), { detail: 1 });
      act(() => trigger().focus()); // as the second press does in a browser
      fireEvent.click(trigger(), { detail: 2 });

      expect(screen.getByRole('button', { name: 'First' })).toHaveFocus();

      fireEvent.keyDown(document.activeElement!, { key: 'Escape' });

      expect(panel()).toBeNull();
      expect(trigger()).toHaveFocus();
    });

    it('takes focus back to the panel itself when nothing in it takes focus', () => {
      render(<Filter>Only text</Filter>);

      fireEvent.click(trigger(), { detail: 1 });
      act(() => trigger().focus());
      fireEvent.click(trigger(), { detail: 2 });

      expect(panel()).toHaveFocus();
    });

    it('closes at once on a second single click', () => {
      render(<Filter />);

      fireEvent.click(trigger(), { detail: 1 });
      fireEvent.click(trigger(), { detail: 1 });

      expect(panel()).toBeNull();
    });

    it('closes on the second click of a double click later on', () => {
      render(<Filter />);
      fireEvent.click(trigger(), { detail: 1 });
      vi.advanceTimersByTime(1000);

      fireEvent.click(trigger(), { detail: 2 });

      expect(panel()).toBeNull();
    });
  });

  it('goes on from the trigger when Tab leaves it, either way', async () => {
    render(<Filter />);
    await userEvent.click(trigger());
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Last' })).toHaveFocus();
    await userEvent.tab();
    expect(panel()).toBeNull();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();

    await userEvent.click(trigger());
    await userEvent.tab({ shift: true });
    expect(panel()).toBeNull();
    expect(trigger()).toHaveFocus();
  });
});
