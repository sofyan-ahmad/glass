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

  it('gives the soft variant the glass-soft tone', () => {
    expect(glassButtonClasses({ variant: 'soft' })).toBe('glass-btn glass-soft');
  });

  it('gives the danger-outline variant the glass-outline-danger tone', () => {
    expect(glassButtonClasses({ variant: 'danger-outline' })).toBe(
      'glass-btn glass-outline-danger',
    );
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

  it.each([
    ['outline-danger-hover', 'glass-outline-danger-hover'],
    ['ghost', 'glass-ghost'],
    ['ghost-accent', 'glass-ghost-accent'],
    ['ghost-danger', 'glass-ghost-danger'],
    ['ghost-success', 'glass-ghost-success'],
    ['ghost-inverse', 'glass-ghost-inverse'],
    ['dashed', 'glass-dashed'],
    ['inverse', 'glass-inverse'],
    ['link', 'glass-link'],
  ] as const)('gives the %s variant the %s tone', (variant, tone) => {
    expect(glassButtonClasses({ variant })).toBe(`glass-btn ${tone}`);
  });

  it('adds glass-btn-reach for the reach touch target, and nothing for grow', () => {
    expect(glassButtonClasses({ density: 'compact', touchTarget: 'reach' })).toBe(
      'glass-btn glass-btn-compact glass-btn-reach',
    );
    expect(glassButtonClasses({ density: 'compact', touchTarget: 'grow' })).toBe(
      'glass-btn glass-btn-compact',
    );
  });

  it('adds glass-pill for pill', () => {
    expect(glassButtonClasses({ pill: true })).toBe('glass-btn glass-pill');
    expect(glassButtonClasses({ pill: false })).toBe('glass-btn');
  });

  it('puts every option in a fixed order', () => {
    expect(
      glassButtonClasses({
        variant: 'ghost',
        size: 'sm',
        density: 'compact',
        touchTarget: 'reach',
        block: true,
        pill: true,
      }),
    ).toBe(
      'glass-btn glass-ghost glass-btn-sm glass-btn-compact glass-btn-reach glass-block glass-pill',
    );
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
    { variant: 'soft', density: 'compact' },
    { variant: 'danger-outline', size: 'lg' },
    { variant: 'primary', size: 'lg', density: 'comfortable', block: true },
    { variant: 'ghost-accent', density: 'compact', touchTarget: 'reach' },
    { variant: 'dashed', size: 'sm', pill: true },
    { variant: 'inverse', touchTarget: 'grow', pill: false },
    { variant: 'link', size: 'sm', density: 'compact', touchTarget: 'reach' },
  ])('has the classes glassButtonClasses gives for %o', (options) => {
    render(<GlassButton {...options}>Save</GlassButton>);

    expect(screen.getByRole('button', { name: 'Save' }).className).toBe(
      glassButtonClasses(options),
    );
  });

  it.each([
    ['soft', 'glass-btn glass-soft'],
    ['danger-outline', 'glass-btn glass-outline-danger'],
  ] as const)('renders the %s variant with its tone class', (variant, className) => {
    render(<GlassButton variant={variant}>Archive</GlassButton>);

    expect(screen.getByRole('button', { name: 'Archive' }).className).toBe(className);
  });

  it.each([
    ['ghost', 'glass-btn glass-ghost'],
    ['dashed', 'glass-btn glass-dashed'],
    ['outline-danger-hover', 'glass-btn glass-outline-danger-hover'],
  ] as const)('renders the %s variant with its tone class', (variant, className) => {
    render(<GlassButton variant={variant}>Remove</GlassButton>);

    expect(screen.getByRole('button', { name: 'Remove' }).className).toBe(className);
  });

  it('keeps touchTarget and pill off the <button>, without a React warning', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      render(
        <GlassButton density="compact" touchTarget="reach" pill>
          Edit
        </GlassButton>,
      );

      const button = screen.getByRole('button', { name: 'Edit' });
      expect(button.className).toBe('glass-btn glass-btn-compact glass-btn-reach glass-pill');
      expect(button.getAttributeNames().sort()).toEqual(['class', 'type']);
      expect(error).not.toHaveBeenCalled();
    } finally {
      error.mockRestore();
    }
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
