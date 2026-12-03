import {
  useEffect,
  useId,
  useRef,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react';
import { cx } from './cx';
import { useSwipeToClose } from './swipe';

export interface GlassSheetProps {
  open: boolean;
  /** Called when the person closes it: the close button, a swipe down, Esc or a tap outside. */
  onClose: () => void;
  /** Names the dialog (aria-labelledby). */
  title: ReactNode;
  /** Small line above the title, e.g. "About event". */
  eyebrow?: ReactNode;
  /** Accessible name of the close button. Translate it. */
  closeLabel?: string;
  /** Pull down to close in the phone (bottom sheet) layout. Default true. */
  swipeToClose?: boolean;
  /** Content pinned under the scrolling body, e.g. actions. */
  footer?: ReactNode;
  children?: ReactNode;
  className?: string;
  bodyClassName?: string;
}

/** Light dismiss is native where `closedby` is supported; elsewhere it is done below. */
const needsLightDismissFallback = () =>
  typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype);

const isOutside = (e: ReactMouseEvent<HTMLDialogElement>) => {
  const r = e.currentTarget.getBoundingClientRect();
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
};

function CloseIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6 18 18 6M6 6l12 12"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * A modal sheet on a native <dialog>: the browser makes the page inert, keeps focus inside,
 * closes on Esc and returns focus to the opener. Centred from 640px up; on phones a bottom
 * sheet with a grabber that can be pulled down to close. On phones the ✕ is hidden, like a
 * native sheet: a tap outside is the single-tap alternative to the swipe (WCAG 2.5.1 and
 * 2.5.7), and the button stays for screen readers and keyboards.
 *
 * Opening focuses the dialog itself rather than the close button, so screen readers start
 * at the title and no focus ring flashes on the ✕ for touch users.
 */
export function GlassSheet({
  open,
  onClose,
  title,
  eyebrow,
  closeLabel = 'Close',
  swipeToClose = true,
  footer,
  children,
  className,
  bodyClassName,
}: GlassSheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const pressedOutside = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || open === dialog.hasAttribute('open')) return;
    // Feature-checked: older engines and jsdom lack showModal/close.
    if (open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
      dialog.focus({ preventScroll: true });
      if (bodyRef.current) bodyRef.current.scrollTop = 0;
    } else if (typeof dialog.close === 'function') {
      dialog.close();
    } else {
      dialog.removeAttribute('open');
    }
  }, [open]);

  useSwipeToClose(dialogRef, { enabled: open && swipeToClose, scrollRef: bodyRef, onClose });

  return (
    <dialog
      ref={dialogRef}
      // Not yet in React's types; React passes it through as an attribute.
      {...{ closedby: 'any' }}
      tabIndex={-1}
      aria-labelledby={titleId}
      // Esc or light dismiss closed it; when `open` is already false the page closed it.
      onClose={() => {
        if (open) onClose();
      }}
      // Without `closedby`: close only when both the press and the release are outside the
      // box, so a text selection dragged onto the backdrop does not dismiss.
      onPointerDown={(e) => {
        pressedOutside.current = needsLightDismissFallback() && isOutside(e);
      }}
      onPointerUp={(e) => {
        if (pressedOutside.current && isOutside(e)) onClose();
        pressedOutside.current = false;
      }}
      className={cx('glass-dialog', className)}
    >
      {swipeToClose && <div className="glass-dialog-grabber" aria-hidden="true" />}
      <header className="glass-dialog-header">
        <div className="glass-dialog-heading">
          {eyebrow && <p className="glass-dialog-eyebrow">{eyebrow}</p>}
          <h2 id={titleId} className="glass-dialog-title">
            {title}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="glass-dialog-close"
        >
          <CloseIcon />
        </button>
      </header>
      <div ref={bodyRef} className={cx('glass-dialog-body', bodyClassName)}>
        {children}
      </div>
      {footer && <div className="glass-dialog-footer">{footer}</div>}
    </dialog>
  );
}
