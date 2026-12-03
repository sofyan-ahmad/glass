import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ForwardedRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type RefObject,
  type SyntheticEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { cx } from './cx';
import { renders } from './node';
import { placeMenu, type MenuPlacement } from './placeMenu';

export type GlassMenuAlign = 'start' | 'end';
export type GlassMenuItemTone = 'neutral' | 'danger';

export interface GlassMenuProps {
  open: boolean;
  /**
   * Asks the owner to close the menu: Esc, Tab, a chosen item, a press outside, a scroll
   * outside the menu, or a change of window width.
   */
  onClose: () => void;
  /**
   * The element the menu opens from. It is placed against it, focus returns to it, and a
   * press on it is left to its own click handler (which should toggle the menu).
   */
  anchor: RefObject<HTMLElement | null>;
  id?: string;
  /** Id of the element that names the menu, usually the trigger (aria-labelledby). */
  labelledBy?: string;
  /** Names the menu when no element does (aria-label). Translate it. */
  label?: string;
  /** Which edge lines up with the anchor's: `start` (default) or `end`. Follows RTL. */
  align?: GlassMenuAlign;
  className?: string;
  children?: ReactNode;
}

export interface GlassMenuItemProps {
  /** Runs when the item is chosen. The menu then closes, unless `keepOpen`. */
  onSelect?: () => void;
  /** Stays focusable, so it is found and read, but cannot be chosen (APG). */
  disabled?: boolean;
  /** `danger` for what is hard to undo: the text turns red. */
  tone?: GlassMenuItemTone;
  /** Decorative, before the text. The text names the item. */
  icon?: ReactNode;
  /** Keep the menu open after the item is chosen. */
  keepOpen?: boolean;
  className?: string;
  children?: ReactNode;
}

export interface GlassMenuRadioItemProps extends Omit<GlassMenuItemProps, 'onSelect'> {
  /** Shows a tick. One item of a group is checked. */
  checked: boolean;
  /** Check this item. Space checks it and keeps the menu open; Enter and a click close it. */
  onSelect: () => void;
}

export interface GlassMenuCheckboxItemProps extends Omit<GlassMenuItemProps, 'onSelect'> {
  /** Shows a tick. */
  checked: boolean;
  /** Toggle it. Space toggles and keeps the menu open; Enter and a click close it. */
  onSelect: () => void;
}

export interface GlassMenuLabelProps {
  children?: ReactNode;
}

/** Spread on the button that opens the menu. Only these props: add your own beside them. */
export interface GlassMenuTriggerProps<T extends HTMLElement = HTMLButtonElement> {
  ref: RefObject<T | null>;
  id: string;
  'aria-haspopup': 'menu';
  'aria-expanded': boolean;
  /** Only while the menu is open, when the element it names is in the page. */
  'aria-controls'?: string;
  onClick: (event: ReactMouseEvent<T>) => void;
  onKeyDown: (event: ReactKeyboardEvent<T>) => void;
}

export interface GlassMenuHook<T extends HTMLElement = HTMLButtonElement> {
  open: boolean;
  /** Closes the menu. Focus is left where it is, unless it was inside the menu. */
  close: () => void;
  trigger: GlassMenuTriggerProps<T>;
  /** Spread on <GlassMenu>. */
  menu: {
    open: boolean;
    onClose: () => void;
    anchor: RefObject<T | null>;
    id: string;
    labelledBy: string;
  };
}

type Edge = 'first' | 'last';
type ItemRole = 'menuitem' | 'menuitemradio' | 'menuitemcheckbox';

const ITEMS = '[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]';
const SCROLL_CLASS = 'glass-menu-scroll';
/** A single printable character, for type-ahead. Space is excluded: it chooses. */
const PRINTABLE = /^\S$/u;

/**
 * Which item the next opening from this trigger focuses: the trigger's keyboard handler sets
 * it, the menu reads it. Kept here rather than in a prop, so <GlassMenu> takes only the props
 * it documents and works the same with a trigger of your own (which gets the first item).
 */
const openFocus = new WeakMap<Element, Edge>();

// A layout effect picks the portal target before the browser paints. On the server, where
// layout effects never run, a plain effect avoids React 18's warning about them.
const useIsomorphicLayoutEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect;

