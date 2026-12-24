import { fireEvent, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import * as glass from '..';
import { Glass } from '../Glass';
import { GlassAccordion, GlassAccordionItem, GlassTabBar, GlassTabBarItem } from '../GlassLayout';
import { GlassLens } from '../GlassLens';
import { GlassProgress, GlassSkeleton, GlassSpinner } from '../GlassStatus';

describe('GlassAccordion', () => {
  const items = (
    <>
      <GlassAccordionItem title="One" defaultOpen>
        1
      </GlassAccordionItem>
      <GlassAccordionItem title="Two">2</GlassAccordionItem>
    </>
  );
  const names = (container: HTMLElement) =>
    Array.from(container.querySelectorAll('details'), (item) => item.getAttribute('name'));

  it('lets several stay open by default', () => {
    const { container } = render(<GlassAccordion>{items}</GlassAccordion>);
    expect(names(container)).toEqual([null, null]);
    expect(container.querySelectorAll('details[open]')).toHaveLength(1);
  });

  it('tells of a change, not of the item that is open from the start', () => {
    const onToggle = vi.fn();
    const { container } = render(
      <GlassAccordionItem title="One" defaultOpen onToggle={onToggle}>
        1
      </GlassAccordionItem>,
    );
    const item = container.querySelector('details')!;
    onToggle.mockClear();
    fireEvent(item, new Event('toggle')); // what a browser sends on insertion
    expect(onToggle).not.toHaveBeenCalled();

    item.open = false;
    fireEvent(item, new Event('toggle'));
    expect(onToggle).toHaveBeenCalledExactlyOnceWith(false);
  });

  it('shares a name when single, so the browser keeps one open', () => {
    const { container } = render(<GlassAccordion type="single">{items}</GlassAccordion>);
    const [one, two] = names(container);
    expect(one).toBeTruthy();
    expect(two).toBe(one);
  });
});

describe('GlassTabBar', () => {
  it('is a named navigation that marks the current page', () => {
    render(
      <GlassTabBar label="Main">
        <GlassTabBarItem href="/" label="Home" icon={<svg />} active />
        <GlassTabBarItem href="/a" label="Alerts" icon={<svg />} badge={3} badgeLabel="3 unread" />
        <GlassTabBarItem as="button" type="button" label="More" icon={<svg />} />
      </GlassTabBar>,
    );
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
    // The number is decoration; its words are what is read.
    expect(screen.getByRole('link', { name: 'Alerts 3 unread' })).toHaveAttribute('href', '/a');
    expect(screen.getByRole('button', { name: 'More' })).toBeInTheDocument();
  });
});

describe('GlassProgress', () => {
  it('says how far it is, kept inside its range', () => {
    render(<GlassProgress label="Sold" value={300} max={200} />);
    const bar = screen.getByRole('progressbar', { name: 'Sold' });
    expect(bar).toHaveAttribute('aria-valuenow', '200');
    expect(bar).toHaveAttribute('aria-valuetext', '100%');
  });

  it.each([undefined, Number.NaN])('gives no value when it has none (%s)', (value) => {
    render(<GlassProgress label="Printing" value={value} />);
    expect(screen.getByRole('progressbar')).not.toHaveAttribute('aria-valuenow');
  });
});

describe('GlassSpinner and GlassSkeleton', () => {
  it('reads a spinner only when it has a label', () => {
    const { container, rerender } = render(<GlassSpinner />);
    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true');
    rerender(<GlassSpinner label="Loading seats" />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading seats');
  });

  it('hides the skeleton and draws one bar a line', () => {
    const { container } = render(<GlassSkeleton lines={3} />);
    expect(container.querySelectorAll('.glass-skeleton[aria-hidden="true"]')).toHaveLength(3);
  });
});

describe('GlassLens', () => {
  it('is clear glass with its class where the browser cannot refract', () => {
    render(
      <GlassLens data-testid="lens" lit className="mine">
        Hi
      </GlassLens>,
    );
    expect(screen.getByTestId('lens')).toHaveClass(
      'glass',
      'glass-pill',
      'glass-lit',
      'glass-lens',
      'mine',
    );
  });

  it('is an option of <Glass> to follow the light', () => {
    render(<Glass lit>Card</Glass>);
    expect(screen.getByText('Card')).toHaveClass('glass', 'glass-lit');
  });
});

describe('on the server', () => {
  it('renders every new component without a browser', () => {
    const {
      GlassCommand,
      GlassLight,
      GlassSegmented,
      GlassSlider,
      GlassSwitch,
      GlassTooltip,
      GlassPopover,
    } = glass;
    const html = renderToString(
      <>
        <GlassLight />
        <GlassLens>lens</GlassLens>
        <GlassSwitch label="Switch" />
        <GlassSlider label="Slider" defaultValue={10} />
        <GlassSegmented
          label="Range"
          options={[{ value: 'a', label: 'A' }]}
          value="a"
          onChange={() => {}}
        />
        <GlassTooltip content="tip">
          <button>b</button>
        </GlassTooltip>
        <GlassPopover open onClose={() => {}} anchor={{ current: null }} label="p" />
        <GlassCommand open={false} onClose={() => {}} items={[]} />
      </>,
    );
    expect(html).toContain('--lg-slider-fill:0.1');
  });
});
