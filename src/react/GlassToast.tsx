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

export type GlassToastTone = 'neutral' | 'success' | 'danger';

/** What `toast()` returns and `id` takes. Ids `toast()` makes up are numbers. */
export type GlassToastId = number | string;

export interface GlassToastOptions {
  /**
   * `success` is green and otherwise like `neutral`. `danger` is announced at once
   * (role="alert") and stays until dismissed, unless <GlassToasts> has a `dangerDuration`.
   */
  tone?: GlassToastTone;
  /**
   * How long a neutral or success toast stays (ms). Default 5000, or `Infinity` for a busy
   * one. `Infinity` or 0 keeps it until it is dismissed.
   *
   * Ignored for `danger`, which stays, unless <GlassToasts> has a `dangerDuration`: then it
   * is how long this danger toast stays instead (5000 at least), so `Infinity` keeps an error
   * nobody may miss.
   */
  duration?: number;
  /**
   * Replaces the toast showing with this id, in its place in the stack, or shows a new one
   * with it. Use a string of your own, or an id `toast()` returned: made-up ids are numbers.
   */
  id?: GlassToastId;
  /**
   * Shows a spinner before the message: work in progress. Stays until replaced or dismissed,
   * unless it is given a `duration`.
   */
  busy?: boolean;
}

export interface GlassToastsProps {
  /** Accessible name of the dismiss button. Translate it. */
  dismissLabel?: string;
  /** Where the stack sits. Default `top`. */
  position?: 'top' | 'bottom';
  /**
   * Lets danger toasts leave by themselves after this long (ms, 5000 at least), unless a
   * toast has a `duration` of its own. Leave it out (the default; `Infinity` or 0 is the
   * same) and they stay until dismissed.
   *
   * Opting in departs from the ARIA Authoring Practices alert pattern ("avoid designing
   * alerts that disappear automatically"), and an error that is shown nowhere else and cannot
   * be got again can fail WCAG 2.2.1 (Timing Adjustable). Use it for errors the page also
   * shows, or that come back when the person tries again; give any other error
   * `duration: Infinity`. What softens it: the toast keeps its dismiss button, its clock
   * stops while the pointer is on it or focus is inside it, a touch on it keeps it until
   * dismissed, and no clock runs while the page is hidden or its window is not in front.
   */
  dangerDuration?: number;
  className?: string;
}

interface ToastRecord {
  id: GlassToastId;
  /** New for every record, so a toast that replaces another mounts afresh (see `toast`). */
  key: number;
  message: ReactNode;
  tone: GlassToastTone;
  busy: boolean;
  /** The `duration` the caller gave, if any (see `stayFor`). */
  duration: number | undefined;
}

/** Toasts on screen at once. A fourth pushes one out (see `trim`). */
const MAX_TOASTS = 3;
const DEFAULT_DURATION_MS = 5000;
/** An error that leaves by itself stays at least this long: time to notice it and read it. */
const MIN_DANGER_DURATION_MS = 5000;
/** setTimeout fires at once for anything longer (it overflows a 32-bit int). */
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

// One store per page: `toast()` can be called from anywhere, without a context.
let toasts: readonly ToastRecord[] = [];
let nextId = 1;
let nextKey = 1;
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
 * Keeps the stack to MAX_TOASTS. The oldest toast that is not an error goes first, so news
 * never pushes out an error nobody has dismissed; only when all are errors does the oldest
 * error go.
 */
function trim(list: ToastRecord[]): ToastRecord[] {
  while (list.length > MAX_TOASTS) {
    const neutral = list.findIndex((t) => t.tone !== 'danger');
    list.splice(neutral === -1 ? 0 : neutral, 1);
  }
  return list;
}

/** The next made-up id, skipping any a caller has given a toast that is still showing. */
function newId(): number {
  let id = nextId++;
  while (toasts.some((t) => t.id === id)) id = nextId++;
  return id;
}

/**
 * Shows a toast in the mounted <GlassToasts />. Returns its id, for `toast.dismiss(id)` or
 * for `id` to replace it.
 *
 * A replacement keeps the old toast's place in the stack but mounts as a new node: live
 * regions read nodes that are added more reliably than text that changes, and its clock
 * starts over from the new duration. A new tone can move it to the other live region.
 */
function showToast(message: ReactNode, options: GlassToastOptions = {}): GlassToastId {
  const { tone = 'neutral', busy = false, duration } = options;
  const id = options.id ?? newId();
  const record: ToastRecord = { id, key: nextKey++, message, tone, busy, duration };
  const at = toasts.findIndex((t) => t.id === id);
  toasts = at === -1 ? trim([...toasts, record]) : toasts.map((t, i) => (i === at ? record : t));
  emit();
  return id;
}

/** Removes the toast with this id, or every toast when called without one. */
export function dismissToast(id?: GlassToastId): void {
  const next = id === undefined ? NONE : toasts.filter((t) => t.id !== id);
  if (next.length === toasts.length) return;
  toasts = next;
  emit();
}

/**
 * Shows a toast in the mounted <GlassToasts />: `toast(message, options)`, or one of the
 * shorthands below. The tone or spinner a shorthand names wins over `tone` or `busy` in its
 * options.
 */
export const toast = Object.assign(showToast, {
  /** A green toast that leaves by itself, like a neutral one. */
  success: (message: ReactNode, options?: GlassToastOptions): GlassToastId =>
    showToast(message, { ...options, tone: 'success' }),
  /**
   * A `danger` toast: announced at once, and it stays until dismissed (or for the
   * `dangerDuration` of <GlassToasts>).
   */
  error: (message: ReactNode, options?: GlassToastOptions): GlassToastId =>
    showToast(message, { ...options, tone: 'danger' }),
  /** A busy toast, with a spinner. Give it an `id` to replace it with the outcome later. */
  loading: (message: ReactNode, options?: GlassToastOptions): GlassToastId =>
    showToast(message, { ...options, busy: true }),
  /** Same as `dismissToast`. */
  dismiss: dismissToast,
});

