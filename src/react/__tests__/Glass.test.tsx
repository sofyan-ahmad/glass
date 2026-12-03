import { render, screen } from '@testing-library/react';
import { Glass, glassClasses } from '../Glass';
import { GlassButton } from '../GlassButton';

describe('glassClasses', () => {
  it('is just the material by default', () => {
    expect(glassClasses()).toBe('glass');
  });

  it('adds a class per option', () => {
    expect(
      glassClasses({ tone: 'dark', thickness: 'thick', shape: 'pill', interactive: true }),
    ).toBe('glass glass-dark glass-thick glass-pill glass-interactive');
  });
});

describe('Glass', () => {
  it('renders the element given in `as` and keeps extra classes and props', () => {
    render(
      <Glass as="nav" tone="clear" className="p-4" aria-label="Main">
        x
      </Glass>,
    );
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(nav.className).toBe('glass glass-clear p-4');
  });
});

describe('GlassButton', () => {
  it('is a type="button" glass button by default', () => {
    render(<GlassButton>Go</GlassButton>);
    const button = screen.getByRole('button', { name: 'Go' });
    expect(button.getAttribute('type')).toBe('button');
    expect(button.className).toBe('glass-btn');
  });

  it('maps variant, size and block to classes', () => {
    render(
      <GlassButton variant="primary" size="lg" block type="submit">
        Pay
      </GlassButton>,
    );
    const button = screen.getByRole('button', { name: 'Pay' });
    expect(button.className).toBe('glass-btn glass-tinted glass-btn-lg glass-block');
    expect(button.getAttribute('type')).toBe('submit');
  });

  it('gives the success variant the solid green tone', () => {
    render(<GlassButton variant="success">Publish</GlassButton>);

    expect(screen.getByRole('button', { name: 'Publish' }).className).toBe(
      'glass-btn glass-success',
    );
  });
});
