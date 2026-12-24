import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState } from 'react';
import {
  GlassCheckbox,
  GlassRadio,
  GlassRadioGroup,
  GlassSegmented,
  GlassSwitch,
} from '../GlassChoice';

describe('GlassSwitch', () => {
  it('is a switch named by its label alone, and described by its hint', () => {
    render(<GlassSwitch label="Door sales" hint="At the entrance" />);

    const control = screen.getByRole('switch', { name: 'Door sales' });
    expect(control).toHaveAccessibleDescription('At the entrance');
  });

  it('flips on a press of its text, and submits with a form', async () => {
    render(
      <form data-testid="form">
        <GlassSwitch label="Door sales" name="door" value="yes" />
      </form>,
    );
    await userEvent.click(screen.getByText('Door sales'));

    expect(screen.getByRole('switch')).toBeChecked();
    expect(new FormData(screen.getByTestId<HTMLFormElement>('form')).get('door')).toBe('yes');
  });

  it('takes a ref, an id and a description of its own', () => {
    const ref = createRef<HTMLInputElement>();
    render(
      <>
        <p id="more">More</p>
        <GlassSwitch ref={ref} id="door" label="Door" hint="Hint" aria-describedby="more" />
      </>,
    );
    expect(ref.current).toHaveAttribute('id', 'door');
    expect(ref.current).toHaveAccessibleDescription('More Hint');
  });
});

describe('GlassCheckbox', () => {
  it('is invalid and described by its error', () => {
    render(<GlassCheckbox label="I agree" error="Agree to go on" />);

    const box = screen.getByRole('checkbox', { name: 'I agree' });
    expect(box).toBeInvalid();
    expect(box).toHaveAccessibleDescription('Agree to go on');
  });

  it('hides its label only, not what is wrong with it', () => {
    render(<GlassCheckbox label="I agree" hideLabel error="Agree to go on" />);
    expect(screen.getByRole('checkbox', { name: 'I agree' })).toBeInvalid();
    expect(screen.getByText('I agree')).toHaveClass('glass-sr-only');
    expect(screen.getByText('Agree to go on').closest('.glass-sr-only')).toBeNull();
  });

  it('stays indeterminate after a press while the prop says so', async () => {
    render(<GlassCheckbox label="All" indeterminate checked={false} onChange={() => {}} />);

    const box = screen.getByRole('checkbox');
    expect(box).toBePartiallyChecked();
    await userEvent.click(box);
    expect(box).not.toBeChecked();
  });
});

describe('GlassRadioGroup', () => {
  function Seating({ onChange = () => {} }: { onChange?: (value: string) => void }) {
    const [seat, setSeat] = useState<string | null>(null);
    return (
      <GlassRadioGroup
        label="Seating"
        value={seat}
        onChange={(value) => {
          setSeat(value);
          onChange(value);
        }}
        required
        error={seat ? undefined : 'Choose a seat'}
      >
        <GlassRadio value="stalls" label="Stalls" />
        <GlassRadio value="balcony" label="Balcony" hint="Stairs only" />
        <GlassRadio value="box" label="Box" disabled />
      </GlassRadioGroup>
    );
  }

  it('is a named, required group that says what is wrong until one is chosen', async () => {
    const onChange = vi.fn();
    render(<Seating onChange={onChange} />);

    const group = screen.getByRole('radiogroup', { name: 'Seating' });
    expect(group).toBeRequired();
    expect(group).toHaveAccessibleDescription('Choose a seat');

    await userEvent.click(screen.getByText('Balcony'));

    expect(onChange).toHaveBeenCalledExactlyOnceWith('balcony');
    expect(screen.getByRole('radio', { name: 'Balcony' })).toBeChecked();
    expect(group).not.toHaveAttribute('aria-invalid');
  });

  it('keeps two groups apart, so the keys never cross from one to the other', () => {
    render(
      <>
        <Seating />
        <Seating />
      </>,
    );
    const [first, , , other] = screen.getAllByRole('radio');
    expect(first).not.toHaveAttribute('name', other?.getAttribute('name'));
  });

  it('says where a radio belongs when it is used alone', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<GlassRadio value="a" label="A" />)).toThrow(/inside <GlassRadioGroup>/);
    vi.restoreAllMocks();
  });
});

describe('GlassSegmented', () => {
  const options = [
    { value: 'day', label: 'Day' },
    { value: 'week', label: 'Week' },
    { value: 'month', label: 'Month', disabled: true },
  ] as const;

  it('moves the thumb to the chosen option', async () => {
    function Range() {
      const [value, setValue] = useState<'day' | 'week' | 'month'>('day');
      return <GlassSegmented label="Range" options={options} value={value} onChange={setValue} />;
    }
    render(<Range />);
    const group = screen.getByRole('radiogroup', { name: 'Range' });
    expect(group.style.getPropertyValue('--lg-index')).toBe('0');

    await userEvent.click(screen.getByRole('radio', { name: 'Week' }));

    expect(group.style.getPropertyValue('--lg-index')).toBe('1');
    expect(group.style.getPropertyValue('--lg-count')).toBe('3');
    expect(screen.getByRole('radio', { name: 'Month' })).toBeDisabled();
  });

  it('shows no thumb for a value that is not an option', () => {
    const { container } = render(
      <GlassSegmented<string>
        label="Range"
        options={options}
        value="year"
        onChange={() => {}}
        iconOnly
      />,
    );
    expect(container.querySelector('.glass-segmented-thumb')).toBeNull();
    expect(screen.getByRole('radio', { name: 'Day' })).toBeInTheDocument();
  });
});
