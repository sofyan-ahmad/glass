import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { GlassButton, glassButtonClasses, type GlassButtonOptions } from '../GlassButton';

describe('glassButtonClasses', () => {
  it('is just the comfortable glass button by default', () => {
    expect(glassButtonClasses()).toBe('glass-btn');
  });

  it('gives the outline variant the glass-outline tone', () => {
    expect(glassButtonClasses({ variant: 'outline' })).toBe('glass-btn glass-outline');
  });

  it('adds glass-btn-compact for the compact density, and nothing for comfortable', () => {
    expect(glassButtonClasses({ density: 'compact' })).toBe('glass-btn glass-btn-compact');
    expect(glassButtonClasses({ density: 'comfortable' })).toBe('glass-btn');
  });

  it('combines the compact density with a size', () => {
    expect(glassButtonClasses({ size: 'sm', density: 'compact' })).toBe(
      'glass-btn glass-btn-sm glass-btn-compact',
    );
  });

  it('adds a class per option', () => {
    expect(
      glassButtonClasses({ variant: 'danger', size: 'lg', density: 'compact', block: true }),
    ).toBe('glass-btn glass-danger glass-btn-lg glass-btn-compact glass-block');
  });
});

describe('GlassButton', () => {
  it('is a comfortable type="button" glass button by default', () => {
    render(<GlassButton>Go</GlassButton>);

    const button = screen.getByRole('button', { name: 'Go' });
    expect(button.getAttribute('type')).toBe('button');
    expect(button.className).toBe('glass-btn');
  });

  it.each<GlassButtonOptions>([
    {},
    { variant: 'outline' },
    { density: 'compact' },
    { variant: 'outline', size: 'sm', density: 'compact' },
    { variant: 'primary', size: 'lg', density: 'comfortable', block: true },
  ])('has the classes glassButtonClasses gives for %o', (options) => {
    render(<GlassButton {...options}>Save</GlassButton>);

    expect(screen.getByRole('button', { name: 'Save' }).className).toBe(
      glassButtonClasses(options),
    );
  });

  it('puts its className after its own classes', () => {
    render(
      <GlassButton variant="outline" density="compact" className="w-full">
        Edit
      </GlassButton>,
    );

    expect(screen.getByRole('button', { name: 'Edit' }).className).toBe(
      'glass-btn glass-outline glass-btn-compact w-full',
    );
  });

  it('forwards its ref to the <button>', () => {
    const ref = createRef<HTMLButtonElement>();

    render(<GlassButton ref={ref}>Edit</GlassButton>);

    expect(ref.current).toBe(screen.getByRole('button', { name: 'Edit' }));
  });
});
