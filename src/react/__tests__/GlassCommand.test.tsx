import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { GlassCommand, useGlassCommandKey, type GlassCommandItem } from '../GlassCommand';
import { rankCommands } from '../rankCommands';

describe('rankCommands', () => {
  const items = [
    { label: 'Export the guest list' },
    { label: 'New ticket' },
    { label: 'Réglages', keywords: ['settings'] },
    { label: 'Ticket types' },
  ];
  const found = (query: string) => rankCommands(items, query).map((item) => item.label);

  it('keeps every item in order while nothing is typed', () => {
    expect(found('  ')).toEqual(items.map((item) => item.label));
  });

  it('puts a label that starts with the query before one that holds it', () => {
    expect(found('ticket')).toEqual(['Ticket types', 'New ticket']);
  });

  it('finds by keyword, without accents, and by letters in order from the start of a word', () => {
    expect(found('settings')).toEqual(['Réglages']);
    expect(found('reglages')).toEqual(['Réglages']);
    expect(found('ntk')).toEqual(['New ticket']);
  });

  it('finds nothing for letters that only occur inside words', () => {
    expect(found('xgl')).toEqual([]);
  });
});

describe('GlassCommand', () => {
  function setup(items: Partial<GlassCommandItem>[] = []) {
    const onSelect = vi.fn();
    const commands = [
      { id: 'new', label: 'New ticket', group: 'Tickets' },
      { id: 'refund', label: 'Refund', group: 'Tickets', disabled: true },
      { id: 'dark', label: 'Dark theme', group: 'View' },
      ...items,
    ].map((item) => ({ ...item, onSelect: () => onSelect(item.id) })) as GlassCommandItem[];
    function App() {
      const [open, setOpen] = useState(false);
      useGlassCommandKey(() => setOpen((was) => !was));
      return (
        <>
          <button onClick={() => setOpen(true)}>Search</button>
          <GlassCommand open={open} onClose={() => setOpen(false)} items={commands} />
        </>
      );
    }
    render(<App />);
    return onSelect;
  }
  const open = () => userEvent.click(screen.getByRole('button', { name: 'Search' }));
  const input = () => screen.getByRole('combobox', { name: 'Command palette' });
  const active = () =>
    document.getElementById(input().getAttribute('aria-activedescendant') ?? '')?.textContent;

  it('lists the commands under their headings, the first ready to run', async () => {
    setup();
    await open();

    expect(input()).toHaveFocus();
    expect(screen.getByRole('group', { name: 'Tickets' })).toBeInTheDocument();
    expect(active()).toBe('New ticket');
    expect(screen.getByRole('option', { selected: true })).toHaveTextContent('New ticket');
  });

  it('moves with the arrows, wrapping and passing over what is disabled', async () => {
    setup();
    await open();
    await userEvent.keyboard('{ArrowDown}');
    expect(active()).toBe('Dark theme');
    await userEvent.keyboard('{ArrowDown}');
    expect(active()).toBe('New ticket');
    await userEvent.keyboard('{ArrowUp}');
    expect(active()).toBe('Dark theme');
  });

  it('runs what was typed on Enter, once closed', async () => {
    const onSelect = setup();
    await open();
    await userEvent.type(input(), 'dark{Enter}');

    expect(onSelect).toHaveBeenCalledExactlyOnceWith('dark');
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('runs a pressed command, but not a disabled one', async () => {
    const onSelect = setup();
    await open();
    await userEvent.click(screen.getByRole('option', { name: 'Refund' }));
    expect(onSelect).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('option', { name: 'New ticket' }));
    expect(onSelect).toHaveBeenCalledExactlyOnceWith('new');
  });

  it('says how many match, and shows when none do', async () => {
    setup();
    await open();
    await userEvent.type(input(), 'dark');
    expect(screen.getByRole('status')).toHaveTextContent('1 result');
    await userEvent.type(input(), 'zzz');
    expect(screen.getByRole('status')).toHaveTextContent('0 results');
    expect(screen.getByText('No results')).toBeInTheDocument();
    expect(input()).not.toHaveAttribute('aria-activedescendant');
  });

  it('leaves Enter to an input method that is composing', async () => {
    const onSelect = setup();
    await open();
    fireEvent.keyDown(input(), { key: 'Enter', isComposing: true });
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('closes from its close button, and is one Tab stop beside it', async () => {
    setup();
    await open();
    expect(screen.getByRole('listbox')).toHaveAttribute('tabindex', '-1');
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('closes on a press on the backdrop, but not on the second click of a double click', () => {
    vi.useFakeTimers({ toFake: ['performance'] });
    onTestFinished(() => void vi.useRealTimers());
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    const press = () => {
      const dialog = screen.getByRole('dialog');
      fireEvent.pointerDown(dialog);
      fireEvent.click(dialog);
    };

    press();
    expect(input()).toBeInTheDocument();

    vi.advanceTimersByTime(1000);
    press();
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('opens again, with an empty search, for a command that asks for a second list', async () => {
    const themes = [{ id: 'dusk', label: 'Dusk', onSelect: () => {} }];
    function App() {
      const [isOpen, setOpen] = useState(true);
      const [items, setItems] = useState<GlassCommandItem[]>([
        {
          id: 'theme',
          label: 'Change theme',
          onSelect: () => {
            setItems(themes);
            setOpen(true);
          },
        },
      ]);
      return <GlassCommand open={isOpen} onClose={() => setOpen(false)} items={items} />;
    }
    const { container } = render(<App />);
    await userEvent.type(input(), 'theme{Enter}');

    // The close event of a real browser comes after all this.
    fireEvent(container.querySelector('dialog')!, new Event('close'));

    expect(container.querySelector('dialog')).toHaveAttribute('open');
    expect(input()).toHaveValue('');
    expect(active()).toBe('Dusk');
  });

  it('takes a capital letter as its key, and a keydown without any key', () => {
    const onPress = vi.fn();
    function Keys() {
      useGlassCommandKey(onPress, 'J');
      return null;
    }
    render(<Keys />);
    document.dispatchEvent(new Event('keydown'));
    fireEvent.keyDown(document, { key: 'j', ctrlKey: true });
    expect(onPress).toHaveBeenCalledOnce();
  });

  it('opens on Ctrl+K and on Cmd+K, not on K alone, with an empty search each time', async () => {
    setup();
    await userEvent.keyboard('k');
    expect(screen.queryByRole('combobox')).toBeNull();
    await userEvent.keyboard('{Control>}k{/Control}');
    await userEvent.type(input(), 'dark');
    await userEvent.keyboard('{Meta>}k{/Meta}');
    expect(screen.queryByRole('combobox')).toBeNull();
    await userEvent.keyboard('{Meta>}k{/Meta}');
    expect(input()).toHaveValue('');
  });
});
