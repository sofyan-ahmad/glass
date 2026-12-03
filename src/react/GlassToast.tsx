import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FocusEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { CloseIcon } from './CloseIcon';
import { cx } from './cx';

export type GlassToastTone = 'neutral' | 'danger';

export interface GlassToastOptions {
  /** `danger` is announced at once (role="alert") and stays until dismissed. */
  tone?: GlassToastTone;
  /**
   * How long a neutral toast stays (ms). Default 5000. `Infinity` or 0 keeps it until it is
   * dismissed. Ignored for `danger`, which always stays.
   */
  duration?: number;
}

export interface GlassToastsProps {
  /** Accessible name of the dismiss button. Translate it. */
  dismissLabel?: string;
  /** Where the stack sits. Default `top`. */
  position?: 'top' | 'bottom';
  className?: string;
}

interface ToastRecord {
  id: number;
  message: ReactNode;
  tone: GlassToastTone;
  duration: number;
}

/** Toasts on screen at once. A fourth pushes one out (see `trim`). */
const MAX_TOASTS = 3;
const DEFAULT_DURATION_MS = 5000;
/** setTimeout fires at once for anything longer (it overflows a 32-bit int). */
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

// One store per page: `toast()` can be called from anywhere, without a context.
let toasts: readonly ToastRecord[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const NONE: readonly ToastRecord[] = [];

const emit = () => {
  for (const listener of listeners) listener();
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const getSnapshot = () => toasts;
// The server never has toasts: they come from what a person does in the browser.
const getServerSnapshot = () => NONE;

/**
 * Keeps the stack to MAX_TOASTS. The oldest neutral toast goes first, so news never pushes
 * out an error nobody has dismissed; only when all are errors does the oldest error go.
 */
function trim(list: ToastRecord[]): ToastRecord[] {
  while (list.length > MAX_TOASTS) {
    const neutral = list.findIndex((t) => t.tone !== 'danger');
    list.splice(neutral === -1 ? 0 : neutral, 1);
  }
  return list;
}

/** Shows a toast in the mounted <GlassToasts />. Returns its id, for `dismissToast(id)`. */
export function toast(message: ReactNode, options: GlassToastOptions = {}): number {
  const { tone = 'neutral', duration = DEFAULT_DURATION_MS } = options;
  const id = nextId++;
  toasts = trim([...toasts, { id, message, tone, duration }]);
  emit();
  return id;
}

/** Removes the toast with this id, or every toast when called without one. */
export function dismissToast(id?: number): void {
  const next = id === undefined ? NONE : toasts.filter((t) => t.id !== id);
  if (next.length === toasts.length) return;
  toasts = next;
  emit();
}

/** Whether a toast leaves by itself. Danger never does: APG, "avoid alerts that disappear". */
const leavesByItself = ({ tone, duration }: ToastRecord) =>
  tone !== 'danger' && Number.isFinite(duration) && duration > 0;

function Toast({ item, dismissLabel }: { item: ToastRecord; dismissLabel: string }) {
  const { id, tone, message } = item;
  const timed = leavesByItself(item);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  // Time left on the clock, so a pause resumes where it stopped rather than starting over.
  const remaining = useRef(item.duration);
  // Paused while read or used (WCAG 2.2.1): the pointer is on it, or focus is inside it.
  const paused = hovered || focused;

  useEffect(() => {
    if (!timed || paused) return;
    const started = Date.now();
    const timer = setTimeout(() => dismissToast(id), Math.min(remaining.current, MAX_TIMEOUT_MS));
    return () => {
      clearTimeout(timer);
      remaining.current -= Date.now() - started;
    };
  }, [id, timed, paused]);

  const onBlur = (e: FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
  };

  return (
    <div
      className={cx('glass-toast', tone === 'danger' && 'glass-toast-danger')}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={onBlur}
    >
      <div className="glass-toast-message">{message}</div>
      {/* A toast that stays needs a way to go. One that leaves by itself needs none. */}
      {!timed && (
        <button
          type="button"
          className="glass-toast-dismiss"
          aria-label={dismissLabel}
          onClick={() => dismissToast(id)}
        >
          <CloseIcon />
        </button>
      )}
    </div>
  );
}

/**
 * Where `toast()` shows up. Mount it once, near the root of the app.
 *
 * Two live regions are always in the page, so assistive tech is already listening when a
 * toast arrives: neutral toasts go in `role="status"` (read when the person is idle), danger
 * toasts in `role="alert"` (read at once). `aria-atomic="false"` overrides the roles' default,
 * so a new toast is read on its own rather than with the ones already showing.
 *
 * Toasts never take focus. Neutral ones leave after `duration`, pausing while hovered or
 * focused; danger ones stay until dismissed. Rendered into <body> after mount, so the server
 * render and hydration match.
 */
export function GlassToasts({
  dismissLabel = 'Dismiss',
  position = 'top',
  className,
}: GlassToastsProps) {
  const items = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  const renderToast = (item: ToastRecord) => (
    <Toast key={item.id} item={item} dismissLabel={dismissLabel} />
  );
  return createPortal(
    <div className={cx('glass-toasts', position === 'bottom' && 'glass-toasts-bottom', className)}>
      <div role="status" aria-atomic="false" className="glass-toasts-region">
        {items.filter((t) => t.tone !== 'danger').map(renderToast)}
      </div>
      <div role="alert" aria-atomic="false" className="glass-toasts-region">
        {items.filter((t) => t.tone === 'danger').map(renderToast)}
      </div>
    </div>,
    document.body,
  );
}
