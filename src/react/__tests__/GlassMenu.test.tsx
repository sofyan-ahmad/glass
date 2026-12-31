import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef, useState } from 'react';
import { renderToString } from 'react-dom/server';
import { GlassButton } from '../GlassButton';
import {
  GlassMenu,
  GlassMenuCheckboxItem,
  GlassMenuItem,
  GlassMenuLabel,
  GlassMenuRadioItem,
  GlassMenuSeparator,
  useGlassMenu,
  type GlassMenuAlign,
  type GlassMenuHook,
} from '../GlassMenu';

const NAMES = ['Copy', 'Cut', 'Paste', 'Delete', 'Duplicate'] as const;

/** Fires a resize after changing the width; restored by the afterEach below. */
const INITIAL_WIDTH = window.innerWidth;
function resizeTo(width: number) {
  window.innerWidth = width;
  fireEvent(window, new Event('resize'));
}
afterEach(() => {
  window.innerWidth = INITIAL_WIDTH;
});
type Name = (typeof NAMES)[number];

/** jsdom has no layout: a box for the trigger, in viewport coordinates. */
const box = (top: number, left: number, width = 100, height = 40) =>
  ({
    top,
    left,
    right: left + width,
    bottom: top + height,
    width,
    height,
    x: left,
    y: top,
    toJSON: () => ({}),
  }) as DOMRect;

/**
 * A page with buttons around a menu trigger, so focus has somewhere to go. The menu holds
 * NAMES as plain items.
 */
function setup({
  disabled = [],
  keepOpen = [],
  align,
  onClose,
}: {
  disabled?: Name[];
  keepOpen?: Name[];
  align?: GlassMenuAlign;
  onClose?: () => void;
} = {}) {
  const onSelect = vi.fn();
  const hook: { current?: GlassMenuHook } = {};
  function Page() {
    const m = useGlassMenu();
    hook.current = m;
    return (
      <>
        <button type="button">Before</button>
        <GlassButton {...m.trigger}>Options</GlassButton>
        <button type="button">After</button>
        <GlassMenu
          {...m.menu}
          align={align}
          onClose={() => {
            onClose?.();
            m.menu.onClose();
          }}
        >
          {NAMES.map((name) => (
            <GlassMenuItem
              key={name}
              disabled={disabled.includes(name)}
              keepOpen={keepOpen.includes(name)}
              onSelect={() => onSelect(name)}
            >
              {name}
            </GlassMenuItem>
          ))}
        </GlassMenu>
      </>
    );
  }
  const user = userEvent.setup();
  const utils = render(<Page />);
  const trigger = screen.getByRole('button', { name: 'Options' });
  const item = (name: string) => screen.getByRole('menuitem', { name });
  const menu = () => screen.queryByRole('menu');
  /** Opens the menu from the keyboard, so focus starts on the first item. */
  const open = async () => {
    trigger.focus();
    await user.keyboard('{Enter}');
  };
  return { ...utils, user, trigger, item, menu, open, onSelect, hook };
}

/** A menu whose owner ignores onClose, so it stays open: shows what happens before a close. */
function setupStubborn() {
  const onClose = vi.fn();
  const onSelect = vi.fn();
  function Page() {
    const m = useGlassMenu();
    return (
      <>
        <GlassButton {...m.trigger}>Options</GlassButton>
        <GlassMenu {...m.menu} onClose={onClose}>
          <GlassMenuItem onSelect={onSelect}>Copy</GlassMenuItem>
        </GlassMenu>
      </>
    );
  }
  const user = userEvent.setup();
  render(<Page />);
  const trigger = screen.getByRole('button', { name: 'Options' });
  const item = (name: string) => screen.getByRole('menuitem', { name });
  const open = () => user.click(trigger);
  return { user, trigger, item, open, onClose, onSelect };
}

