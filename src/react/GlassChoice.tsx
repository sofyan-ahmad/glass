import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  type ComponentPropsWithoutRef,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { cx } from './cx';
import { renders } from './node';
import { setRef } from './refs';

type InputProps = Omit<ComponentPropsWithoutRef<'input'>, 'className' | 'type' | 'size'>;

interface ChoiceTextProps {
  /** Names the control. Shown beside it unless `hideLabel`. */
  label: ReactNode;
  /** Help under the label, read with the control (aria-describedby). */
  hint?: ReactNode;
  /** Hide the label visually; screen readers still read it. */
  hideLabel?: boolean;
  /** Where the control sits: before the label, or after it at the end of the row. */
  position?: 'start' | 'end';
  /** On the row. */
  className?: string;
  /** On the control. */
  inputClassName?: string;
}

interface ChoiceRowProps extends ChoiceTextProps {
  error?: ReactNode;
  id: string;
  children: ReactNode;
}

/** The ids of the texts that describe a control, for `aria-describedby`. */
const describedBy = (id: string, hint: ReactNode, error: ReactNode, own?: string) =>
  [own, renders(hint) && `${id}-hint`, renders(error) && `${id}-error`].filter(Boolean).join(' ') ||
  undefined;

/**
 * The control, its label, hint and error in one row. The row is a <label>, so a press anywhere
 * on it counts; the hint and error sit outside the name and describe the control instead.
 */
function ChoiceRow({
  id,
  label,
  hint,
  error,
  hideLabel,
  position = 'start',
  className,
  children,
}: ChoiceRowProps) {
  // With nothing else to show, the whole text goes, so it takes no room in the row.
  const onlyLabel = !renders(hint) && !renders(error);
  return (
    <label
      htmlFor={id}
      className={cx('glass-choice', position === 'end' && 'glass-choice-end', className)}
    >
      {children}
      <span className={cx('glass-choice-text', hideLabel && onlyLabel && 'glass-sr-only')}>
        <span id={`${id}-label`} className={cx(hideLabel && 'glass-sr-only') || undefined}>
          {label}
        </span>
        {renders(hint) && (
          <span id={`${id}-hint`} className="glass-choice-hint">
            {hint}
          </span>
        )}
        {renders(error) && (
          <span id={`${id}-error`} className="glass-choice-error">
            {error}
          </span>
        )}
      </span>
    </label>
  );
}

export interface GlassSwitchProps extends ChoiceTextProps, InputProps {}

/**
 * An on/off setting that takes effect at once (APG switch). A native checkbox underneath, so
 * it submits with a form, and works controlled (`checked`) or not (`defaultChecked`). For a
 * choice that is only sent later with a form, use <GlassCheckbox>.
 */
export const GlassSwitch = forwardRef<HTMLInputElement, GlassSwitchProps>(function GlassSwitch(
  {
    label,
    hint,
    hideLabel,
    position,
    className,
    inputClassName,
    id: ownId,
    'aria-describedby': ownDescription,
    ...rest
  },
  ref,
) {
  const generated = useId();
  const id = ownId || generated;
  return (
    <ChoiceRow {...{ id, label, hint, hideLabel, position, className }}>
      <input
        ref={ref}
        {...rest}
        id={id}
        type="checkbox"
        role="switch"
        // The name is the label alone; without this the hint, in the same <label>, joins it.
        aria-labelledby={`${id}-label`}
        aria-describedby={describedBy(id, hint, undefined, ownDescription)}
        className={cx('glass-switch', inputClassName)}
      />
    </ChoiceRow>
  );
});

export interface GlassCheckboxProps extends ChoiceTextProps, InputProps {
  /** What is wrong. Marks the box invalid and is read with it. */
  error?: ReactNode;
  /** Neither on nor off: some of the boxes it stands for are checked. */
  indeterminate?: boolean;
}

/** A labelled checkbox. Takes every <input> prop, controlled or not. */
export const GlassCheckbox = forwardRef<HTMLInputElement, GlassCheckboxProps>(
  function GlassCheckbox(
    {
      label,
      hint,
      error,
      hideLabel,
      position,
      indeterminate = false,
      className,
      inputClassName,
      id: ownId,
      'aria-describedby': ownDescription,
      'aria-invalid': ownInvalid,
      ...rest
    },
    forwardedRef,
  ) {
    const generated = useId();
    const id = ownId || generated;
    const inputRef = useRef<HTMLInputElement | null>(null);
    const setInput = useCallback(
      (input: HTMLInputElement | null) => {
        inputRef.current = input;
        setRef(forwardedRef, input);
      },
      [forwardedRef],
    );
    // A property only, with no attribute. After every render: a press clears it in the browser,
    // while the prop may still say it is set.
    useEffect(() => {
      if (inputRef.current) inputRef.current.indeterminate = indeterminate;
    });
    return (
      <ChoiceRow {...{ id, label, hint, error, hideLabel, position, className }}>
        <input
          ref={setInput}
          {...rest}
          id={id}
          type="checkbox"
          aria-labelledby={`${id}-label`}
          aria-describedby={describedBy(id, hint, error, ownDescription)}
          aria-invalid={renders(error) ? true : ownInvalid}
          className={cx('glass-checkbox', inputClassName)}
        />
      </ChoiceRow>
    );
  },
);

