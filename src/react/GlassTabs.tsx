import {
  createContext,
  useContext,
  useId,
  useMemo,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { cx } from './cx';

export type GlassTabsOrientation = 'horizontal' | 'vertical';

export interface GlassTabsProps {
  /** The selected tab's `value`. */
  value: string;
  onChange: (value: string) => void;
  /** Names the tab list (aria-label). Translate it. */
  label: string;
  /** Default `horizontal`: Left and Right move between tabs. `vertical`: Up and Down. */
  orientation?: GlassTabsOrientation;
  children?: ReactNode;
}

export interface GlassTabListProps {
  children?: ReactNode;
  className?: string;
}

export interface GlassTabProps {
  /** Matches the `value` of its <GlassTabPanel>. */
  value: string;
  disabled?: boolean;
  children?: ReactNode;
  className?: string;
}

export interface GlassTabPanelProps {
  /** Matches the `value` of its <GlassTab>. */
  value: string;
  children?: ReactNode;
  className?: string;
}

interface TabsContextValue {
  value: string;
  onChange: (value: string) => void;
  label: string;
  orientation: GlassTabsOrientation;
  idPrefix: string;
}

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabs(component: string): TabsContextValue {
  const tabs = useContext(TabsContext);
  if (!tabs) throw new Error(`<${component}> must be inside <GlassTabs>.`);
  return tabs;
}

/**
 * Makes a value safe inside an id: an id (and so `aria-controls`) cannot hold whitespace.
 * Whitespace and `%` become `%` plus four hex digits, so two values never share an id.
 */
const idPart = (value: string) =>
  value.replace(/[\s%]/g, (c) => `%${c.charCodeAt(0).toString(16).padStart(4, '0')}`);

const tabId = (prefix: string, value: string) => `${prefix}-tab-${idPart(value)}`;
const panelId = (prefix: string, value: string) => `${prefix}-panel-${idPart(value)}`;

/** Each tab's value, so the keyboard handler can select the tab it moves to. */
const tabValues = new WeakMap<Element, string>();

/** Where a key moves focus, as an index into the enabled tabs; undefined when it does not. */
function moveTo(
  key: string,
  from: number,
  count: number,
  vertical: boolean,
  rtl: () => boolean,
): number | undefined {
  switch (key) {
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    case 'ArrowDown':
      return vertical ? (from + 1) % count : undefined;
    case 'ArrowUp':
      return vertical ? (from - 1 + count) % count : undefined;
    case 'ArrowRight':
    case 'ArrowLeft': {
      if (vertical) return undefined;
      // In a right-to-left layout the next tab is on the left.
      const forward = (key === 'ArrowRight') !== rtl();
      return (from + (forward ? 1 : -1) + count) % count;
    }
    default:
      return undefined;
  }
}

/**
 * Tabs (APG tabs pattern, automatic activation): the arrow keys move focus along the tabs
 * and select the tab they land on, wrapping at the ends and skipping disabled tabs. Home and
 * End go to the first and last. Only the selected tab is in the Tab order.
 *
 * Holds the state for <GlassTabList>, <GlassTab> and <GlassTabPanel>, and renders only its
 * children, so the layout around them is yours.
 */
export function GlassTabs({
  value,
  onChange,
  label,
  orientation = 'horizontal',
  children,
}: GlassTabsProps) {
  const idPrefix = useId();
  const context = useMemo(
    () => ({ value, onChange, label, orientation, idPrefix }),
    [value, onChange, label, orientation, idPrefix],
  );
  return <TabsContext.Provider value={context}>{children}</TabsContext.Provider>;
}

/**
 * The row (or column) of tabs: a glass track that scrolls sideways when the tabs do not fit.
 * Marked `data-glass-no-drag`, so in a sheet a sideways swipe along it never pulls the sheet.
 */
export function GlassTabList({ children, className }: GlassTabListProps) {
  const { value, onChange, label, orientation } = useTabs('GlassTabList');
  const vertical = orientation === 'vertical';

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const list = e.currentTarget;
    const tabs = Array.from(list.querySelectorAll<HTMLButtonElement>('[role="tab"]')).filter(
      (tab) => !tab.disabled && tab.closest('[role="tablist"]') === list,
    );
    const from = tabs.findIndex((tab) => tab.contains(e.target as Node));
    if (from === -1) return;
    const rtl = () => getComputedStyle(list).direction === 'rtl';
    const to = moveTo(e.key, from, tabs.length, vertical, rtl);
    const tab = to === undefined ? undefined : tabs[to];
    if (!tab) return;
    e.preventDefault();
    tab.focus();
    const next = tabValues.get(tab);
    if (next !== undefined && next !== value) onChange(next);
  };

  return (
    <div
      role="tablist"
      aria-label={label}
      aria-orientation={vertical ? 'vertical' : undefined}
      data-glass-no-drag=""
      onKeyDown={onKeyDown}
      className={cx('glass-tabs', className)}
    >
      {children}
    </div>
  );
}

/** One tab. Selected when its `value` is the value of <GlassTabs>. */
export function GlassTab({ value, disabled, children, className }: GlassTabProps) {
  const tabs = useTabs('GlassTab');
  const selected = tabs.value === value;
  return (
    <button
      ref={(el) => {
        if (el) tabValues.set(el, value);
      }}
      type="button"
      role="tab"
      id={tabId(tabs.idPrefix, value)}
      aria-selected={selected}
      aria-controls={panelId(tabs.idPrefix, value)}
      tabIndex={selected ? 0 : -1}
      disabled={disabled}
      onClick={() => {
        if (!selected) tabs.onChange(value);
      }}
      className={cx('glass-tab', className)}
    >
      {children}
    </button>
  );
}

/**
 * The content of one tab. Hidden (not unmounted) while its tab is not selected, so its state
 * and scroll position survive a switch. Focusable, so keyboard users can reach content that
 * has nothing focusable in it.
 */
export function GlassTabPanel({ value, children, className }: GlassTabPanelProps) {
  const tabs = useTabs('GlassTabPanel');
  return (
    <div
      role="tabpanel"
      id={panelId(tabs.idPrefix, value)}
      aria-labelledby={tabId(tabs.idPrefix, value)}
      hidden={tabs.value !== value}
      tabIndex={0}
      className={cx('glass-tab-panel', className)}
    >
      {children}
    </div>
  );
}