/** A view menu: a radio group and a checkbox, with their state. */
function setupChecks({ keepOpen = false } = {}) {
  function Page() {
    const m = useGlassMenu();
    const [sort, setSort] = useState('name');
    const [hidden, setHidden] = useState(false);
    return (
      <>
        <GlassButton {...m.trigger}>View</GlassButton>
        <GlassMenu {...m.menu}>
          <GlassMenuLabel>Sort by</GlassMenuLabel>
          <GlassMenuRadioItem checked={sort === 'name'} onSelect={() => setSort('name')}>
            Name
          </GlassMenuRadioItem>
          <GlassMenuRadioItem checked={sort === 'date'} onSelect={() => setSort('date')}>
            Date
          </GlassMenuRadioItem>
          <GlassMenuSeparator />
          <GlassMenuCheckboxItem
            checked={hidden}
            keepOpen={keepOpen}
            onSelect={() => setHidden((h) => !h)}
          >
            Show hidden
          </GlassMenuCheckboxItem>
        </GlassMenu>
      </>
    );
  }
  const user = userEvent.setup();
  render(<Page />);
  const trigger = screen.getByRole('button', { name: 'View' });
  const radio = (name: string) => screen.getByRole('menuitemradio', { name });
  const checkbox = () => screen.getByRole('menuitemcheckbox', { name: 'Show hidden' });
  const open = async () => {
    trigger.focus();
    await user.keyboard('{Enter}');
  };
  return { user, trigger, radio, checkbox, open, menu: () => screen.queryByRole('menu') };
}