interface RadioContextValue {
  name: string;
  value: string | null;
  onChange: (value: string) => void;
  disabled: boolean;
  required: boolean;
}

const RadioContext = createContext<RadioContextValue | null>(null);

export interface GlassRadioGroupProps {
  /** Names the group (a <legend>). */
  label: ReactNode;
  /** The checked option's `value`, or null for none yet. */
  value: string | null;
  onChange: (value: string) => void;
  /** The form field name. Generated when left out. */
  name?: string;
  hint?: ReactNode;
  /** What is wrong. Marks the group invalid and is read with it. */
  error?: ReactNode;
  hideLabel?: boolean;
  disabled?: boolean;
  required?: boolean;
  /** Default `vertical`. `horizontal` puts the options side by side, wrapping. */
  orientation?: 'vertical' | 'horizontal';
  /** <GlassRadio> elements. */
  children?: ReactNode;
  className?: string;
}

/** One choice of several, all in view. Native radios, so the arrow keys move between them. */
export function GlassRadioGroup({
  label,
  value,
  onChange,
  name,
  hint,
  error,
  hideLabel,
  disabled = false,
  required = false,
  orientation = 'vertical',
  children,
  className,
}: GlassRadioGroupProps) {
  const id = useId();
  const groupName = name ?? id;
  const context = useMemo(
    () => ({ name: groupName, value, onChange, disabled, required }),
    [groupName, value, onChange, disabled, required],
  );
  return (
    <fieldset
      role="radiogroup"
      aria-describedby={describedBy(id, hint, error)}
      aria-invalid={renders(error) || undefined}
      aria-required={required || undefined}
      className={cx(
        'glass-radio-group',
        orientation === 'horizontal' && 'glass-radio-group-row',
        className,
      )}
    >
      <legend className={cx('glass-field-label', hideLabel && 'glass-sr-only')}>{label}</legend>
      {renders(hint) && (
        <div id={`${id}-hint`} className="glass-choice-hint">
          {hint}
        </div>
      )}
      <div className="glass-radio-items">
        <RadioContext.Provider value={context}>{children}</RadioContext.Provider>
      </div>
      {renders(error) && (
        <div id={`${id}-error`} className="glass-choice-error">
          {error}
        </div>
      )}
    </fieldset>
  );
}

export interface GlassRadioProps extends ChoiceTextProps {
  value: string;
  disabled?: boolean;
}

/** One option of a <GlassRadioGroup>. */
export const GlassRadio = forwardRef<HTMLInputElement, GlassRadioProps>(function GlassRadio(
  { value, disabled, label, hint, hideLabel, position, className, inputClassName },
  ref,
) {
  const id = useId();
  const group = useContext(RadioContext);
  if (!group) throw new Error('<GlassRadio> must be inside <GlassRadioGroup>.');
  return (
    <ChoiceRow {...{ id, label, hint, hideLabel, position, className }}>
      <input
        ref={ref}
        id={id}
        type="radio"
        name={group.name}
        value={value}
        checked={group.value === value}
        disabled={disabled || group.disabled}
        required={group.required}
        onChange={() => group.onChange(value)}
        aria-labelledby={`${id}-label`}
        aria-describedby={describedBy(id, hint, undefined)}
        className={cx('glass-radio', inputClassName)}
      />
    </ChoiceRow>
  );
});

export interface GlassSegmentedOption<T extends string = string> {
  value: T;
  /** Names the option. Shown, unless `iconOnly`. */
  label: string;
  /** Decorative, before the label. */
  icon?: ReactNode;
  disabled?: boolean;
}

export interface GlassSegmentedProps<T extends string = string> {
  /** Names the control for screen readers. Translate it. */
  label: string;
  options: readonly GlassSegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  name?: string;
  disabled?: boolean;
  /** As wide as the container. */
  fill?: boolean;
  /** Show the icons only; the labels stay for screen readers. */
  iconOnly?: boolean;
  className?: string;
}

/**
 * A choice between two to five short options, with a thumb that slides to the chosen one.
 * Radio buttons underneath: use it to set a value, and <GlassTabs> to switch between panels.
 */
export function GlassSegmented<T extends string = string>({
  label,
  options,
  value,
  onChange,
  name,
  disabled = false,
  fill = false,
  iconOnly = false,
  className,
}: GlassSegmentedProps<T>) {
  const id = useId();
  const index = options.findIndex((option) => option.value === value);
  return (
    <div
      role="radiogroup"
      aria-label={label}
      // In a sheet, a sideways drag along it never pulls the sheet.
      data-glass-no-drag=""
      className={cx('glass-segmented', fill && 'glass-segmented-fill', className)}
      style={{ '--lg-count': options.length, '--lg-index': Math.max(index, 0) } as CSSProperties}
    >
      {index !== -1 && <span className="glass-segmented-thumb" aria-hidden="true" />}
      {options.map((option) => (
        <label key={option.value} className="glass-segment">
          <input
            type="radio"
            name={name ?? id}
            value={option.value}
            checked={option.value === value}
            disabled={disabled || option.disabled}
            onChange={() => onChange(option.value)}
          />
          {renders(option.icon) && (
            <span className="glass-segment-icon" aria-hidden="true">
              {option.icon}
            </span>
          )}
          <span className={iconOnly ? 'glass-sr-only' : 'glass-segment-label'}>{option.label}</span>
        </label>
      ))}
    </div>
  );
}
