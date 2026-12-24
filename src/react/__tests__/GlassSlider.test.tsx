import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { GlassSlider } from '../GlassSlider';

const fill = () => screen.getByRole('slider').style.getPropertyValue('--lg-slider-fill');
const move = (value: number) =>
  fireEvent.change(screen.getByRole('slider'), { target: { value: String(value) } });

describe('GlassSlider', () => {
  it('fills up to its value and says it in words', () => {
    render(
      <GlassSlider
        label="Price"
        min={10}
        max={90}
        defaultValue={30}
        showValue
        formatValue={(n) => `€${n}`}
      />,
    );
    const slider = screen.getByRole('slider', { name: 'Price' });
    expect(fill()).toBe('0.25');
    expect(slider).toHaveAttribute('aria-valuetext', '€30');

    move(50);

    expect(fill()).toBe('0.5');
    expect(screen.getByText('€50')).toBeInTheDocument();
  });

  it('starts in the middle without a value, as the browser does', () => {
    render(<GlassSlider label="Lights" />);
    expect(fill()).toBe('0.5');
  });

  it('shows the value the input settled on, not one outside its range', () => {
    render(<GlassSlider label="Lights" defaultValue={130} showValue />);
    expect(screen.getByText('100')).toBeInTheDocument();
  });

  it('goes back when the owner refuses a change', () => {
    function Capped() {
      const [value, setValue] = useState(40);
      const [, setTries] = useState(0);
      return (
        <GlassSlider
          label="Lights"
          value={value}
          onChange={(e) => {
            setTries((n) => n + 1);
            if (e.target.valueAsNumber <= 60) setValue(e.target.valueAsNumber);
          }}
        />
      );
    }
    render(<Capped />);
    move(60);
    expect(fill()).toBe('0.6');
    move(90);
    expect(fill()).toBe('0.6');
  });

  it('follows a form reset', () => {
    vi.useFakeTimers();
    render(
      <form data-testid="form">
        <GlassSlider label="Lights" defaultValue={20} />
      </form>,
    );
    move(80);
    expect(fill()).toBe('0.8');

    screen.getByTestId<HTMLFormElement>('form').reset();
    act(() => vi.runAllTimers());

    expect(fill()).toBe('0.2');
    vi.useRealTimers();
  });

  it('never divides by an empty range', () => {
    render(<GlassSlider label="Lights" min={5} max={5} />);
    expect(fill()).toBe('0');
  });
});
