import {
  Fragment,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import { CloseIcon } from './CloseIcon';
import { cx } from './cx';
import { closeDialog, justOpened, openDialog } from './dialog';
import { renders } from './node';
import { rankCommands } from './rankCommands';

export interface GlassCommandItem {
  /** Unique in the list. */
  id: string;
  /** Names the command, and is what the search looks at. */
  label: string;
  /** Other words people may type for it. */
  keywords?: readonly string[];
  /** The heading it is listed under. */
  group?: string;
  hint?: ReactNode;
  icon?: ReactNode;
  /** The keys that run it elsewhere ("⌘N"). Shown only: binding them is up to the app. */
  shortcut?: string;
  disabled?: boolean;
  onSelect: () => void;
}

export interface GlassCommandProps {
  open: boolean;
  /** Called when the person closes it (Esc, a press outside) or runs a command. */
  onClose: () => void;
  items: readonly GlassCommandItem[];
  /** Names the palette and its input. Translate it. */
  label?: string;
  placeholder?: string;
  /** Shown when nothing matches. */
  emptyLabel?: ReactNode;
  /** The number of matches in words, read to screen readers as the person types. */
  countLabel?: (count: number) => string;
  /** Names the ✕ button. Translate it. Default 'Close'. */
  closeLabel?: string;
  className?: string;
}

interface Group {
  name: string | undefined;
  items: GlassCommandItem[];
}

/** The items under their headings. A group stands where its first item does. */
function groupItems(items: readonly GlassCommandItem[]): Group[] {
  const groups = new Map<string | undefined, Group>();
  for (const item of items) {
    const group = groups.get(item.group);
    if (group) group.items.push(item);
    else groups.set(item.group, { name: item.group, items: [item] });
  }
  return [...groups.values()];
}

const englishCount = (count: number) => (count === 1 ? '1 result' : `${count} results`);

/**
 * Calls `onPress` on ⌘K (Mac) or Ctrl+K, wherever focus is. `key` changes the letter.
 *
 *   useGlassCommandKey(() => setOpen((open) => !open));
 */
export function useGlassCommandKey(onPress: () => void, key = 'k'): void {
  const latest = useRef(onPress);
  latest.current = onPress;
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Autofill sends keydown events that have no key.
      if (e.key?.toLowerCase() !== key.toLowerCase() || e.altKey || e.shiftKey || e.repeat) return;
      if (e.metaKey === e.ctrlKey) return; // one of the two, not both or neither
      e.preventDefault(); // the browser's own search box
      latest.current();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [key]);
}

