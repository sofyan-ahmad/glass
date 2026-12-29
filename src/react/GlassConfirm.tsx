import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type SyntheticEvent,
} from 'react';
import { cx } from './cx';
import { canShowModal, closeDialog, openDialog } from './dialog';
import { GlassButton, type GlassButtonVariant } from './GlassButton';
import { renders } from './node';
import { useIsomorphicLayoutEffect } from './refs';

export type GlassConfirmTone = 'neutral' | 'danger' | 'success';

const CONFIRM_VARIANT: Record<GlassConfirmTone, GlassButtonVariant> = {
  neutral: 'primary',
  danger: 'danger',
  success: 'success',
};

/** How long a second click can still belong to the opener's: past the usual 500 ms double click. */
const DOUBLE_CLICK_MS = 700;

export interface GlassConfirmProps {
  open: boolean;
  /** The confirm button. */
  onConfirm: () => void;
  /** The cancel button, Esc, or any other way the dialog is closed without confirming. */
  onCancel: () => void;
  /** The question. Names the dialog (aria-labelledby). */
  title: ReactNode;
  /** What happens if they confirm. Describes the dialog (aria-describedby). */
  message?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /**
   * `danger` for what is hard to undo: a red confirm button, and focus starts on Cancel.
   * `success` for a positive outcome (publish, approve): a green confirm button, and focus
   * starts on it, as with `neutral`.
   */
  tone?: GlassConfirmTone;
  confirmDisabled?: boolean;
  /** Shown between the message and the buttons: more details, or an input. */
  children?: ReactNode;
  className?: string;
}

/** What `confirm()` of `useGlassConfirm` takes: the dialog's text and tone, and `details`. */
export interface GlassConfirmOptions extends Pick<
  GlassConfirmProps,
  'title' | 'message' | 'confirmLabel' | 'cancelLabel' | 'tone'
> {
  /** Shown between the message and the buttons, like `children` of <GlassConfirm>. */
  details?: ReactNode;
}

export interface GlassConfirmHook {
  /** Asks, and resolves with the answer: true for confirm, false for anything else. */
  confirm: (options: GlassConfirmOptions) => Promise<boolean>;
  /** Render it once, anywhere in the component. */
  dialog: ReactNode;
}

/**
 * A confirmation on a native <dialog> (APG alertdialog): the page goes inert, focus stays
 * inside and returns to the opener on close. It must be answered: Esc cancels, a tap on the
 * backdrop does nothing.
 *
 * Focus starts on the confirm button (for `neutral` and `success`), or on Cancel when `tone`
 * is `danger` (or confirm is disabled), so a stray Enter never does the irreversible thing.
 * An element in `children` with `autoFocus` (or `autofocus`) keeps focus instead.
 *
 * The confirm button ignores the second click of a double click just after it opens.
 */
