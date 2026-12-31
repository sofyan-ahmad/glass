import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  type SyntheticEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { cx } from './cx';
import { justOpened } from './dialog';
import type { MenuAlign, MenuSide } from './placeMenu';
import { useIsomorphicLayoutEffect } from './refs';
import { useFloating } from './useFloating';
import { floatingContainer } from './viewport';

export interface GlassPopoverProps {
  open: boolean;
  /** Asks the owner to close it: Esc, a press outside, or Tab past its last control. */
  onClose: () => void;
  /** The element it opens from. Focus returns to it, and a press on it is left to it. */
  anchor: RefObject<HTMLElement | null>;
  /** Names the panel (aria-label). Translate it. Or give `labelledBy`. */
  label?: string;
  /** Id of the element that names the panel, usually the trigger. */
  labelledBy?: string;
  id?: string;
  /** Which edge lines up with the anchor's. Default `center`. */
  align?: MenuAlign;
  /** Where it goes when there is room. Default `bottom`. */
  side?: MenuSide;
  className?: string;
  children?: ReactNode;
}

export interface GlassPopoverHook<T extends HTMLElement = HTMLButtonElement> {
  open: boolean;
  close: () => void;
  /** Spread on the button that opens it. */
  trigger: {
    ref: RefObject<T | null>;
    id: string;
    'aria-haspopup': 'dialog';
    'aria-expanded': boolean;
    'aria-controls'?: string;
    /** Pass the click event on when you call it yourself: it tells a double click apart. */
    onClick: (event?: { detail?: number }) => void;
  };
  /** Spread on <GlassPopover>. */
  popover: {
    open: boolean;
    onClose: () => void;
    anchor: RefObject<T | null>;
    id: string;
    labelledBy: string;
  };
}

/**
 * The trigger and the state for <GlassPopover>. Spread `trigger` and `popover`.
 *
 * A click toggles the popover. The second click of a double click is ignored just after it
 * opens, so it stays open and keeps focus.
 */
export function useGlassPopover<T extends HTMLElement = HTMLButtonElement>(): GlassPopoverHook<T> {
  const ref = useRef<T>(null);
  const baseId = useId();
  const [open, setOpen] = useState(false);
  const openedAt = useRef(0);
  const close = useCallback(() => setOpen(false), []);
  const triggerId = `${baseId}-trigger`;
  const id = `${baseId}-popover`;

  const onClick = (e?: { detail?: number }) => {
    // The second click of the double click that opened it. Its press moved focus to the trigger,
    // where Esc does not reach the panel: focus goes back in.
    if (open && (e?.detail ?? 0) > 1 && justOpened(openedAt.current)) {
      const panel = document.getElementById(id);
      if (panel) focusFirst(panel);
      return;
    }
    if (!open) openedAt.current = performance.now();
    setOpen((was) => !was);
  };

  return {
    open,
    close,
    trigger: {
      ref,
      id: triggerId,
      'aria-haspopup': 'dialog',
      'aria-expanded': open,
      'aria-controls': open ? id : undefined,
      onClick,
    },
    popover: { open, onClose: close, anchor: ref, id, labelledBy: triggerId },
  };
}

const TABBABLE =
  'a[href], button, input, select, textarea, summary, [contenteditable="true"], [tabindex]';

/** Tab stops at a radio group once: at its checked radio, when it has one. */
const passedOver = (panel: HTMLElement, element: HTMLElement) =>
  element instanceof HTMLInputElement &&
  element.type === 'radio' &&
  !element.checked &&
  Array.from(panel.querySelectorAll<HTMLInputElement>('input[type="radio"]:checked')).some(
    (checked) => checked.name === element.name && checked.form === element.form,
  );

/** What Tab stops at inside `panel`, in order. */
const tabbable = (panel: HTMLElement) =>
  Array.from(panel.querySelectorAll<HTMLElement>(TABBABLE)).filter(
    (element) =>
      element.tabIndex >= 0 &&
      !element.matches(':disabled') &&
      !element.closest('[hidden]') &&
      !passedOver(panel, element),
  );