function Palette({
  onRun,
  onClose,
  items,
  label,
  placeholder,
  emptyLabel,
  countLabel,
  closeLabel,
}: Required<
  Pick<GlassCommandProps, 'items' | 'label' | 'emptyLabel' | 'countLabel' | 'closeLabel'>
> &
  Pick<GlassCommandProps, 'placeholder' | 'onClose'> & {
    onRun: (item: GlassCommandItem) => void;
  }) {
  const id = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<string | undefined>();

  const groups = useMemo(() => groupItems(rankCommands(items, query)), [items, query]);
  const listed = groups.flatMap((group) => group.items);
  const enabled = listed.filter((item) => !item.disabled);
  // The first match is ready to run, so typing then Enter is enough.
  const active = enabled.find((item) => item.id === chosen) ?? enabled[0];
  const optionId = (item: GlassCommandItem) => `${id}-option-${listed.indexOf(item)}`;
  const activeId = active && optionId(active);

  useEffect(() => {
    if (!activeId) return;
    const option = document.getElementById(activeId);
    // The first item brings its heading into view too. Feature-checked: jsdom has none.
    if (activeId.endsWith('-0') && listRef.current) listRef.current.scrollTop = 0;
    else option?.scrollIntoView?.({ block: 'nearest' });
  }, [activeId]);

  const onKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    // While an input method composes, the arrows and Enter belong to it. Safari ends the
    // composition before the keydown of the Enter that did so, and marks that key with 229.
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      if (active && !e.repeat) onRun(active);
      return;
    }
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (step === 0 || !active) return;
    e.preventDefault(); // the caret stays where it is
    const next = (enabled.indexOf(active) + step + enabled.length) % enabled.length;
    setChosen(enabled[next]?.id);
  };

  return (
    <>
      <div className="glass-command-head">
        <input
          // The one control of a dialog the person just asked for.
          autoFocus
          type="text"
          role="combobox"
          aria-label={label}
          aria-expanded={listed.length > 0}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          placeholder={placeholder}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="go"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setChosen(undefined);
          }}
          onKeyDown={onKeyDown}
          className="glass-command-input"
        />
        <button
          type="button"
          aria-label={closeLabel}
          className="glass-command-close"
          onClick={onClose}
        >
          <CloseIcon />
        </button>
      </div>
      <div
        ref={listRef}
        id={`${id}-list`}
        role="listbox"
        aria-label={label}
        hidden={listed.length === 0}
        className="glass-command-list"
        // A browser makes a scrolling box a Tab stop, and the keys do nothing here.
        tabIndex={-1}
        // The input keeps focus, so typing goes on after a press in the list.
        onMouseDown={(e) => e.preventDefault()}
      >
        {groups.map((group, index) => {
          const options = group.items.map((item) => (
            <div
              key={item.id}
              id={optionId(item)}
              role="option"
              aria-selected={item === active}
              aria-disabled={item.disabled || undefined}
              className="glass-command-item"
              onPointerMove={() => {
                if (!item.disabled && item !== active) setChosen(item.id);
              }}
              onClick={() => {
                if (!item.disabled) onRun(item);
              }}
            >
              {renders(item.icon) && (
                <span className="glass-command-item-icon" aria-hidden="true">
                  {item.icon}
                </span>
              )}
              <span className="glass-command-item-text">
                {item.label}
                {renders(item.hint) && <span className="glass-command-item-hint">{item.hint}</span>}
              </span>
              {item.shortcut && <kbd className="glass-kbd">{item.shortcut}</kbd>}
            </div>
          ));
          if (group.name === undefined) return <Fragment key="ungrouped">{options}</Fragment>;
          const headingId = `${id}-group-${index}`;
          return (
            <div key={`group ${group.name}`} role="group" aria-labelledby={headingId}>
              <div id={headingId} className="glass-command-group">
                {group.name}
              </div>
              {options}
            </div>
          );
        })}
      </div>
      {listed.length === 0 && <p className="glass-command-empty">{emptyLabel}</p>}
      {/* In the page from the start, so a screen reader is listening when it changes. */}
      <div role="status" className="glass-sr-only">
        {query && countLabel(listed.length)}
      </div>
    </>
  );
}

/**
 * A command palette: type to find a command, Enter to run it. A native modal <dialog> with a
 * combobox and its listbox (APG): focus stays in the input, Up and Down move through the
 * matches, and Esc or a press outside closes it.
 *
 * It closes first, so focus is back on the opener when the command runs, and the command may
 * move it on, say into a dialog it opens.
 */
export function GlassCommand({
  open,
  onClose,
  items,
  label = 'Command palette',
  placeholder,
  emptyLabel = 'No results',
  countLabel = englishCount,
  closeLabel = 'Close',
  className,
}: GlassCommandProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);
  const openedAt = useRef(0);
  /** The dialog is closing because the page closed it, so its close event is not news. */
  const closedHere = useRef(false);
  /** Commands run so far. A command may open the palette again at once, with other items: `open`
   *  then never changes, so this is what makes the effect look, and the search start empty. */
  const [runs, setRuns] = useState(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || open === dialog.hasAttribute('open')) return;
    if (open) {
      closedHere.current = false;
      openDialog(dialog);
      openedAt.current = performance.now();
    } else {
      closedHere.current = true;
      closeDialog(dialog);
    }
  }, [open, runs]);

  const run = (item: GlassCommandItem) => {
    closedHere.current = true;
    if (dialogRef.current) closeDialog(dialogRef.current);
    setRuns((count) => count + 1);
    onClose();
    item.onSelect();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label={label}
      className={cx('glass-command', className)}
      onClose={(e) => {
        // The event comes a moment later, when a command may have opened the palette again.
        if (!closedHere.current && !e.currentTarget.hasAttribute('open')) onClose();
      }}
      // The dialog has no padding, so a press on the element itself is one on its backdrop. Both
      // the press and the release: a text selection dragged outside does not close it.
      onPointerDown={(e) => {
        // Just after it opens, it can be the second click of a double click on the opener.
        pressedBackdrop.current = e.target === e.currentTarget && !justOpened(openedAt.current);
      }}
      onClick={(e) => {
        if (pressedBackdrop.current && e.target === e.currentTarget) onClose();
      }}
    >
      {/* Mounted per opening: each one starts with an empty search. */}
      {open && (
        <Palette
          key={runs}
          {...{ items, label, placeholder, emptyLabel, countLabel, closeLabel, onClose }}
          onRun={run}
        />
      )}
    </dialog>
  );
}