/** The menu's own items, in order. */
const itemsOf = (menu: HTMLElement) =>
  Array.from(menu.querySelectorAll<HTMLElement>(ITEMS)).filter(
    (item) => item.closest('[role="menu"]') === menu,
  );

const isDisabled = (item: Element) => item.getAttribute('aria-disabled') === 'true';

/** The text an item starts with, for type-ahead: its label, not its icon. */
const itemText = (item: HTMLElement) =>
  (item.querySelector('.glass-menu-item-label') ?? item).textContent?.trim().toLowerCase() ?? '';

/** Keeps a focused item in view inside the menu's own scroller, never scrolling the page. */
function keepInView(item: HTMLElement) {
  const scroller = item.closest<HTMLElement>(`.${SCROLL_CLASS}`);
  if (!scroller) return;
  const box = scroller.getBoundingClientRect();
  const rect = item.getBoundingClientRect();
  if (rect.top < box.top) scroller.scrollTop -= box.top - rect.top;
  else if (rect.bottom > box.bottom) scroller.scrollTop += rect.bottom - box.bottom;
}

function focusItem(item: HTMLElement) {
  item.focus({ preventScroll: true });
  keepInView(item);
}

/** Focuses the first or last item that can be chosen, else the first or last item at all. */
function focusEdge(menu: HTMLElement, edge: Edge) {
  const items = itemsOf(menu);
  const enabled = items.filter((item) => !isDisabled(item));
  const pool = enabled.length > 0 ? enabled : items;
  const item = edge === 'first' ? pool[0] : pool[pool.length - 1];
  if (item) focusItem(item);
  else menu.focus({ preventScroll: true });
}

/** The next item, after `from` and wrapping, whose text starts with `char`. */
function typeAhead(items: HTMLElement[], from: number, char: string): number | undefined {
  const wanted = char.toLowerCase();
  for (let step = 1; step <= items.length; step++) {
    const index = (from + step + items.length) % items.length;
    const item = items[index];
    if (item && itemText(item).startsWith(wanted)) return index;
  }
  return undefined;
}

/** Where a key moves focus among `count` items; undefined when it does not move it. */
function moveTo(key: string, from: number, count: number): number | undefined {
  switch (key) {
    case 'ArrowDown':
      return from === -1 ? 0 : (from + 1) % count;
    case 'ArrowUp':
      return from === -1 ? count - 1 : (from - 1 + count) % count;
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return undefined;
  }
}

/** The visible part of the viewport, in the coordinates of `position: fixed`. */
function visibleViewport() {
  // The visual viewport, when there is one: it shrinks for the iOS keyboard and pinch zoom,
  // and its offset says where it sits in the layout viewport.
  const visual = window.visualViewport;
  if (visual) {
    return {
      top: visual.offsetTop,
      left: visual.offsetLeft,
      width: visual.width,
      height: visual.height,
    };
  }
  return { top: 0, left: 0, width: window.innerWidth, height: window.innerHeight };
}

function setRef<T>(ref: ForwardedRef<T>, value: T | null) {
  if (typeof ref === 'function') ref(value);
  else if (ref) ref.current = value;
}

interface MenuContextValue {
  /**
   * Runs an item's action. With `close`, focus goes back to the anchor first (so the action
   * may move it elsewhere, say into a dialog it opens), and the menu asks to close after.
   */
  select: (action: (() => void) | undefined, close: boolean) => void;
}

const MenuContext = createContext<MenuContextValue | null>(null);

function useMenu(component: string): MenuContextValue {
  const menu = useContext(MenuContext);
  if (!menu) throw new Error(`<${component}> must be inside <GlassMenu>.`);
  return menu;
}

/**
 * The trigger and the state for <GlassMenu> (APG menu button). Spread `trigger` on a button
 * and `menu` on the menu:
 *
 *   const m = useGlassMenu();
 *   <GlassButton {...m.trigger}>Options</GlassButton>
 *   <GlassMenu {...m.menu}>…</GlassMenu>
 *
 * A click toggles the menu. Enter, Space and Down open it on the first item that can be
 * chosen, Up on the last. A pointer click focuses the first item too, so the keys work at once.
 */
