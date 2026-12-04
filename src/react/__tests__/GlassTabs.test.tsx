import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import {
  GlassTab,
  GlassTabList,
  GlassTabPanel,
  GlassTabs,
  type GlassTabsActivation,
  type GlassTabsOrientation,
} from '../GlassTabs';

const VALUES = ['chats', 'group calls', 'files'] as const;
const LABELS = { chats: 'Chats', 'group calls': 'Group calls', files: 'Files' };

function setup({
  initial = 'chats',
  orientation,
  activation,
  disabled = [],
  listClassName,
}: {
  initial?: string;
  orientation?: GlassTabsOrientation;
  activation?: GlassTabsActivation;
  disabled?: string[];
  listClassName?: string;
} = {}) {
  const onChange = vi.fn();
  function Page() {
    const [value, setValue] = useState(initial);
    return (
      <>
        <button type="button">Before</button>
        <GlassTabs
          value={value}
          onChange={(next) => {
            onChange(next);
            setValue(next);
          }}
          label="Sections"
          orientation={orientation}
          activation={activation}
        >
          <GlassTabList className={listClassName}>
            {VALUES.map((v) => (
              <GlassTab key={v} value={v} disabled={disabled.includes(v)}>
                {LABELS[v]}
              </GlassTab>
            ))}
          </GlassTabList>
          {VALUES.map((v) => (
            <GlassTabPanel key={v} value={v}>
              <label>
                {LABELS[v]} search
                <input />
              </label>
            </GlassTabPanel>
          ))}
        </GlassTabs>
      </>
    );
  }
  const user = userEvent.setup();
  render(<Page />);
  const tab = (name: string) => screen.getByRole('tab', { name });
  return { user, onChange, tab };
}