describe('useGlassMenu', () => {
  it('marks the trigger as opening a menu, expanded only while it is open', async () => {
    const { user, trigger, menu } = setup();
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).not.toHaveAttribute('aria-controls');

    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(trigger).toHaveAttribute('aria-controls', menu()!.id);
    await user.click(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).not.toHaveAttribute('aria-controls');
    expect(menu()).toBeNull();
  });

  it('gives the trigger only its own props, so yours go beside them', () => {
    const { hook } = setup();

    expect(Object.keys(hook.current!.trigger).sort()).toEqual([
      'aria-controls',
      'aria-expanded',
      'aria-haspopup',
      'id',
      'onClick',
      'onKeyDown',
      'ref',
    ]);
  });

  it('works on a plain <button>', async () => {
    function Page() {
      const m = useGlassMenu();
      return (
        <>
          <button type="button" {...m.trigger}>
            More
          </button>
          <GlassMenu {...m.menu}>
            <GlassMenuItem>Rename</GlassMenuItem>
          </GlassMenu>
        </>
      );
    }
    const user = userEvent.setup();
    render(<Page />);

    await user.click(screen.getByRole('button', { name: 'More' }));

    expect(screen.getByRole('menu', { name: 'More' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Rename' })).toHaveFocus();
  });

  it('opens on a click and focuses the first item, so the keys work at once', async () => {
    const { user, trigger, item, menu } = setup();

    await user.click(trigger);

    expect(menu()).toBeInTheDocument();
    expect(item('Copy')).toHaveFocus();
  });

  it.each([
    ['Enter', 'Copy', '{Enter}'],
    ['Space', 'Copy', ' '],
    ['Down', 'Copy', '{ArrowDown}'],
    ['Up', 'Duplicate', '{ArrowUp}'],
  ])('opens on %s and focuses %s', async (_, focused, keys) => {
    const { user, trigger, item, onSelect } = setup();
    trigger.focus();

    await user.keyboard(keys);

    expect(item(focused)).toHaveFocus();
    // The keyup of the opening key does not choose the item it lands on.
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('opens on the first and last items that can be chosen', async () => {
    const { user, trigger, item } = setup({ disabled: ['Copy', 'Duplicate'] });
    trigger.focus();

    await user.keyboard('{ArrowDown}');
    expect(item('Cut')).toHaveFocus();
    await user.keyboard('{Escape}{ArrowUp}');

    expect(item('Delete')).toHaveFocus();
  });

  describe('two clicks in a row', () => {
    // Only the clock is faked: it stands still until a test moves it.
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['performance'] });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it('stays open on the second click of a double click', () => {
      const { trigger, menu } = setup();

      fireEvent.click(trigger, { detail: 1 });
      fireEvent.click(trigger, { detail: 2 });

      expect(menu()).toBeInTheDocument();
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
    });

    it('takes focus back from the trigger on a double click, so Esc closes it', () => {
      const { trigger, menu, item } = setup({ disabled: ['Copy'] });

      fireEvent.click(trigger, { detail: 1 });
      act(() => trigger.focus()); // as the second press does in a browser
      fireEvent.click(trigger, { detail: 2 });

      expect(item('Cut')).toHaveFocus();

      fireEvent.keyDown(document.activeElement!, { key: 'Escape' });

      expect(menu()).toBeNull();
      expect(trigger).toHaveFocus();
    });

    it('closes at once on a second single click', () => {
      const { trigger, menu } = setup();

      fireEvent.click(trigger, { detail: 1 });
      fireEvent.click(trigger, { detail: 1 });

      expect(menu()).toBeNull();
    });

    it('closes on the second click of a double click later on', () => {
      const { trigger, menu } = setup();
      fireEvent.click(trigger, { detail: 1 });
      vi.advanceTimersByTime(1000);

      fireEvent.click(trigger, { detail: 2 });

      expect(menu()).toBeNull();
    });
  });

  it('closes from close()', async () => {
    const { user, trigger, hook, menu } = setup();
    await user.click(trigger);

    act(() => hook.current!.close());

    expect(menu()).toBeNull();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('GlassMenu', () => {
  it('is a menu named by its trigger, without an orientation (vertical is the default)', async () => {
    const { open, trigger } = setup();

    await open();

    const menu = screen.getByRole('menu', { name: 'Options' });
    expect(menu).toHaveAttribute('aria-labelledby', trigger.id);
    expect(menu).not.toHaveAttribute('aria-label');
    expect(menu).not.toHaveAttribute('aria-orientation');
    expect(screen.getAllByRole('menuitem')).toHaveLength(NAMES.length);
  });

  it('renders nothing while closed', () => {
    const { menu } = setup();

    expect(menu()).toBeNull();
    expect(document.querySelector('.glass-menu')).toBeNull();
  });

  it('renders into <body>, outside the component', async () => {
    const { open, container } = setup();

    await open();

    const menu = screen.getByRole('menu');
    expect(menu.parentElement).toBe(document.body);
    expect(container).not.toContainElement(menu);
  });

  it('renders into an open <dialog> around the trigger, above which nothing in <body> shows', async () => {
    function Page() {
      const m = useGlassMenu();
      return (
        <dialog open>
          <GlassButton {...m.trigger}>Options</GlassButton>
          <GlassMenu {...m.menu}>
            <GlassMenuItem>Copy</GlassMenuItem>
          </GlassMenu>
        </dialog>
      );
    }
    const user = userEvent.setup();
    const { container } = render(<Page />);

    await user.click(screen.getByRole('button', { name: 'Options' }));

    expect(screen.getByRole('menu').parentElement).toBe(container.querySelector('dialog'));
  });

  it('leaves focus alone when its owner renders again with a new anchor and onClose', async () => {
    const user = userEvent.setup();
    const owner = { renderAgain: () => {} };
    const anchorFocused = vi.fn();
    function Page() {
      const [button, setButton] = useState<HTMLButtonElement | null>(null);
      const [open, setOpen] = useState(false);
      const [, setRenders] = useState(0);
      owner.renderAgain = () => setRenders((n) => n + 1);
      return (
        <>
          <button ref={setButton} type="button" onClick={() => setOpen(true)}>
            ⋯
          </button>
          <GlassMenu open={open} onClose={() => setOpen(false)} anchor={{ current: button }}>
            <GlassMenuItem>Copy</GlassMenuItem>
          </GlassMenu>
        </>
      );
    }
    render(<Page />);
    await user.click(screen.getByRole('button'));
    // A native listener: React holds back its own events while it commits.
    screen.getByRole('button').addEventListener('focus', anchorFocused);

    act(() => owner.renderAgain());

    expect(screen.getByRole('menu')).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Copy' })).toHaveFocus();
    // Not even for a moment: React would put focus back, but the trigger would hear of it.
    expect(anchorFocused).not.toHaveBeenCalled();
  });

  it('is named by `label` when no element names it', async () => {
    const user = userEvent.setup();
    function Page() {
      const anchor = useRef<HTMLButtonElement>(null);
      const [open, setOpen] = useState(false);
      return (
        <>
          <button ref={anchor} type="button" onClick={() => setOpen(true)}>
            ⋯
          </button>
          <GlassMenu open={open} onClose={() => setOpen(false)} anchor={anchor} label="Sort by">
            <GlassMenuItem>Name</GlassMenuItem>
          </GlassMenu>
        </>
      );
    }
    render(<Page />);

    await user.click(screen.getByRole('button'));

    const menu = screen.getByRole('menu', { name: 'Sort by' });
    expect(menu).toHaveAttribute('aria-label', 'Sort by');
    expect(menu).not.toHaveAttribute('aria-labelledby');
    expect(screen.getByRole('menuitem', { name: 'Name' })).toHaveFocus();
  });

  it('marks itself so a sheet never takes a press on it for a swipe', async () => {
    const { open, menu } = setup();

    await open();

    expect(menu()).toHaveAttribute('data-glass-no-drag');
  });

  describe('keys', () => {
    it('moves with Down and Up, wrapping at the ends', async () => {
      const { user, open, item } = setup();
      await open();

      await user.keyboard('{ArrowDown}');
      expect(item('Cut')).toHaveFocus();
      await user.keyboard('{ArrowUp}{ArrowUp}');
      expect(item('Duplicate')).toHaveFocus();
      await user.keyboard('{ArrowDown}');

      expect(item('Copy')).toHaveFocus();
    });

    it('goes to the first item with Home and the last with End', async () => {
      const { user, open, item } = setup();
      await open();

      await user.keyboard('{End}');
      expect(item('Duplicate')).toHaveFocus();
      await user.keyboard('{Home}');

      expect(item('Copy')).toHaveFocus();
    });

    it('goes to the next item starting with a typed letter, in either case, wrapping', async () => {
      const { user, open, item } = setup();
      await open();

      await user.keyboard('d');
      expect(item('Delete')).toHaveFocus();
      await user.keyboard('D');
      expect(item('Duplicate')).toHaveFocus();
      await user.keyboard('d');
      expect(item('Delete')).toHaveFocus();
      await user.keyboard('p');
      expect(item('Paste')).toHaveFocus();
      await user.keyboard('x');

      expect(item('Paste')).toHaveFocus();
    });

    it('closes on Esc and returns focus to the trigger', async () => {
      const { user, open, trigger, menu, onSelect } = setup();
      await open();

      await user.keyboard('{Escape}');

      expect(menu()).toBeNull();
      expect(trigger).toHaveFocus();
      expect(onSelect).not.toHaveBeenCalled();
    });

    it('closes on Tab and moves on from the trigger', async () => {
      const { user, open, menu } = setup();
      await open();

      await user.tab();

      expect(menu()).toBeNull();
      expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
    });

    it('closes on Shift+Tab and moves back from the trigger', async () => {
      const { user, open, menu } = setup();
      await open();

      await user.tab({ shift: true });

      expect(menu()).toBeNull();
      expect(screen.getByRole('button', { name: 'Before' })).toHaveFocus();
    });

    it('leaves Tab to the browser, from the trigger', async () => {
      const { open, item, trigger } = setup();
      await open();

      const notPrevented = fireEvent.keyDown(item('Copy'), { key: 'Tab' });

      expect(notPrevented).toBe(true);
      expect(trigger).toHaveFocus();
    });

    it.each([
      ['Tab', true],
      ['Escape', false],
    ])('moves focus to the trigger on %s before asking to close', async (key, notPrevented) => {
      const { open, onClose, trigger, item } = setupStubborn();
      await open();

      const result = fireEvent.keyDown(item('Copy'), { key });

      expect(result).toBe(notPrevented);
      expect(onClose).toHaveBeenCalledTimes(1);
      // Still open (the owner ignored onClose), yet focus has already gone back.
      expect(screen.getByRole('menu')).toBeInTheDocument();
      expect(trigger).toHaveFocus();
    });
  });

  describe('choosing', () => {
    it('runs onSelect on Enter, closes, and returns focus to the trigger', async () => {
      const { user, open, trigger, menu, onSelect } = setup();
      await open();

      await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');

      expect(onSelect).toHaveBeenCalledExactlyOnceWith('Paste');
      expect(menu()).toBeNull();
      expect(trigger).toHaveFocus();
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });

    it('runs onSelect on a click, closes, and returns focus to the trigger', async () => {
      const { user, trigger, item, menu, onSelect } = setup();
      await user.click(trigger);

      await user.click(item('Delete'));

      expect(onSelect).toHaveBeenCalledExactlyOnceWith('Delete');
      expect(menu()).toBeNull();
      expect(trigger).toHaveFocus();
    });

    it('runs onSelect on Space and closes, without opening again from the trigger', async () => {
      const { user, open, trigger, menu, onSelect } = setup();
      await open();

      await user.keyboard(' ');

      expect(onSelect).toHaveBeenCalledExactlyOnceWith('Copy');
      expect(menu()).toBeNull();
      expect(trigger).toHaveFocus();
    });

    // Space chooses on keyup. Choosing on keydown would move focus to the trigger before the
    // keyup, and Firefox clicks a focused button on a Space keyup, opening the menu again.
    // user-event skips that click after a prevented keydown, so the keys are sent one by one.
    it('chooses with Space on keyup, so the keyup never reaches the trigger', async () => {
      const { open, item, menu, trigger, onSelect } = setup();
      await open();

      fireEvent.keyDown(item('Copy'), { key: ' ' });
      expect(onSelect).not.toHaveBeenCalled();
      expect(menu()).toBeInTheDocument();
      fireEvent.keyUp(item('Copy'), { key: ' ' });

      expect(onSelect).toHaveBeenCalledExactlyOnceWith('Copy');
      expect(menu()).toBeNull();
      expect(trigger).toHaveFocus();
    });

    it('does not choose on the keyup of the Space that opened the menu', () => {
      const { trigger, item, menu, onSelect } = setup();
      trigger.focus();

      fireEvent.keyDown(trigger, { key: ' ' });
      expect(item('Copy')).toHaveFocus();
      fireEvent.keyUp(item('Copy'), { key: ' ' });

      expect(onSelect).not.toHaveBeenCalled();
      expect(menu()).toBeInTheDocument();
    });

    it('chooses once when Enter is held down', async () => {
      const { open, item, onSelect } = setupStubborn();
      await open();

      fireEvent.keyDown(item('Copy'), { key: 'Enter' });
      fireEvent.keyDown(item('Copy'), { key: 'Enter', repeat: true });

      expect(onSelect).toHaveBeenCalledTimes(1);
    });

    it('leaves focus where onSelect puts it, say in a field it reveals', async () => {
      const { user, open, menu, onSelect } = setup();
      const field = document.createElement('input');
      document.body.append(field);
      onSelect.mockImplementation(() => field.focus());
      try {
        await open();

        await user.keyboard('{Enter}');

        expect(menu()).toBeNull();
        expect(field).toHaveFocus();
      } finally {
        field.remove();
      }
    });

    it('stays open after an item with keepOpen', async () => {
      const { user, trigger, item, menu, onSelect } = setup({ keepOpen: ['Paste'] });
      await user.click(trigger);

      await user.click(item('Paste'));

      expect(onSelect).toHaveBeenCalledExactlyOnceWith('Paste');
      expect(menu()).toBeInTheDocument();
    });

    it('keeps a disabled item focusable, but never runs it', async () => {
      const { user, open, item, menu, onSelect } = setup({ disabled: ['Cut'] });
      await open();

      await user.keyboard('{ArrowDown}');
      expect(item('Cut')).toHaveFocus();
      expect(item('Cut')).toHaveAttribute('aria-disabled', 'true');
      await user.keyboard('{Enter}');
      await user.keyboard(' ');
      await user.click(item('Cut'));

      expect(onSelect).not.toHaveBeenCalled();
      expect(menu()).toBeInTheDocument();
    });

    it('marks no item disabled unless asked', async () => {
      const { open, item } = setup();

      await open();

      expect(item('Copy')).not.toHaveAttribute('aria-disabled');
    });
  });

  describe('radio and checkbox items', () => {
    it('reports aria-checked as true or false, and draws a tick only when checked', async () => {
      const { open, radio, checkbox } = setupChecks();

      await open();

      expect(radio('Name')).toHaveAttribute('aria-checked', 'true');
      expect(radio('Date')).toHaveAttribute('aria-checked', 'false');
      expect(checkbox()).toHaveAttribute('aria-checked', 'false');
      expect(radio('Name').querySelector('.glass-menu-item-check svg')).not.toBeNull();
      expect(radio('Date').querySelector('.glass-menu-item-check svg')).toBeNull();
      expect(radio('Date').querySelector('.glass-menu-item-check')).toHaveAttribute(
        'aria-hidden',
        'true',
      );
    });

    it('checks a radio item with Space and stays open on it', async () => {
      const { user, open, radio, menu } = setupChecks();
      await open();

      await user.keyboard('{ArrowDown} ');

      expect(radio('Date')).toHaveAttribute('aria-checked', 'true');
      expect(radio('Name')).toHaveAttribute('aria-checked', 'false');
      expect(menu()).toBeInTheDocument();
      expect(radio('Date')).toHaveFocus();
    });

    it('toggles a checkbox item with Space and stays open', async () => {
      const { user, open, checkbox, menu } = setupChecks();
      await open();

      await user.keyboard('{End} ');
      expect(checkbox()).toHaveAttribute('aria-checked', 'true');
      await user.keyboard(' ');

      expect(checkbox()).toHaveAttribute('aria-checked', 'false');
      expect(menu()).toBeInTheDocument();
    });

    it('checks a radio item with Enter and closes', async () => {
      const { user, open, trigger, menu } = setupChecks();
      await open();

      await user.keyboard('{ArrowDown}{Enter}');
      expect(menu()).toBeNull();
      expect(trigger).toHaveFocus();
      await user.click(trigger);

      expect(screen.getByRole('menuitemradio', { name: 'Date' })).toHaveAttribute(
        'aria-checked',
        'true',
      );
    });

    it('toggles a checkbox item on a click and closes', async () => {
      const { user, trigger, checkbox, menu } = setupChecks();
      await user.click(trigger);

      await user.click(checkbox());
      expect(menu()).toBeNull();
      await user.click(trigger);

      expect(checkbox()).toHaveAttribute('aria-checked', 'true');
    });

    it('toggles a checkbox item with keepOpen on a click and stays open', async () => {
      const { user, trigger, checkbox, menu } = setupChecks({ keepOpen: true });
      await user.click(trigger);

      await user.click(checkbox());

      expect(menu()).toBeInTheDocument();
      expect(checkbox()).toHaveAttribute('aria-checked', 'true');
    });

    it('skips the group label and separator: they are not items', async () => {
      const { user, open, checkbox } = setupChecks();
      await open();

      await user.keyboard('{ArrowUp}');

      expect(checkbox()).toHaveFocus();
      expect(screen.getByText('Sort by')).not.toHaveAttribute('role');
      expect(screen.getByText('Sort by')).toHaveClass('glass-menu-label');
      expect(screen.getByRole('separator')).toHaveClass('glass-menu-separator');
    });
  });

  describe('light dismiss', () => {
    it('closes on a press outside, leaving focus with what was pressed', async () => {
      const { user, open, menu } = setup();
      await open();

      await user.click(screen.getByRole('button', { name: 'After' }));

      expect(menu()).toBeNull();
      expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
    });

    it('leaves a press on the trigger to its click, which closes it for good', async () => {
      const onClose = vi.fn();
      const { user, trigger, menu } = setup({ onClose });
      await user.click(trigger);

      await user.click(trigger);

      expect(onClose).not.toHaveBeenCalled();
      expect(menu()).toBeNull();
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });

    it('stays open on a press inside', async () => {
      const { user, open, menu } = setup();
      await open();

      await user.pointer({ keys: '[MouseLeft]', target: menu()! });

      expect(menu()).toBeInTheDocument();
    });

    it('closes when the page or a scroller around the trigger scrolls', async () => {
      const { open, menu } = setup();
      await open();
      fireEvent.scroll(window);
      expect(menu()).toBeNull();

      await open();
      fireEvent.scroll(screen.getByRole('button', { name: 'Before' }).parentElement!);

      expect(menu()).toBeNull();
    });

    it('stays open when the menu itself scrolls', async () => {
      const { open, menu } = setup();
      await open();

      fireEvent.scroll(menu()!.querySelector('.glass-menu-scroll')!);

      expect(menu()).toBeInTheDocument();
    });

    it('closes when the window changes width', async () => {
      const { open, menu } = setup();
      await open();

      resizeTo(window.innerWidth - 100);

      expect(menu()).toBeNull();
    });

    it('stays open when only the height changes, as when a phone keyboard closes', async () => {
      const { open, menu } = setup();
      await open();

      fireEvent(window, new Event('resize'));

      expect(menu()).toBeInTheDocument();
    });

    it('returns focus to the trigger when it closes with focus inside', async () => {
      const { open, trigger } = setup();
      await open();

      resizeTo(window.innerWidth - 100);

      expect(trigger).toHaveFocus();
    });

    it('removes its listeners when it closes or unmounts', async () => {
      const spies = {
        documentAdd: vi.spyOn(document, 'addEventListener'),
        documentRemove: vi.spyOn(document, 'removeEventListener'),
        windowAdd: vi.spyOn(window, 'addEventListener'),
        windowRemove: vi.spyOn(window, 'removeEventListener'),
      };
      /** The calls for the events the menu listens to, leaving out React's own. */
      const ours = (spy: { mock: { calls: unknown[][] } }) =>
        spy.mock.calls.filter(([type]) => ['pointerdown', 'scroll', 'resize'].includes(`${type}`));
      try {
        const { user, open, unmount } = setup();

        await open();
        expect(ours(spies.documentAdd)).toHaveLength(1);
        expect(ours(spies.windowAdd)).toHaveLength(2);
        await user.keyboard('{Escape}');
        expect(ours(spies.documentRemove)).toEqual(ours(spies.documentAdd));
        expect(ours(spies.windowRemove)).toEqual(ours(spies.windowAdd));
        await open();
        unmount();

        expect(ours(spies.documentAdd)).toHaveLength(2);
        expect(ours(spies.documentRemove)).toEqual(ours(spies.documentAdd));
        expect(ours(spies.windowRemove)).toEqual(ours(spies.windowAdd));
      } finally {
        for (const spy of Object.values(spies)) spy.mockRestore();
      }
    });
  });

  it('keeps click, key and context-menu events from reaching the parents of the trigger', async () => {
    const parent = {
      onClick: vi.fn(),
      onKeyDown: vi.fn(),
      onKeyUp: vi.fn(),
      onContextMenu: vi.fn(),
    };
    function Page() {
      const m = useGlassMenu();
      return (
        <div {...parent}>
          <GlassButton {...m.trigger}>Options</GlassButton>
          <GlassMenu {...m.menu}>
            <GlassMenuItem keepOpen>Copy</GlassMenuItem>
            <GlassMenuItem>Paste</GlassMenuItem>
          </GlassMenu>
        </div>
      );
    }
    const user = userEvent.setup();
    render(<Page />);
    await user.click(screen.getByRole('button', { name: 'Options' }));
    for (const spy of Object.values(parent)) spy.mockClear();

    await user.keyboard('{ArrowDown}{ArrowUp}c');
    fireEvent.contextMenu(screen.getByRole('menuitem', { name: 'Copy' }));
    await user.click(screen.getByRole('menuitem', { name: 'Copy' }));
    await user.click(screen.getByRole('menuitem', { name: 'Paste' }));

    for (const spy of Object.values(parent)) expect(spy).not.toHaveBeenCalled();
  });

  describe('placement', () => {
    let restore: Array<() => void> = [];
    afterEach(() => {
      for (const undo of restore) undo();
      restore = [];
    });

    /** Gives every element this layout height, so the menu has a size. */
    const menuHeight = (height: number) => {
      const spy = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(height);
      restore.push(() => spy.mockRestore());
    };

    it('sits below the trigger, lined up with its start, and is visible once placed', async () => {
      const { user, trigger, menu } = setup();
      vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue(box(100, 50));

      await user.click(trigger);

      expect(menu()).toHaveAttribute('data-side', 'bottom');
      expect(menu()).toHaveStyle({
        position: 'fixed',
        top: '146px',
        left: '50px',
        maxHeight: `${window.innerHeight - 8 - 146}px`,
      });
      expect(menu()!.style.visibility).toBe('');
    });

    it('lines up with the end of the trigger with align="end"', async () => {
      const { user, trigger, menu } = setup({ align: 'end' });
      vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue(box(100, 300));

      await user.click(trigger);

      // jsdom gives the menu no width, so its left edge is the trigger's right edge.
      expect(menu()).toHaveStyle({ left: '400px' });
    });

    it('opens upward when there is no room below', async () => {
      menuHeight(200);
      const { user, trigger, menu } = setup();
      const top = window.innerHeight - 60;
      vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue(box(top, 50));

      await user.click(trigger);

      expect(menu()).toHaveAttribute('data-side', 'top');
      expect(menu()).toHaveStyle({ top: `${top - 6 - 200}px` });
    });

    it('stays inside the visual viewport when there is one', async () => {
      Object.defineProperty(window, 'visualViewport', {
        configurable: true,
        value: { offsetTop: 300, offsetLeft: 100, width: 300, height: 200 },
      });
      restore.push(() => delete (window as { visualViewport?: unknown }).visualViewport);
      const { user, trigger, menu } = setup();
      vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue(box(310, 50));

      await user.click(trigger);

      expect(menu()).toHaveStyle({ top: '356px', left: '108px', maxHeight: '136px' });
    });

    it('takes the direction of the trigger and lines up with its right edge in RTL', async () => {
      const style = document.createElement('style');
      style.textContent = '[data-rtl] { direction: rtl; }';
      document.head.append(style);
      restore.push(() => style.remove());
      const { user, trigger, menu } = setup();
      trigger.setAttribute('data-rtl', '');
      vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue(box(100, 300));

      await user.click(trigger);

      expect(menu()).toHaveAttribute('dir', 'rtl');
      expect(menu()).toHaveStyle({ left: '400px' });
    });

    it('stays hidden until it is placed, so it never flashes at the corner', async () => {
      const seen: string[] = [];
      const user = userEvent.setup();
      function Page() {
        const m = useGlassMenu();
        return (
          <>
            <GlassButton {...m.trigger}>Options</GlassButton>
            <GlassMenu
              {...m.menu}
              ref={(node) => {
                if (node) seen.push(node.style.visibility);
              }}
            >
              <GlassMenuItem>Copy</GlassMenuItem>
            </GlassMenu>
          </>
        );
      }
      render(<Page />);

      await user.click(screen.getByRole('button', { name: 'Options' }));

      expect(seen[0]).toBe('hidden');
      expect(screen.getByRole('menu').style.visibility).toBe('');
    });
  });

  it('passes refs to the menu and to items', async () => {
    const menuRef = { current: null as HTMLDivElement | null };
    const itemRef = { current: null as HTMLDivElement | null };
    const user = userEvent.setup();
    function Page() {
      const m = useGlassMenu();
      return (
        <>
          <GlassButton {...m.trigger}>Options</GlassButton>
          <GlassMenu {...m.menu} ref={menuRef}>
            <GlassMenuItem ref={itemRef}>Copy</GlassMenuItem>
          </GlassMenu>
        </>
      );
    }
    render(<Page />);

    await user.click(screen.getByRole('button', { name: 'Options' }));

    expect(menuRef.current).toBe(screen.getByRole('menu'));
    expect(itemRef.current).toBe(screen.getByRole('menuitem'));
  });

  it('adds the classes, the danger tone and a decorative icon', async () => {
    const user = userEvent.setup();
    function Page() {
      const m = useGlassMenu();
      return (
        <>
          <GlassButton {...m.trigger}>Options</GlassButton>
          <GlassMenu {...m.menu} className="app-menu">
            <GlassMenuItem className="one" icon={<svg data-testid="icon" />}>
              Copy
            </GlassMenuItem>
            <GlassMenuItem tone="danger">Delete</GlassMenuItem>
          </GlassMenu>
        </>
      );
    }
    render(<Page />);

    await user.click(screen.getByRole('button', { name: 'Options' }));

    expect(screen.getByRole('menu')).toHaveClass('glass-menu', 'glass-menu-floating', 'app-menu');
    const copy = screen.getByRole('menuitem', { name: 'Copy' });
    expect(copy).toHaveClass('glass-menu-item', 'one');
    expect(copy).toHaveAttribute('tabindex', '-1');
    expect(screen.getByTestId('icon').parentElement).toHaveClass('glass-menu-item-icon');
    expect(screen.getByTestId('icon').parentElement).toHaveAttribute('aria-hidden', 'true');
    expect(copy).not.toHaveClass('glass-menu-item-danger');
    expect(screen.getByRole('menuitem', { name: 'Delete' })).toHaveClass(
      'glass-menu-item',
      'glass-menu-item-danger',
    );
  });

  it('renders nothing on the server, open or not', () => {
    function Page({ open }: { open: boolean }) {
      const m = useGlassMenu();
      return (
        <>
          <GlassButton {...m.trigger}>Options</GlassButton>
          <GlassMenu {...m.menu} open={open}>
            <GlassMenuItem>Copy</GlassMenuItem>
          </GlassMenu>
        </>
      );
    }

    const closed = renderToString(<Page open={false} />);
    const open = renderToString(<Page open />);

    expect(closed).toContain('aria-expanded="false"');
    expect(closed).not.toContain('role="menu"');
    expect(open).not.toContain('role="menu"');
  });

  it('says what is wrong when an item is used outside <GlassMenu>', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() => render(<GlassMenuItem>Copy</GlassMenuItem>)).toThrow(
        '<GlassMenuItem> must be inside <GlassMenu>.',
      );
      expect(() =>
        render(
          <GlassMenuRadioItem checked onSelect={() => {}}>
            A
          </GlassMenuRadioItem>,
        ),
      ).toThrow('<GlassMenuRadioItem> must be inside <GlassMenu>.');
    } finally {
      quiet.mockRestore();
    }
  });
});