export function useGlassMenu<T extends HTMLElement = HTMLButtonElement>(): GlassMenuHook<T> {
  const ref = useRef<T>(null);
  const baseId = useId();
  const triggerId = `${baseId}-trigger`;
  const menuId = `${baseId}-menu`;
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  const show = (edge: Edge) => {
    if (ref.current) openFocus.set(ref.current, edge);
    setOpen(true);
  };

  const onClick = (e: ReactMouseEvent<T>) => {
    if (e.defaultPrevented) return;
    if (open) setOpen(false);
    else show('first');
  };

  const onKeyDown = (e: ReactKeyboardEvent<T>) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const edge: Edge | undefined =
      e.key === 'ArrowUp'
        ? 'last'
        : e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown'
          ? 'first'
          : undefined;
    if (!edge) return;
    // No click follows: the key opens the menu itself, so it never toggles it shut again.
    e.preventDefault();
    const menu = open ? document.getElementById(menuId) : null;
    if (menu) focusEdge(menu, edge);
    else show(edge);
  };

  return {
    open,
    close,
    trigger: {
      ref,
      id: triggerId,
      'aria-haspopup': 'menu',
      'aria-expanded': open,
      'aria-controls': open ? menuId : undefined,
      onClick,
      onKeyDown,
    },
    menu: { open, onClose: close, anchor: ref, id: menuId, labelledBy: triggerId },
  };
}

/** Keeps an event in the menu: React would bubble it through the portal to the anchor's parents. */
const stop = (e: SyntheticEvent) => e.stopPropagation();

interface MenuPopupProps extends GlassMenuProps {
  forwardedRef: ForwardedRef<HTMLDivElement>;
}