export function GlassConfirm({
  open,
  onConfirm,
  onCancel,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'neutral',
  confirmDisabled = false,
  children,
  className,
}: GlassConfirmProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const detailsRef = useRef<HTMLDivElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const openedAt = useRef(0);
  const titleId = useId();
  const messageId = useId();
  const hasMessage = renders(message);
  // The content mounts only once the dialog is open. React focuses an `autoFocus` element as
  // it mounts, and that fails in a closed dialog.
  const [shown, setShown] = useState(false);

  useIsomorphicLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const isOpen = dialog.hasAttribute('open');
    if (open && !isOpen) {
      openDialog(dialog);
      openedAt.current = performance.now();
    }
    if (!open && isOpen) closeDialog(dialog);
    setShown(open);
  }, [open]);

  // Initial focus, once the content is in. Only when it opens: later renders leave focus be.
  useIsomorphicLayoutEffect(() => {
    if (!shown) return;
    const details = detailsRef.current;
    if (details?.contains(document.activeElement)) return; // `autoFocus` in children
    const marked = details?.querySelector<HTMLElement>('[autofocus]');
    if (marked) {
      marked.focus();
      return;
    }
    const safest = tone === 'danger' || confirmDisabled ? cancelRef : confirmRef;
    safest.current?.focus();
  }, [shown]);

  // Esc and other close requests: keep the dialog open and let the owner close it via `open`.
  const handleCancel = (e: SyntheticEvent<HTMLDialogElement>) => {
    e.preventDefault();
    onCancel();
  };

  // Closed anyway while `open` is still true: the browser may refuse to keep it open (Chrome
  // after repeated Esc presses), or a <form method="dialog"> inside closed it. The attribute
  // check skips a stale close event when the dialog was closed and opened again in one go.
  const handleClose = () => {
    if (open && !dialogRef.current?.hasAttribute('open')) onCancel();
  };

  // Without showModal there is no native Esc, so it is done here.
  const handleKeyDown = (e: KeyboardEvent<HTMLDialogElement>) => {
    if (e.key !== 'Escape' || e.defaultPrevented || canShowModal(e.currentTarget)) return;
    e.preventDefault();
    onCancel();
  };

  return (
    <dialog
      ref={dialogRef}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={hasMessage ? messageId : undefined}
      tabIndex={-1}
      onCancel={handleCancel}
      onClose={handleClose}
      onKeyDown={handleKeyDown}
      className={cx('glass-confirm', className)}
    >
      {shown && (
        <>
          <h2 id={titleId} className="glass-confirm-title">
            {title}
          </h2>
          {hasMessage && (
            <div id={messageId} className="glass-confirm-message">
              {message}
            </div>
          )}
          {renders(children) && (
            <div ref={detailsRef} className="glass-confirm-details">
              {children}
            </div>
          )}
          <div className="glass-confirm-actions">
            <GlassButton ref={cancelRef} onClick={onCancel}>
              {cancelLabel}
            </GlassButton>
            <GlassButton
              ref={confirmRef}
              variant={CONFIRM_VARIANT[tone]}
              disabled={confirmDisabled}
              onClick={(e) => {
                // The second click of a double click on the opener can land here, before the
                // question has been read. Only just after it opens: later, a fast second click
                // is a retry. A click from the keyboard has detail 0.
                const justOpened = performance.now() - openedAt.current < DOUBLE_CLICK_MS;
                if (e.detail > 1 && justOpened) return;
                onConfirm();
              }}
            >
              {confirmLabel}
            </GlassButton>
          </div>
        </>
      )}
    </dialog>
  );
}

interface ConfirmRequest {
  options: GlassConfirmOptions;
  resolve: (confirmed: boolean) => void;
}

/**
 * `await confirm({ title })` instead of wiring `open` state. Render `dialog` once.
 *
 * Each promise resolves exactly once: true on confirm, false on cancel, when a newer
 * `confirm()` replaces it, or when the component unmounts.
 */
export function useGlassConfirm(): GlassConfirmHook {
  // The options stay after the dialog closes, so nothing in it changes in the frame it closes.
  const [state, setState] = useState<{ open: boolean; options: GlassConfirmOptions }>({
    open: false,
    options: { title: '' },
  });
  // The request waiting for an answer, and one waiting for the dialog to close first.
  const pending = useRef<ConfirmRequest | null>(null);
  const queued = useRef<ConfirmRequest | null>(null);

  const answer = useCallback((confirmed: boolean) => {
    const request = pending.current;
    if (!request) return;
    pending.current = null;
    request.resolve(confirmed);
    setState((s) => ({ ...s, open: false }));
  }, []);

  const confirm = useCallback(
    (options: GlassConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        const request = { options, resolve };
        const previous = pending.current;
        pending.current = request;
        if (!previous) {
          setState({ open: true, options });
          return;
        }
        // One question at a time: the earlier one counts as cancelled. The dialog closes and
        // opens again, so focus starts over and still returns to the opener in the end.
        previous.resolve(false);
        queued.current = request;
        setState((s) => ({ ...s, open: false }));
      }),
    [],
  );

  // Every commit, not on `open` alone: two calls in one batch never commit an open dialog.
  useIsomorphicLayoutEffect(() => {
    const next = queued.current;
    if (state.open || !next) return;
    queued.current = null;
    setState({ open: true, options: next.options });
  });

  useEffect(
    () => () => {
      pending.current?.resolve(false);
      pending.current = null;
      queued.current = null;
    },
    [],
  );

  const { title, message, confirmLabel, cancelLabel, tone, details } = state.options;
  const dialog = (
    <GlassConfirm
      open={state.open}
      onConfirm={() => answer(true)}
      onCancel={() => answer(false)}
      title={title}
      message={message}
      confirmLabel={confirmLabel}
      cancelLabel={cancelLabel}
      tone={tone}
    >
      {details}
    </GlassConfirm>
  );
  return { confirm, dialog };
}
