import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { cx } from './cx';
import { renders } from './node';
import { setRef, useIsomorphicLayoutEffect } from './refs';

export interface GlassSliderProps extends Omit<
  ComponentPropsWithoutRef<'input'>,
  'className' | 'type' | 'size' | 'value' | 'defaultValue' | 'min' | 'max' | 'step'
> {
  /** Names the slider (a <label for>). Shown above it unless `hideLabel`. */
  label: ReactNode;
  hint?: ReactNode;
  hideLabel?: boolean;
  value?: number;
  defaultValue?: number;
  min?: number;
  max?: number;
  step?: number | 'any';
  /** Show the value beside the label. */
  showValue?: boolean;
  /** The value as people read it ("40 %", "Rp 50.000"): shown, and read by screen readers. */
  formatValue?: (value: number) => string;
  className?: string;
  inputClassName?: string;
}

/** Where `value` is between `min` and `max`, from 0 to 1. */
const fraction = (value: number, min: number, max: number) =>
  max > min ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 0;

/**
 * A slider on a native range input: keyboard, touch and forms work as the browser makes them.
 * Controlled (`value`) or not (`defaultValue`); `onChange` gets the input's own event.
 */
export const GlassSlider = forwardRef<HTMLInputElement, GlassSliderProps>(function GlassSlider(
  {
    label,
    hint,
    hideLabel,
    value,
    defaultValue,
    min = 0,
    max = 100,
    step,
    showValue = false,
    formatValue,
    className,
    inputClassName,
    id: ownId,
    onChange,
    'aria-describedby': ownDescription,
    style,
    ...rest
  },
  forwardedRef,
) {
  const generated = useId();
  const id = ownId || generated;
  const hintId = renders(hint) ? `${id}-hint` : undefined;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const setInput = useCallback(
    (input: HTMLInputElement | null) => {
      inputRef.current = input;
      setRef(forwardedRef, input);
    },
    [forwardedRef],
  );

  // What the input shows. A range with no value starts in the middle, as the browser does.
  const [shown, setShown] = useState(value ?? defaultValue ?? (min + max) / 2);
  const read = useCallback(() => {
    if (inputRef.current) setShown(inputRef.current.valueAsNumber);
  }, []);
  // After every render: the input rounds to `step` and clamps to the range, and a controlled one
  // goes back when the owner refuses a change. So it has the last word.
  useIsomorphicLayoutEffect(read);
  // A form reset puts the default back without a change event, and just after this one.
  useEffect(() => {
    const form = inputRef.current?.form;
    if (!form) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onReset = () => {
      timer = setTimeout(read);
    };
    form.addEventListener('reset', onReset);
    return () => {
      clearTimeout(timer);
      form.removeEventListener('reset', onReset);
    };
  }, [read]);

  const text = formatValue ? formatValue(shown) : String(shown);
  return (
    <div className={cx('glass-field', className)}>
      <div className={cx(showValue && 'glass-slider-head')}>
        <label htmlFor={id} className={cx('glass-field-label', hideLabel && 'glass-sr-only')}>
          {label}
        </label>
        {/* Hidden from screen readers: the slider itself says its value. */}
        {showValue && (
          <span className="glass-slider-value" aria-hidden="true">
            {text}
          </span>
        )}
      </div>
      <input
        ref={setInput}
        {...rest}
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        defaultValue={defaultValue}
        onChange={(event) => {
          setShown(event.currentTarget.valueAsNumber);
          onChange?.(event);
        }}
        aria-valuetext={formatValue ? text : undefined}
        aria-describedby={[ownDescription, hintId].filter(Boolean).join(' ') || undefined}
        // In a sheet, a drag on the slider never pulls the sheet.
        data-glass-no-drag=""
        className={cx('glass-slider', inputClassName)}
        style={{ ...style, '--lg-slider-fill': fraction(shown, min, max) } as CSSProperties}
      />
      {hintId && (
        <div id={hintId} className="glass-field-hint">
          {hint}
        </div>
      )}
    </div>
  );
});
