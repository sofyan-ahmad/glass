import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { GlassInput, GlassSelect, GlassTextarea } from '../GlassField';

describe('GlassInput', () => {
  it('is named by its label, tied with for/id', () => {
    render(<GlassInput label="Email" type="email" />);

    const input = screen.getByRole('textbox', { name: 'Email' });

    expect(screen.getByText('Email')).toHaveAttribute('for', input.id);
    expect(input).toHaveClass('glass-input');
  });

  it('hides the label visually with hideLabel, and still uses it as the name', () => {
    render(<GlassInput label="Search" hideLabel />);

    expect(screen.getByRole('textbox', { name: 'Search' })).toBeInTheDocument();
    expect(screen.getByText('Search')).toHaveClass('glass-field-label', 'glass-field-label-hidden');
  });

  it('is not marked invalid while there is no error', () => {
    render(<GlassInput label="Email" hint="We never share it." />);

    expect(screen.getByRole('textbox')).not.toHaveAttribute('aria-invalid');
  });

  it('is marked invalid and described by the error once there is one', () => {
    render(<GlassInput label="Email" error="Enter an email address." />);

    const input = screen.getByRole('textbox', { name: 'Email' });

    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Enter an email address.');
    expect(screen.getByText('Enter an email address.')).toHaveClass('glass-field-error');
  });

  it.each([null, false, ''])('treats error={%j} as no error', (error) => {
    render(<GlassInput label="Email" error={error} />);

    expect(screen.getByRole('textbox')).not.toHaveAttribute('aria-invalid');
    expect(screen.getByRole('textbox')).not.toHaveAttribute('aria-describedby');
  });

  it('is described by the hint, then the error', () => {
    render(<GlassInput label="Email" hint="Work address." error="Enter an email address." />);

    expect(screen.getByRole('textbox')).toHaveAccessibleDescription(
      'Work address. Enter an email address.',
    );
    expect(screen.getByText('Work address.')).toHaveClass('glass-field-hint');
  });

  it('keeps an aria-describedby of its own in front of the hint and error', () => {
    render(
      <>
        <p id="rules">At least 12 characters.</p>
        <GlassInput label="Password" aria-describedby="rules" hint="Hint." error="Too short." />
      </>,
    );

    const input = screen.getByLabelText('Password');

    expect(input.getAttribute('aria-describedby')!.split(' ')[0]).toBe('rules');
    expect(input).toHaveAccessibleDescription('At least 12 characters. Hint. Too short.');
  });

  it('keeps an aria-invalid of its own while there is no error', () => {
    render(<GlassInput label="Code" aria-invalid="true" />);

    expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
  });

  it('uses the id it is given, for the control, the label and the hint', () => {
    render(<GlassInput id="email" label="Email" hint="Hint." />);

    const input = screen.getByRole('textbox', { name: 'Email' });

    expect(input.id).toBe('email');
    expect(input).toHaveAttribute('aria-describedby', 'email-hint');
  });

  it('forwards its ref to the <input>', () => {
    const ref = createRef<HTMLInputElement>();

    render(<GlassInput ref={ref} label="Email" />);

    expect(ref.current).toBe(screen.getByRole('textbox'));
  });

  it('passes native props through to the control', () => {
    render(<GlassInput label="Name" name="name" placeholder="Ada" maxLength={40} disabled />);

    const input = screen.getByRole('textbox');

    expect(input).toHaveAttribute('name', 'name');
    expect(input).toHaveAttribute('placeholder', 'Ada');
    expect(input).toHaveAttribute('maxlength', '40');
    expect(input).toBeDisabled();
  });

  it('puts className on the wrapper and inputClassName on the control', () => {
    const { container } = render(
      <GlassInput label="Email" className="mt-4" inputClassName="font-mono" />,
    );

    expect(container.firstElementChild).toHaveClass('glass-field', 'mt-4');
    expect(screen.getByRole('textbox')).toHaveClass('glass-input', 'font-mono');
  });

  it('marks required visually without adding the marker to the name', () => {
    render(<GlassInput label="Email" required />);

    const input = screen.getByRole('textbox', { name: 'Email' });

    expect(input).toBeRequired();
    expect(document.querySelector('.glass-field-required')).toHaveAttribute('aria-hidden', 'true');
  });
});

describe('GlassTextarea', () => {
  it('is a labelled textarea with hint and error wired the same way', () => {
    const ref = createRef<HTMLTextAreaElement>();

    render(<GlassTextarea ref={ref} label="Bio" hint="Short." error="Too long." rows={4} />);

    const textarea = screen.getByRole('textbox', { name: 'Bio' });
    expect(textarea.tagName).toBe('TEXTAREA');
    expect(ref.current).toBe(textarea);
    expect(textarea).toHaveAttribute('aria-invalid', 'true');
    expect(textarea).toHaveAccessibleDescription('Short. Too long.');
    expect(textarea).toHaveAttribute('rows', '4');
  });
});

describe('GlassSelect', () => {
  const options = (
    <>
      <option value="id">Bahasa Indonesia</option>
      <option value="en">English</option>
    </>
  );

  it('is a labelled select, with a chevron wrapper and its ref forwarded', () => {
    const ref = createRef<HTMLSelectElement>();

    render(
      <GlassSelect ref={ref} label="Language" error="Pick one." defaultValue="en">
        {options}
      </GlassSelect>,
    );

    const select = screen.getByRole('combobox', { name: 'Language' });
    expect(ref.current).toBe(select);
    expect(select).toHaveValue('en');
    expect(select).toHaveAttribute('aria-invalid', 'true');
    expect(select).toHaveAccessibleDescription('Pick one.');
    expect(select.parentElement).toHaveClass('glass-select');
  });

  it('shows no chevron on a list box', () => {
    render(
      <GlassSelect label="Languages" multiple>
        {options}
      </GlassSelect>,
    );

    expect(screen.getByRole('listbox', { name: 'Languages' }).parentElement).not.toHaveClass(
      'glass-select',
    );
  });
});