/**
 * Removes this one record. By record, not id: a toast replaced while its clock ran out must
 * not take its replacement with it.
 */
function remove(record: ToastRecord): void {
  if (!toasts.includes(record)) return;
  toasts = toasts.filter((t) => t !== record);
  emit();
}

/** Whether this many ms is a time after which a toast leaves by itself. */
const leaves = (ms: number | undefined): ms is number =>
  ms !== undefined && Number.isFinite(ms) && ms > 0;

/**
 * How long a toast stays (ms). A danger toast stays for good (APG, "avoid alerts that
 * disappear") unless the app asked for a `dangerDuration`. Its own `duration` then wins, a
 * busy one still waits for its outcome, and none leaves before MIN_DANGER_DURATION_MS.
 */
function stayFor({ tone, busy, duration }: ToastRecord, dangerDuration: number | undefined) {
  if (tone !== 'danger') return duration ?? (busy ? Infinity : DEFAULT_DURATION_MS);
  if (!leaves(dangerDuration)) return Infinity;
  const own = duration ?? (busy ? Infinity : dangerDuration);
  return leaves(own) ? Math.max(own, MIN_DANGER_DURATION_MS) : Infinity;
}

/**
 * Whether the person can see the page and its window is in front. From events, not
 * document.hasFocus(): a page that never had focus (an embedded one, a test) still counts.
 */
function usePageActive(): boolean {
  const [active, setActive] = useState(true);
  useEffect(() => {
    let inFront = true;
    const update = () => setActive(inFront && document.visibilityState !== 'hidden');
    const onFocus = () => {
      inFront = true;
      update();
    };
    const onBlur = () => {
      inFront = false;
      update();
    };
    update();
    document.addEventListener('visibilitychange', update);
    window.addEventListener('focus', onFocus);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('blur', onBlur);
    };
  }, []);
  return active;
}

interface ToastProps {
  item: ToastRecord;
  dismissLabel: string;
  dangerDuration: number | undefined;
  pageActive: boolean;
}

function Toast({ item, dismissLabel, dangerDuration, pageActive }: ToastProps) {
  const { tone, busy, message } = item;
  const duration = stayFor(item, dangerDuration);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  // A finger has no hover to stop the clock with: a touch on an error keeps it instead.
  const [kept, setKept] = useState(false);
  const timed = leaves(duration) && !kept;
  // Time used up on the clock, so a pause resumes where it stopped rather than starting over.
  const elapsed = useRef(0);
  // Stopped while read or used: the pointer is on it, or focus is inside it. This helps with
  // WCAG 2.2.1; it is not one of the ways that criterion lists to meet it.
  const paused = hovered || focused;

  useEffect(() => {
    if (!timed) return;
    if (!pageActive) {
      // Nobody is looking. Back on the page, the toast gets its whole time again.
      elapsed.current = 0;
      return;
    }
    if (paused) return;
    const started = Date.now();
    const left = Math.max(duration - elapsed.current, 0);
    const timer = setTimeout(() => remove(item), Math.min(left, MAX_TIMEOUT_MS));
    return () => {
      clearTimeout(timer);
      elapsed.current += Date.now() - started;
    };
  }, [item, timed, paused, pageActive, duration]);

  const onBlur = (e: FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
  };

  return (
    <div
      className={cx(
        'glass-toast',
        tone === 'success' && 'glass-toast-success',
        tone === 'danger' && 'glass-toast-danger',
      )}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onPointerDown={(e) => {
        if (e.pointerType === 'touch' && tone === 'danger') setKept(true);
      }}
      onFocus={() => setFocused(true)}
      onBlur={onBlur}
    >
      {/* No aria-busy: assistive tech may hold back what a busy region says. */}
      {busy && <span className="glass-toast-spinner" aria-hidden="true" />}
      <div className="glass-toast-message">{message}</div>
      {/* A toast that stays needs a way to go. One that leaves by itself needs none, except
          an error: its button is also what focus rests on to stop the clock. */}
      {(!timed || tone === 'danger') && (
        <button
          type="button"
          className="glass-toast-dismiss"
          aria-label={dismissLabel}
          onClick={() => remove(item)}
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
 * toast arrives: neutral, success and busy toasts go in `role="status"` (read when the person
 * is idle), danger toasts in `role="alert"` (read at once). `aria-atomic="false"` overrides
 * the roles' default, so a new toast is read on its own rather than with the ones already
 * showing.
 *
 * Toasts never take focus. Neutral and success ones leave after `duration`, pausing while
 * hovered or focused; busy ones stay until replaced or dismissed, danger ones until
 * dismissed (or for `dangerDuration`, when the app asks for one). No clock runs while the
 * page is hidden or its window is not in front; back on the page, each toast gets its whole
 * time again. Rendered into <body> after mount, so the server render and hydration match.
 */
export function GlassToasts({
  dismissLabel = 'Dismiss',
  position = 'top',
  dangerDuration,
  className,
}: GlassToastsProps) {
  const items = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [mounted, setMounted] = useState(false);
  const pageActive = usePageActive();
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  const renderToast = (item: ToastRecord) => (
    <Toast
      key={item.key}
      item={item}
      dismissLabel={dismissLabel}
      dangerDuration={dangerDuration}
      pageActive={pageActive}
    />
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
