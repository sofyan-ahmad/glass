import {
  forwardRef,
  useId,
  type AriaAttributes,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from 'react';
import { cx } from './cx';
import { renders } from './node';

export interface GlassFieldProps {
  /** Names the control (a <label for>). Shown above it unless `hideLabel`. */
  label: ReactNode;
  /** Help under the control, read with it (aria-describedby). */
  hint?: ReactNode;
  /** What is wrong. Marks the control invalid and is read with it (aria-describedby). */
  error?: ReactNode;
  /** Hide the label visually; screen readers still read it. */
  hideLabel?: boolean;
  /** On the wrapper. */
  className?: string;
  /** On the control. */
  inputClassName?: string;
}

export interface GlassInputProps
  extends GlassFieldProps, Omit<ComponentPropsWithoutRef<'input'>, 'className'> {}

export interface GlassTextareaProps
  extends GlassFieldProps, Omit<ComponentPropsWithoutRef<'textarea'>, 'className'> {}

export interface GlassSelectProps
  extends GlassFieldProps, Omit<ComponentPropsWithoutRef<'select'>, 'className'> {}

interface FieldIds {
  /** The caller's `id`, else a generated one. */
  id?: string;
  hint: ReactNode;
  error: ReactNode;
  /** The caller's own `aria-describedby`, kept in front of the hint and error. */
  describedBy?: string;
  /** The caller's own `aria-invalid`, used while there is no error. */
  invalid?: AriaAttributes['aria-invalid'];
}

/** The ids that tie the label, hint and error to the control, and the control's ARIA. */
function useField({ id, hint, error, describedBy, invalid }: FieldIds) {
  const generated = useId();
  const controlId = id || generated;
  const hintId = renders(hint) ? `${controlId}-hint` : undefined;
  const errorId = renders(error) ? `${controlId}-error` : undefined;
  return {
    controlId,
    hintId,
    errorId,
    control: {
      id: controlId,
      'aria-describedby': [describedBy, hintId, errorId].filter(Boolean).join(' ') || undefined,
      // Only once there is an error (WCAG 3.3.1, ARIA21): an untouched field is not invalid.
      'aria-invalid': errorId ? true : invalid,
    },
  };
}

interface FieldShellProps extends Omit<GlassFieldProps, 'inputClassName'> {
  field: ReturnType<typeof useField>;
  required?: boolean;
  children: ReactNode;
}

/** Wrapper, label, then the control, the hint and the error. */
function FieldShell({
  field,
  label,
  hint,
  error,
  hideLabel,
  required,
  className,
  children,
}: FieldShellProps) {
  return (
    <div className={cx('glass-field', className)}>
      <label
        htmlFor={field.controlId}
        className={cx('glass-field-label', hideLabel && 'glass-field-label-hidden')}
      >
        {label}
        {/* Decoration only: the control's `required` is what assistive tech reads. */}
        {required && (
          <span className="glass-field-required" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {field.hintId && (
        <div id={field.hintId} className="glass-field-hint">
          {hint}
        </div>
      )}
      {field.errorId && (
        <div id={field.errorId} className="glass-field-error">
          {error}
        </div>
      )}
    </div>
  );
}

/** A labelled text input with an optional hint and error. Takes every <input> prop. */
export const GlassInput = forwardRef<HTMLInputElement, GlassInputProps>(function GlassInput(
  {
    label,
    hint,
    error,
    hideLabel,
    className,
    inputClassName,
    id,
    'aria-describedby': describedBy,
    'aria-invalid': invalid,
    ...rest
  },
  ref,
) {
  const field = useField({ id, hint, error, describedBy, invalid });
  return (
    <FieldShell
      field={field}
      label={label}
      hint={hint}
      error={error}
      hideLabel={hideLabel}
      required={rest.required}
      className={className}
    >
      <input ref={ref} {...rest} {...field.control} className={cx('glass-input', inputClassName)} />
    </FieldShell>
  );
});

/** A labelled <textarea> with an optional hint and error. Takes every <textarea> prop. */
export const GlassTextarea = forwardRef<HTMLTextAreaElement, GlassTextareaProps>(
  function GlassTextarea(
    {
      label,
      hint,
      error,
      hideLabel,
      className,
      inputClassName,
      id,
      'aria-describedby': describedBy,
      'aria-invalid': invalid,
      ...rest
    },
    ref,
  ) {
    const field = useField({ id, hint, error, describedBy, invalid });
    return (
      <FieldShell
        field={field}
        label={label}
        hint={hint}
        error={error}
        hideLabel={hideLabel}
        required={rest.required}
        className={className}
      >
        <textarea
          ref={ref}
          {...rest}
          {...field.control}
          className={cx('glass-input', inputClassName)}
        />
      </FieldShell>
    );
  },
);

/**
 * A labelled <select> with an optional hint and error. Takes every <select> prop. A
 * drop-down gets a chevron (`glass-select`); a list box (`multiple`, `size` > 1) shows none.
 */
export const GlassSelect = forwardRef<HTMLSelectElement, GlassSelectProps>(function GlassSelect(
  {
    label,
    hint,
    error,
    hideLabel,
    className,
    inputClassName,
    id,
    'aria-describedby': describedBy,
    'aria-invalid': invalid,
    ...rest
  },
  ref,
) {
  const field = useField({ id, hint, error, describedBy, invalid });
  const listBox = rest.multiple || (rest.size ?? 1) > 1;
  const select = (
    <select ref={ref} {...rest} {...field.control} className={cx('glass-input', inputClassName)} />
  );
  return (
    <FieldShell
      field={field}
      label={label}
      hint={hint}
      error={error}
      hideLabel={hideLabel}
      required={rest.required}
      className={className}
    >
      {listBox ? select : <div className="glass-select">{select}</div>}
    </FieldShell>
  );
});