/** Focuses the first tab stop in `panel`, else the panel itself, unless focus is in it already. */
function focusFirst(panel: HTMLElement) {
  if (panel.contains(document.activeElement)) return;
  (tabbable(panel)[0] ?? panel).focus({ preventScroll: true });
}

/** Keeps an event in the panel: React would bubble it through the portal to its parents. */
const stop = (e: SyntheticEvent) => e.stopPropagation();

function PopoverPanel({
  onClose,
  anchor,
  label,
  labelledBy,
  id,
  align = 'center',
  side = 'bottom',
  className,
  children,
}: GlassPopoverProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const latest = useRef({ anchor, onClose });
  latest.current = { anchor, onClose };
  const getAnchor = useCallback(() => latest.current.anchor.current, []);
  const placement = useFloating({ panelRef, getAnchor, align, prefer: side });
  const placed = placement !== null;

  // First focus, once it is placed. An `autoFocus` control in the content has it already.
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (placed && panel) focusFirst(panel);
  }, [placed]);

  // However it closes, focus inside it goes back to the anchor rather than to <body>. A layout
  // effect: its cleanup runs while the panel is still in the page.
  useLayoutEffect(() => {
    const panel = panelRef.current;
    return () => {
      if (panel?.contains(document.activeElement)) getAnchor()?.focus({ preventScroll: true });
    };
  }, [getAnchor]);

  useEffect(() => {
    const onPress = (e: PointerEvent) => {
      const target = e.target as Element;
      if (panelRef.current?.contains(target) || getAnchor()?.contains(target)) return;
      // A menu or tooltip opened from inside the panel renders beside it, not in it.
      if (target.closest('.glass-menu-floating, .glass-tooltip')) return;
      latest.current.onClose();
    };
    document.addEventListener('pointerdown', onPress, true);
    return () => document.removeEventListener('pointerdown', onPress, true);
  }, [getAnchor]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    stop(e);
    if (e.defaultPrevented) return;
    if (e.key === 'Escape') {
      e.preventDefault(); // also keeps a <dialog> around it from closing
      onClose();
      return;
    }
    if (e.key !== 'Tab') return;
    // The panel is last in the page, so Tab would leave the page from it. From the anchor it
    // goes on as if the panel sat right after it.
    const stops = tabbable(e.currentTarget);
    const active = document.activeElement;
    if (e.shiftKey) {
      if (active !== e.currentTarget && active !== stops[0]) return;
      e.preventDefault();
    } else if (active !== stops[stops.length - 1] && stops.length > 0) {
      return;
    }
    getAnchor()?.focus({ preventScroll: true });
    onClose();
  };

  return (
    <div
      ref={panelRef}
      role="dialog"
      id={id}
      aria-label={label}
      aria-labelledby={label ? undefined : labelledBy}
      tabIndex={-1}
      dir={placement ? (placement.rtl ? 'rtl' : 'ltr') : undefined}
      data-side={placement?.side}
      data-glass-no-drag=""
      className={cx('glass-menu', 'glass-menu-floating', 'glass-popover', className)}
      style={{
        top: placement?.top ?? 0,
        left: placement?.left ?? 0,
        maxHeight: placement?.maxHeight,
        // Not `visibility: hidden`: React focuses an `autoFocus` control before the panel is
        // placed, and a hidden one cannot take focus.
        opacity: placement ? undefined : 0,
      }}
      onKeyDown={onKeyDown}
      onClick={stop}
    >
      {children}
    </div>
  );
}

/**
 * A small panel of content or controls next to the element that opened it. The page stays
 * usable (a non-modal dialog): focus moves in, Tab past the end moves on, and Esc, or a press
 * outside, closes it. It follows its anchor while the page scrolls.
 *
 * Rendered into <body>, or into the open <dialog> around its anchor, as <GlassMenu> is: put a
 * theme class (`dark`) on <html>, so it reaches the panel.
 */
export function GlassPopover(props: GlassPopoverProps) {
  const { open, anchor } = props;
  const [container, setContainer] = useState<HTMLElement | null>(null);
  useIsomorphicLayoutEffect(() => {
    setContainer(open ? floatingContainer(anchor.current) : null);
  }, [open, anchor]);
  if (!open || !container) return null;
  return createPortal(<PopoverPanel {...props} />, container);
}
