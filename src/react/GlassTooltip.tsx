import {
  cloneElement,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { cx } from './cx';
import type { MenuSide } from './placeMenu';
import { useFloating } from './useFloating';
import { floatingContainer } from './viewport';

/** How long the pointer rests on the element before the tooltip shows (ms). */
export const TOOLTIP_OPEN_MS = 450;
/** How long it stays after the pointer left, so the pointer can cross the gap to it (ms). */
export const TOOLTIP_CLOSE_MS = 120;

export interface GlassTooltipProps {
  /** Short text. Nothing to press in it: use <GlassPopover> for that. */
  content: ReactNode;
  /** Where it goes when there is room. Default `top`. */
  side?: MenuSide;
  /** One focusable element, such as a button or a link. */
  children: ReactElement<{ 'aria-describedby'?: string }>;
  className?: string;
}

interface TooltipBubbleProps {
  id: string;
  side: MenuSide;
  getAnchor: () => Element | null;
  onEnter: () => void;
  onLeave: () => void;
  className?: string;
  children: ReactNode;
}

function TooltipBubble({
  id,
  side,
  getAnchor,
  onEnter,
  onLeave,
  className,
  children,
}: TooltipBubbleProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const placement = useFloating({ panelRef, getAnchor, align: 'center', prefer: side });
  return (
    <div
      ref={panelRef}
      id={id}
      role="tooltip"
      dir={placement ? (placement.rtl ? 'rtl' : 'ltr') : undefined}
      className={cx('glass-tooltip', className)}
      style={{
        top: placement?.top ?? 0,
        left: placement?.left ?? 0,
        visibility: placement ? undefined : 'hidden',
      }}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
    >
      {children}
    </div>
  );
}

/**
 * A short description that shows when the pointer rests on an element, or at once when the
 * keyboard focuses it. The element keeps its own name; the tooltip describes it
 * (aria-describedby), so give an icon button an `aria-label` too.
 *
 * As WCAG 1.4.13 asks, Esc hides it, the pointer can move onto it, and it stays until the
 * pointer or focus leaves. A touch screen has no hover, so it does not show there on a tap:
 * never put anything in it that people need.
 */
export function GlassTooltip({ content, side = 'top', children, className }: GlassTooltipProps) {
  const id = useId();
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const open = container !== null;

  const getAnchor = useCallback(() => wrapperRef.current?.firstElementChild ?? null, []);
  const cancel = () => clearTimeout(timer.current);
  const show = () => {
    cancel();
    setContainer(floatingContainer(wrapperRef.current));
  };
  const hide = useCallback(() => {
    clearTimeout(timer.current);
    setContainer(null);
  }, []);
  const later = (action: () => void, ms: number) => {
    cancel();
    timer.current = setTimeout(action, ms);
  };

  /** The pointer left. The tooltip stays while the keyboard's focus is still on the element. */
  const leave = () => {
    if (wrapperRef.current?.querySelector(':focus-visible')) cancel();
    else later(hide, TOOLTIP_CLOSE_MS);
  };

  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    if (!open) return;
    // On the document: with a mouse, focus may be anywhere. Capture and preventDefault, so this
    // Esc hides the tooltip and does not also close a dialog around it.
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      hide();
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [open, hide]);

  const own = children.props['aria-describedby'];
  return (
    <>
      {/* display: contents: the wrapper hears the events and takes no part in the layout. */}
      <span
        ref={wrapperRef}
        style={{ display: 'contents' }}
        onPointerEnter={(e: PointerEvent) => {
          if (e.pointerType !== 'touch') later(show, TOOLTIP_OPEN_MS);
        }}
        onPointerLeave={leave}
        // The press says what the element does; the tooltip would only cover the result.
        onPointerDown={hide}
        onFocus={(e: FocusEvent) => {
          if (e.target.matches(':focus-visible')) show();
        }}
        onBlur={hide}
      >
        {cloneElement(children, {
          'aria-describedby': [own, open && id].filter(Boolean).join(' ') || undefined,
        })}
      </span>
      {container &&
        createPortal(
          <TooltipBubble
            id={id}
            side={side}
            getAnchor={getAnchor}
            onEnter={cancel}
            onLeave={leave}
            className={className}
          >
            {content}
          </TooltipBubble>,
          container,
        )}
    </>
  );
}