function MenuPopup({
  onClose,
  anchor,
  id,
  labelledBy,
  label,
  align = 'start',
  className,
  children,
  forwardedRef,
}: MenuPopupProps) {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  // The latest props, for the effects that run once per opening: when the owner renders again
  // with a new `anchor` or `onClose` object, the menu is not placed again, the listeners are
  // not added again, and focus is not bounced through the anchor.
  const latest = useRef({ anchor, onClose });
  latest.current = { anchor, onClose };
  const [placement, setPlacement] = useState<(MenuPlacement & { rtl: boolean }) | null>(null);
  const focused = useRef(false);

  const setMenu = useCallback(
    (node: HTMLDivElement | null) => {
      menuRef.current = node;
      setRef(forwardedRef, node);
    },
    [forwardedRef],
  );

  const focusAnchor = useCallback(
    () => latest.current.anchor.current?.focus({ preventScroll: true }),
    [],
  );

  // Placed before the browser paints, from the anchor's box and the menu's own size. Layout
  // sizes (offset*), not getBoundingClientRect: the open animation scales the menu.
  useLayoutEffect(() => {
    const menu = menuRef.current;
    const scroller = scrollRef.current;
    if (!menu || !scroller) return;
    const anchorEl = latest.current.anchor.current;
    const box = anchorEl?.getBoundingClientRect() ?? { top: 0, right: 0, bottom: 0, left: 0 };
    const rtl = anchorEl ? getComputedStyle(anchorEl).direction === 'rtl' : false;
    const width = menu.offsetWidth;
    // The full height, even when an earlier max-height cuts the menu short.
    const height = menu.offsetHeight - scroller.clientHeight + scroller.scrollHeight;
    const place = placeMenu({
      anchor: box,
      menu: { width, height },
      viewport: visibleViewport(),
      align,
      rtl,
    });
    setPlacement({ ...place, rtl });
  }, [align]);

  // First focus, once the menu is placed: a `visibility: hidden` element cannot take focus.
  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!placement || !menu || focused.current) return;
    focused.current = true;
    const anchorEl = latest.current.anchor.current;
    focusEdge(menu, (anchorEl && openFocus.get(anchorEl)) ?? 'first');
  }, [placement]);

  // However the menu closes, focus inside it goes back to the anchor rather than to <body>.
  // A layout effect: its cleanup runs while the menu is still in the page.
  useLayoutEffect(() => {
    const menu = menuRef.current;
    return () => {
      if (menu?.contains(document.activeElement)) focusAnchor();
    };
  }, [focusAnchor]);

  // Light dismiss. The listeners go with the menu.
  useEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;
    const close = () => latest.current.onClose();
    const inMenu = (target: EventTarget | null) => target instanceof Node && menu.contains(target);
    const onAnchor = (target: EventTarget | null) =>
      target instanceof Node && Boolean(latest.current.anchor.current?.contains(target));
    // A press on the anchor is left to its click handler, which toggles the menu shut. Closing
    // here as well would let that click open it again.
    const onPress = (e: PointerEvent) => {
      if (!inMenu(e.target) && !onAnchor(e.target)) close();
    };
    // Capture: scroll events do not bubble, and any scroller under the anchor may move it.
    const onScroll = (e: Event) => {
      if (!inMenu(e.target)) close();
    };
    // Only a change of width: a phone's keyboard opening or closing changes the height alone,
    // and would shut a menu opened right after leaving a text field.
    const openedAtWidth = window.innerWidth;
    const onResize = () => {
      if (window.innerWidth !== openedAtWidth) close();
    };
    document.addEventListener('pointerdown', onPress, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('pointerdown', onPress, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  const context = useMemo<MenuContextValue>(
    () => ({
      select: (action, close) => {
        if (close) focusAnchor();
        try {
          action?.();
        } finally {
          if (close) latest.current.onClose();
        }
      },
    }),
    [focusAnchor],
  );

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    stop(e);
    if (e.defaultPrevented) return;
    if (e.key === 'Escape') {
      e.preventDefault(); // also keeps a <dialog> around the menu from closing
      focusAnchor();
      onClose();
      return;
    }
    if (e.key === 'Tab') {
      // Not prevented: from the anchor, Tab and Shift+Tab move on as if the menu were not there.
      focusAnchor();
      onClose();
      return;
    }
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const items = itemsOf(e.currentTarget);
    if (items.length === 0) return;
    const from = items.findIndex((item) => item === document.activeElement);
    const to = PRINTABLE.test(e.key)
      ? typeAhead(items, from, e.key)
      : moveTo(e.key, from, items.length);
    const item = to === undefined ? undefined : items[to];
    if (!item) return;
    e.preventDefault();
    focusItem(item);
  };

  return (
    <div
      ref={setMenu}
      role="menu"
      id={id}
      aria-labelledby={labelledBy}
      aria-label={labelledBy ? undefined : label}
      // Focusable so a press on its padding keeps focus (and the keys) in the menu.
      tabIndex={-1}
      // The portal leaves the anchor's subtree: carry its direction along.
      dir={placement ? (placement.rtl ? 'rtl' : 'ltr') : undefined}
      data-side={placement?.side}
      // Inside a <GlassSheet>, a press on the menu never starts a swipe of the sheet.
      data-glass-no-drag=""
      className={cx('glass-menu', 'glass-menu-floating', className)}
      style={{
        position: 'fixed',
        top: placement?.top ?? 0,
        left: placement?.left ?? 0,
        maxHeight: placement?.maxHeight,
        // Hidden until placed, so it never flashes at the corner.
        visibility: placement ? undefined : 'hidden',
      }}
      onKeyDown={onKeyDown}
      onKeyUp={stop}
      onClick={stop}
      onContextMenu={stop}
    >
      <MenuContext.Provider value={context}>
        <div ref={scrollRef} className={SCROLL_CLASS}>
          {children}
        </div>
      </MenuContext.Provider>
    </div>
  );
}

/**
 * A dropdown menu (APG menu): a glass panel of items, placed against `anchor`. Use it with
 * `useGlassMenu`, or wire `open`, `onClose` and `anchor` yourself.
 *
 * Keys: Up and Down move (wrapping), Home and End go to the ends, a letter goes to the next
 * item starting with it. Enter or a click chooses and closes; Space on a radio or checkbox
 * item checks it and keeps the menu open. Esc closes, and focus returns to the anchor. Tab
 * closes and moves on from the anchor. A press outside, a scroll outside the menu or a change of width
 * closes it too.
 *
 * Rendered after mount into <body>, so no parent's overflow clips it, with `position: fixed`
 * placed by script: below the anchor, or above when there is more room there, and kept
 * inside the visible viewport. A long menu scrolls inside.
 *
 * Inside an open <dialog> it renders into the dialog instead: a modal dialog sits in the top
 * layer, above anything in <body>. `position: fixed` there is still relative to the viewport,
 * unless the dialog has a transform (an open animation with `fill-mode: both` keeps one), which
 * makes the dialog the reference box and its overflow clip the menu. <GlassSheet> has none once
 * open; avoid opening a menu inside a dialog that keeps a transform, such as <GlassConfirm>.
 *
 * Its content is rendered outside the anchor's parents: a theme class (`dark`) on a wrapper
 * does not reach it. Put the theme on <html>.
 */
