import { attachGlassLens, LENS_DEFAULTS, lensMap, lensShift } from '../lens';

const shape = { ...LENS_DEFAULTS, bezel: 20, depth: 30 };
const SIZE = { width: 100, height: 60, radius: 20 };

/** The shift at a pixel, in CSS px, the way <feDisplacementMap> reads the map. */
function shiftAt(map: ReturnType<typeof lensMap>, column: number, row: number) {
  const at = (row * map.width + column) * 4;
  const read = (value = 0) => (value / 255 - 0.5) * map.scale;
  return { x: read(map.data[at]), y: read(map.data[at + 1]) };
}

describe('lensShift', () => {
  it('bends nothing where the glass is flat', () => {
    expect(lensShift(1, shape)).toBe(0);
    expect(lensShift(1.5, shape)).toBe(0);
  });

  it('bends nothing when the glass is air', () => {
    expect(lensShift(0.2, { ...shape, ior: 1 })).toBeCloseTo(0);
  });

  it('meets the flat middle without a seam', () => {
    expect(lensShift(0.99, shape)).toBeLessThan(0.01);
  });

  it('bends more with a higher refractive index and with deeper glass', () => {
    expect(lensShift(0.3, { ...shape, ior: 2 })).toBeGreaterThan(lensShift(0.3, shape));
    expect(lensShift(0.3, { ...shape, depth: 60 })).toBeGreaterThan(lensShift(0.3, shape));
  });

  it("follows Snell's law", () => {
    const t = 0.3;
    const curve = 1 - 0.7 ** 4;
    const incoming = Math.atan(((30 / 20) * 0.7 ** 3) / curve ** 0.75);
    const inside = Math.asin(Math.sin(incoming) / 1.5);
    expect(lensShift(t, shape)).toBeCloseTo(30 * curve ** 0.25 * Math.tan(incoming - inside));
  });
});

describe('lensMap', () => {
  const map = lensMap({ ...SIZE, ...shape });

  it('is as big as the surface, and leaves its middle alone', () => {
    expect([map.width, map.height]).toEqual([100, 60]);
    const middle = shiftAt(map, 50, 30);
    // 128 of 255 is the nearest to no shift that 8 bits can say.
    expect(Math.abs(middle.x)).toBeLessThan(map.scale / 255);
    expect(Math.abs(middle.y)).toBeLessThan(map.scale / 255);
  });

  it('pulls what each edge shows from nearer the middle', () => {
    expect(shiftAt(map, 3, 30).x).toBeGreaterThan(1);
    expect(shiftAt(map, 96, 30).x).toBeLessThan(-1);
    expect(shiftAt(map, 50, 3).y).toBeGreaterThan(1);
    expect(shiftAt(map, 50, 56).y).toBeLessThan(-1);
  });

  it('bends a corner along its radius', () => {
    const corner = shiftAt(map, 7, 7);
    expect(corner.x).toBeGreaterThan(1);
    expect(corner.x).toBeCloseTo(corner.y, 0);
  });

  it('draws a coarser map of a big surface, with the same shifts in CSS px', () => {
    const coarse = lensMap({ ...SIZE, ...shape, resolution: 0.5 });
    expect([coarse.width, coarse.height]).toEqual([50, 30]);
    expect(shiftAt(coarse, 3, 15).x).toBeCloseTo(shiftAt(map, 6, 30).x, -0.5);
  });

  it('holds no shift at all for glass with no depth', () => {
    const flat = lensMap({ ...SIZE, ...shape, depth: 0 });
    expect(flat.scale).toBe(0);
    expect(new Set(flat.data)).toEqual(new Set([128, 255]));
  });
});

describe('attachGlassLens', () => {
  it('leaves the element alone where the browser cannot refract', () => {
    const element = document.createElement('div');
    const detach = attachGlassLens(element);

    expect(element.hasAttribute('data-lg-lens')).toBe(false);
    expect(document.querySelector('svg')).toBeNull();
    expect(detach).not.toThrow();
  });
});
