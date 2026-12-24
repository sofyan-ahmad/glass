import { attachGlassLight } from '../light';

const box = (left: number, top: number, width = 100, height = 50) =>
  ({ left, top, right: left + width, bottom: top + height, width, height }) as DOMRect;

function lit(rect: DOMRect) {
  const element = document.createElement('div');
  element.className = 'glass-lit';
  element.getBoundingClientRect = () => rect;
  document.body.append(element);
  return element;
}

const light = (element: HTMLElement) => [
  element.style.getPropertyValue('--lg-light-x'),
  element.style.getPropertyValue('--lg-light-y'),
];

/** jsdom has no matchMedia. `change` flips the answer, as a system setting would. */
function stubMedia(matches: boolean) {
  const media = Object.assign(new EventTarget(), { matches });
  vi.stubGlobal('matchMedia', () => media);
  return (next: boolean) => {
    media.matches = next;
    media.dispatchEvent(new Event('change'));
  };
}

function movePointer(x: number, y: number) {
  document.dispatchEvent(new MouseEvent('pointermove', { clientX: x, clientY: y, bubbles: true }));
  vi.advanceTimersToNextFrame();
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('attachGlassLight', () => {
  it('puts the light where the pointer is, relative to each surface near it', () => {
    stubMedia(true);
    const near = lit(box(100, 100));
    const far = lit(box(2000, 100));
    const detach = attachGlassLight();

    movePointer(130, 110);

    expect(light(near)).toEqual(['30px', '10px']);
    expect(light(far)).toEqual(['', '']);
    detach();
  });

  it('serves surfaces added after it started', () => {
    stubMedia(true);
    const detach = attachGlassLight();
    const late = lit(box(0, 0));

    movePointer(5, 6);

    expect(light(late)).toEqual(['5px', '6px']);
    detach();
  });

  it('takes the light away when the pointer goes far off, leaves, or the owner stops it', () => {
    stubMedia(true);
    const surface = lit(box(0, 0));
    const detach = attachGlassLight();

    movePointer(5, 5);
    movePointer(1500, 5);
    expect(light(surface)).toEqual(['', '']);

    movePointer(5, 5);
    document.documentElement.dispatchEvent(new Event('pointerleave'));
    expect(light(surface)).toEqual(['', '']);

    movePointer(5, 5);
    detach();
    expect(light(surface)).toEqual(['', '']);
    movePointer(9, 9);
    expect(light(surface)).toEqual(['', '']);
  });

  it('stays off on a touch screen or with reduced motion, also when that changes', () => {
    const change = stubMedia(false);
    const surface = lit(box(0, 0));
    const detach = attachGlassLight();

    movePointer(5, 5);
    expect(light(surface)).toEqual(['', '']);

    change(true);
    movePointer(5, 5);
    expect(light(surface)).toEqual(['5px', '5px']);

    change(false);
    expect(light(surface)).toEqual(['', '']);
    detach();
  });
});