export const GlassMenu = forwardRef<HTMLDivElement, GlassMenuProps>(function GlassMenu(props, ref) {
  const { open, anchor } = props;
  const [container, setContainer] = useState<HTMLElement | null>(null);

  useIsomorphicLayoutEffect(() => {
    if (!open) {
      setContainer(null);
      return;
    }
    setContainer(anchor.current?.closest<HTMLElement>('dialog[open]') ?? document.body);
  }, [open, anchor]);

  if (!open || !container) return null;
  return createPortal(<MenuPopup {...props} forwardedRef={ref} />, container);
});

interface MenuItemProps extends GlassMenuItemProps {
  role: ItemRole;
  checked?: boolean;
  /** For the error when it is used outside <GlassMenu>. */
  component: string;
}

const MenuItem = forwardRef<HTMLDivElement, MenuItemProps>(function MenuItem(
  {
    role,
    checked,
    component,
    onSelect,
    disabled = false,
    tone = 'neutral',
    icon,
    keepOpen = false,
    className,
    children,
  },
  ref,
) {
  const menu = useMenu(component);
  const checkable = role !== 'menuitem';
  // Space chooses on keyup, like a native button, and only after a keydown here. So the keyup
  // of the Space that opened the menu never chooses the first item, and the keyup of one that
  // closes it never lands on the trigger, where Firefox would click it open again.
  const spaceDown = useRef(false);

  const choose = (close: boolean) => {
    if (disabled) return;
    menu.select(onSelect, close && !keepOpen);
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      // A held Enter repeats: only the first press chooses.
      if (!e.repeat) choose(true);
    } else if (e.key === ' ') {
      e.preventDefault(); // no page scroll
      spaceDown.current = true;
    }
  };

  const onKeyUp = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== ' ' || !spaceDown.current) return;
    spaceDown.current = false;
    // Space checks a radio or checkbox item and leaves the menu open (APG).
    choose(!checkable);
  };

  return (
    <div
      ref={ref}
      role={role}
      tabIndex={-1}
      aria-disabled={disabled || undefined}
      aria-checked={checkable ? Boolean(checked) : undefined}
      className={cx('glass-menu-item', tone === 'danger' && 'glass-menu-item-danger', className)}
      onClick={() => choose(true)}
      onKeyDown={onKeyDown}
      onKeyUp={onKeyUp}
      onBlur={() => {
        spaceDown.current = false;
      }}
    >
      {checkable && (
        <span className="glass-menu-item-check" aria-hidden="true">
          {checked && <CheckIcon />}
        </span>
      )}
      {renders(icon) && (
        <span className="glass-menu-item-icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <span className="glass-menu-item-label">{children}</span>
    </div>
  );
});

/** The tick of a checked radio or checkbox item. Decorative: aria-checked carries the state. */
function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="m5 12.5 4.5 4.5L19 7.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** An action. Enter or a click runs `onSelect` and closes the menu (unless `keepOpen`). */
export const GlassMenuItem = forwardRef<HTMLDivElement, GlassMenuItemProps>(
  function GlassMenuItem(props, ref) {
    return <MenuItem ref={ref} {...props} role="menuitem" component="GlassMenuItem" />;
  },
);

/** One choice of several (menuitemradio). Shows a tick when `checked`. */
export const GlassMenuRadioItem = forwardRef<HTMLDivElement, GlassMenuRadioItemProps>(
  function GlassMenuRadioItem(props, ref) {
    return <MenuItem ref={ref} {...props} role="menuitemradio" component="GlassMenuRadioItem" />;
  },
);

/** An on/off setting (menuitemcheckbox). Shows a tick when `checked`. */
export const GlassMenuCheckboxItem = forwardRef<HTMLDivElement, GlassMenuCheckboxItemProps>(
  function GlassMenuCheckboxItem(props, ref) {
    return (
      <MenuItem ref={ref} {...props} role="menuitemcheckbox" component="GlassMenuCheckboxItem" />
    );
  },
);

/** A line between groups of items. */
export function GlassMenuSeparator() {
  return <div role="separator" className="glass-menu-separator" />;
}

/** A heading over a group of items. Plain text: the keys pass over it. */
export function GlassMenuLabel({ children }: GlassMenuLabelProps) {
  return <div className="glass-menu-label">{children}</div>;
}