describe('GlassTabs', () => {
  it('is a named tab list of tabs, each wired to its panel', () => {
    const { tab } = setup();

    const list = screen.getByRole('tablist', { name: 'Sections' });

    expect(list).not.toHaveAttribute('aria-orientation');
    expect(screen.getAllByRole('tab')).toHaveLength(3);
    for (const name of ['Chats', 'Group calls', 'Files']) {
      const t = tab(name);
      const panel = document.getElementById(t.getAttribute('aria-controls')!)!;
      expect(panel).toHaveAttribute('role', 'tabpanel');
      expect(panel).toHaveAttribute('aria-labelledby', t.id);
      expect(t).toHaveAttribute('type', 'button');
    }
  });

  it('makes ids without whitespace from values with spaces, so aria-controls holds one id', () => {
    const { tab } = setup();

    const t = tab('Group calls');

    expect(t.id).not.toMatch(/\s/);
    expect(t.getAttribute('aria-controls')).not.toMatch(/\s/);
  });

  it('marks the tab list so a sheet never takes a swipe along it as its pull', () => {
    setup();

    expect(screen.getByRole('tablist')).toHaveAttribute('data-glass-no-drag');
  });

  it('marks the selected tab and puts only it in the Tab order', async () => {
    const { user, tab } = setup({ initial: 'files' });

    expect(tab('Files')).toHaveAttribute('aria-selected', 'true');
    expect(tab('Chats')).toHaveAttribute('aria-selected', 'false');
    expect(tab('Files')).toHaveAttribute('tabindex', '0');
    expect(tab('Chats')).toHaveAttribute('tabindex', '-1');
    expect(tab('Group calls')).toHaveAttribute('tabindex', '-1');
    screen.getByRole('button', { name: 'Before' }).focus();
    await user.tab();
    expect(tab('Files')).toHaveFocus();
  });

  it('shows only the selected panel, and keeps the others mounted with their state', async () => {
    const { user, tab } = setup();
    await user.type(screen.getByRole('textbox', { name: 'Chats search' }), 'hello');

    await user.click(tab('Files'));

    expect(screen.getByRole('tabpanel', { name: 'Files' })).toBeVisible();
    expect(screen.queryByRole('tabpanel', { name: 'Chats' })).toBeNull();
    const hidden = screen.getAllByRole('tabpanel', { hidden: true });
    expect(hidden).toHaveLength(3);
    await user.click(tab('Chats'));
    expect(screen.getByRole('textbox', { name: 'Chats search' })).toHaveValue('hello');
  });

  it('makes each panel focusable', () => {
    setup();

    expect(screen.getByRole('tabpanel', { name: 'Chats' })).toHaveAttribute('tabindex', '0');
  });

  it('selects a tab on click, and does not report a click on the selected one', async () => {
    const { user, tab, onChange } = setup();

    await user.click(tab('Chats'));
    expect(onChange).not.toHaveBeenCalled();
    await user.click(tab('Files'));

    expect(onChange).toHaveBeenCalledExactlyOnceWith('files');
    expect(tab('Files')).toHaveAttribute('aria-selected', 'true');
  });

  it('moves focus and selection with Right and Left, wrapping at the ends', async () => {
    const { user, tab } = setup();
    tab('Chats').focus();

    await user.keyboard('{ArrowRight}');
    expect(tab('Group calls')).toHaveFocus();
    expect(tab('Group calls')).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(tab('Chats')).toHaveFocus();
    await user.keyboard('{ArrowLeft}');

    expect(tab('Files')).toHaveFocus();
    expect(tab('Files')).toHaveAttribute('aria-selected', 'true');
  });

  it('goes to the first tab with Home and the last with End', async () => {
    const { user, tab } = setup({ initial: 'group calls' });
    tab('Group calls').focus();

    await user.keyboard('{End}');
    expect(tab('Files')).toHaveFocus();
    expect(tab('Files')).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{Home}');

    expect(tab('Chats')).toHaveFocus();
    expect(tab('Chats')).toHaveAttribute('aria-selected', 'true');
  });

  it('skips disabled tabs', async () => {
    const { user, tab, onChange } = setup({ disabled: ['group calls'] });
    tab('Chats').focus();

    await user.keyboard('{ArrowRight}');
    expect(tab('Files')).toHaveFocus();
    await user.keyboard('{ArrowLeft}');

    expect(tab('Chats')).toHaveFocus();
    expect(tab('Group calls')).toBeDisabled();
    expect(onChange).not.toHaveBeenCalledWith('group calls');
  });

  it('skips a disabled tab at the ends for Home and End', async () => {
    const { user, tab } = setup({ initial: 'group calls', disabled: ['chats'] });
    tab('Group calls').focus();

    await user.keyboard('{Home}');

    expect(tab('Group calls')).toHaveFocus();
  });

  it('ignores Up and Down in a horizontal list', async () => {
    const { user, tab, onChange } = setup();
    tab('Chats').focus();

    await user.keyboard('{ArrowDown}{ArrowUp}');

    expect(tab('Chats')).toHaveFocus();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('uses Down and Up, and ignores Right and Left, in a vertical list', async () => {
    const { user, tab, onChange } = setup({ orientation: 'vertical' });
    expect(screen.getByRole('tablist')).toHaveAttribute('aria-orientation', 'vertical');
    tab('Chats').focus();

    await user.keyboard('{ArrowRight}{ArrowLeft}');
    expect(onChange).not.toHaveBeenCalled();
    await user.keyboard('{ArrowDown}');
    expect(tab('Group calls')).toHaveFocus();
    await user.keyboard('{ArrowUp}{ArrowUp}');

    expect(tab('Files')).toHaveFocus();
    expect(tab('Files')).toHaveAttribute('aria-selected', 'true');
  });

  describe('right to left', () => {
    // jsdom does not turn dir="rtl" into a computed `direction`, but a stylesheet does.
    let style: HTMLStyleElement;
    beforeEach(() => {
      style = document.createElement('style');
      style.textContent = '.rtl { direction: rtl; }';
      document.head.append(style);
    });
    afterEach(() => style.remove());

    it('swaps Left and Right', async () => {
      const { user, tab } = setup({ listClassName: 'rtl' });
      tab('Chats').focus();

      await user.keyboard('{ArrowLeft}');
      expect(tab('Group calls')).toHaveFocus();
      await user.keyboard('{ArrowRight}');

      expect(tab('Chats')).toHaveFocus();
    });
  });

  it('selects the tab an arrow key lands on when activation is automatic', async () => {
    const { user, tab, onChange } = setup({ activation: 'automatic' });
    tab('Chats').focus();

    await user.keyboard('{ArrowRight}');

    expect(tab('Group calls')).toHaveFocus();
    expect(onChange).toHaveBeenCalledExactlyOnceWith('group calls');
    expect(tab('Group calls')).toHaveAttribute('aria-selected', 'true');
  });

  describe('manual activation', () => {
    it('moves focus with the arrow keys without selecting, wrapping at the ends', async () => {
      const { user, tab, onChange } = setup({ activation: 'manual' });
      tab('Chats').focus();

      await user.keyboard('{ArrowRight}');
      expect(tab('Group calls')).toHaveFocus();
      await user.keyboard('{ArrowLeft}{ArrowLeft}');

      expect(tab('Files')).toHaveFocus();
      expect(onChange).not.toHaveBeenCalled();
      expect(tab('Chats')).toHaveAttribute('aria-selected', 'true');
      expect(tab('Files')).toHaveAttribute('aria-selected', 'false');
    });

    it('moves focus with Home and End without selecting', async () => {
      const { user, tab, onChange } = setup({ activation: 'manual', initial: 'group calls' });
      tab('Group calls').focus();

      await user.keyboard('{End}');
      expect(tab('Files')).toHaveFocus();
      await user.keyboard('{Home}');

      expect(tab('Chats')).toHaveFocus();
      expect(onChange).not.toHaveBeenCalled();
      expect(tab('Group calls')).toHaveAttribute('aria-selected', 'true');
    });

    it('keeps the selected tab, not the focused one, in the Tab order', async () => {
      const { user, tab } = setup({ activation: 'manual' });
      tab('Chats').focus();

      await user.keyboard('{ArrowRight}');

      expect(tab('Chats')).toHaveAttribute('tabindex', '0');
      expect(tab('Group calls')).toHaveAttribute('tabindex', '-1');
    });

    it('selects the focused tab with Enter or Space', async () => {
      const { user, tab, onChange } = setup({ activation: 'manual' });
      tab('Chats').focus();

      await user.keyboard('{ArrowRight}{Enter}');
      expect(onChange).toHaveBeenLastCalledWith('group calls');
      expect(tab('Group calls')).toHaveAttribute('aria-selected', 'true');
      await user.keyboard('{ArrowRight} ');

      expect(onChange).toHaveBeenLastCalledWith('files');
      expect(onChange).toHaveBeenCalledTimes(2);
      expect(tab('Files')).toHaveAttribute('aria-selected', 'true');
      expect(tab('Files')).toHaveFocus();
    });

    it('selects a tab on click', async () => {
      const { user, tab, onChange } = setup({ activation: 'manual' });

      await user.click(tab('Files'));

      expect(onChange).toHaveBeenCalledExactlyOnceWith('files');
      expect(tab('Files')).toHaveAttribute('aria-selected', 'true');
    });
  });

  it('gives the default tab list neither the line nor the fill class', () => {
    setup();

    const list = screen.getByRole('tablist');

    expect(list).toHaveClass('glass-tabs');
    expect(list).not.toHaveClass('glass-tabs-line');
    expect(list).not.toHaveClass('glass-tabs-fill');
  });

  it('adds glass-tabs-line for variant="line" and glass-tabs-fill for fill', () => {
    render(
      <GlassTabs value="a" onChange={() => {}} label="L">
        <GlassTabList variant="line" fill className="list">
          <GlassTab value="a">A</GlassTab>
        </GlassTabList>
      </GlassTabs>,
    );

    expect(screen.getByRole('tablist')).toHaveClass(
      'glass-tabs',
      'glass-tabs-line',
      'glass-tabs-fill',
      'list',
    );
  });

  it('keeps the pill look for variant="pill"', () => {
    render(
      <GlassTabs value="a" onChange={() => {}} label="L">
        <GlassTabList variant="pill">
          <GlassTab value="a">A</GlassTab>
        </GlassTabList>
      </GlassTabs>,
    );

    expect(screen.getByRole('tablist')).toHaveAttribute('class', 'glass-tabs');
  });

  it('adds className to the tab list, tab and panel', () => {
    render(
      <GlassTabs value="a" onChange={() => {}} label="L">
        <GlassTabList className="list">
          <GlassTab value="a" className="one">
            A
          </GlassTab>
        </GlassTabList>
        <GlassTabPanel value="a" className="panel">
          Panel
        </GlassTabPanel>
      </GlassTabs>,
    );

    expect(screen.getByRole('tablist')).toHaveClass('glass-tabs', 'list');
    expect(screen.getByRole('tab')).toHaveClass('glass-tab', 'one');
    expect(screen.getByRole('tabpanel')).toHaveClass('glass-tab-panel', 'panel');
  });

  it('says what is wrong when a tab is used outside <GlassTabs>', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() => render(<GlassTab value="a">A</GlassTab>)).toThrow(
        '<GlassTab> must be inside <GlassTabs>.',
      );
    } finally {
      quiet.mockRestore();
    }
  });
});
