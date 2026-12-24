/** How the glass bends what is behind it. All lengths are CSS pixels. */
export interface GlassLensOptions {
  /** Width of the curved edge, from the rim inward. The middle is flat and bends nothing. */
  bezel?: number;
  /** Height of the glass: a thicker lens bends more. */
  depth?: number;
  /** Refractive index. 1 is air (no bend), 1.5 is window glass. */
  ior?: number;
}

export interface LensMapOptions extends Required<GlassLensOptions> {
  width: number;
  height: number;
  /** Corner radius. Clamped to half the shorter side, as CSS does. */
  radius: number;
  /** Map pixels per CSS pixel. Below 1 for a large surface. Default 1. */
  resolution?: number;
}

export interface LensMap {
  /** RGBA. Red is the horizontal shift, green the vertical one; 128 is no shift. */
  data: Uint8ClampedArray;
  width: number;
  height: number;
  /** The `scale` for <feDisplacementMap>, in CSS pixels. */
  scale: number;
}

export const LENS_DEFAULTS: Required<GlassLensOptions> = { bezel: 22, depth: 26, ior: 1.5 };

/** The largest map drawn, in pixels. A bigger surface gets a coarser map, scaled up. */
const MAX_MAP_PIXELS = 400_000;
const NEUTRAL = 128;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));

/**
 * How far the glass moves the light at a distance `t` (0 rim to 1 end of the bezel).
 *
 * The bezel is a convex squircle, h(t) = depth · (1 - (1 - t)⁴)^¼: steep at the rim and level
 * where it meets the flat middle, so no seam shows there. A ray falling straight down meets
 * that slope at an angle, Snell's law (sin a = n · sin b) gives the angle inside the glass,
 * and the rest is how far it drifts before it reaches the bottom.
 */
export function lensShift(t: number, { bezel, depth, ior }: Required<GlassLensOptions>): number {
  if (t >= 1 || bezel <= 0) return 0;
  const inner = 1 - Math.max(t, 0);
  const curve = Math.max(1 - inner ** 4, 1e-6);
  const height = depth * curve ** 0.25;
  const slope = ((depth / bezel) * inner ** 3) / curve ** 0.75;
  const incoming = Math.atan(slope);
  const inside = Math.asin(Math.sin(incoming) / Math.max(ior, 1));
  return height * Math.tan(incoming - inside);
}

/** The displacement map of a rounded rectangle of glass. Pure: numbers in, pixels out. */
export function lensMap({
  width,
  height,
  radius,
  bezel,
  depth,
  ior,
  resolution = 1,
}: LensMapOptions): LensMap {
  const columns = Math.max(1, Math.round(width * resolution));
  const rows = Math.max(1, Math.round(height * resolution));
  const halfWidth = width / 2;
  const halfHeight = height / 2;
  const corner = clamp(radius, 0, Math.min(halfWidth, halfHeight));
  // The two bezels of a thin surface meet in its middle, never cross.
  const edge = Math.min(bezel, halfWidth, halfHeight);
  const shape = { bezel: edge, depth, ior };

  const shifts = new Float32Array(columns * rows * 2);
  let largest = 0;
  for (let row = 0; row < rows; row++) {
    const y = ((row + 0.5) / rows) * height - halfHeight;
    for (let column = 0; column < columns; column++) {
      const x = ((column + 0.5) / columns) * width - halfWidth;
      // The distance in from the rim of a rounded rectangle, and the direction out of it.
      const cornerX = Math.abs(x) - (halfWidth - corner);
      const cornerY = Math.abs(y) - (halfHeight - corner);
      let outX = 0;
      let outY = 0;
      let inside: number;
      if (cornerX > 0 && cornerY > 0) {
        const length = Math.hypot(cornerX, cornerY);
        outX = cornerX / length;
        outY = cornerY / length;
        inside = corner - length;
      } else if (cornerX > cornerY) {
        outX = 1;
        inside = corner - cornerX;
      } else {
        outY = 1;
        inside = corner - cornerY;
      }
      if (inside < 0 || inside >= edge) continue;
      const shift = lensShift(inside / edge, shape);
      largest = Math.max(largest, shift);
      // Convex glass bends light inward: the rim shows what lies nearer the middle.
      const at = (row * columns + column) * 2;
      shifts[at] = -Math.sign(x) * outX * shift;
      shifts[at + 1] = -Math.sign(y) * outY * shift;
    }
  }

  const data = new Uint8ClampedArray(columns * rows * 4);
  const perPixel = largest > 0 ? 127 / largest : 0;
  for (let pixel = 0; pixel < columns * rows; pixel++) {
    data[pixel * 4] = NEUTRAL + (shifts[pixel * 2] ?? 0) * perPixel;
    data[pixel * 4 + 1] = NEUTRAL + (shifts[pixel * 2 + 1] ?? 0) * perPixel;
    data[pixel * 4 + 2] = NEUTRAL;
    data[pixel * 4 + 3] = 255;
  }
  // A channel is 0 to 1 and 127 steps are `largest`, so 255 steps are this many pixels.
  return { data, width: columns, height: rows, scale: (largest * 255) / 127 };
}

/**
 * True when the browser renders SVG filters inside `backdrop-filter` (currently Chromium
 * only). Safari and Firefox accept the syntax but either ignore it or drop the whole
 * backdrop, so this checks the engine instead.
 */
export function supportsBackdropRefraction(): boolean {
  if (typeof navigator === 'undefined' || typeof CSS === 'undefined') return false;
  const uaData = (navigator as Navigator & { userAgentData?: { brands?: { brand: string }[] } })
    .userAgentData;
  const isChromium = !!uaData?.brands?.some((b) => b.brand === 'Chromium');
  return isChromium && CSS.supports('backdrop-filter', 'url(#lg-refract)');
}

const SVG = 'http://www.w3.org/2000/svg';
let lensCount = 0;

/** The element's corner radius in pixels: its computed value is a length or a percentage. */
function cornerRadius(element: HTMLElement, width: number): number {
  const first = getComputedStyle(element).borderTopLeftRadius.split(' ')[0] ?? '';
  const number = Number.parseFloat(first) || 0;
  return first.endsWith('%') ? (number / 100) * width : number;
}

function createSvg(name: string, attributes: Record<string, string | number>): SVGElement {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  return node;
}

/**
 * Makes an element with the class `glass-lens` a real lens: its edge bends the page behind it.
 * The filter is drawn for the element's own size and corners, and again when its size changes.
 *
 * Only Chromium can do this. Elsewhere it does nothing, and `glass-lens` stays the clear,
 * blurred glass its CSS draws. Returns a function that undoes it. When the corners change but
 * the size does not, undo it and attach it again.
 */
export function attachGlassLens(element: HTMLElement, options: GlassLensOptions = {}): () => void {
  if (!supportsBackdropRefraction()) return () => {};
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) return () => {};

  // `undefined` means the default, so a caller can pass its own optional props straight on.
  const lens = {
    bezel: options.bezel ?? LENS_DEFAULTS.bezel,
    depth: options.depth ?? LENS_DEFAULTS.depth,
    ior: options.ior ?? LENS_DEFAULTS.ior,
  };
  const svg = createSvg('svg', { 'aria-hidden': 'true', width: 0, height: 0 });
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  document.body.append(svg);

  let drawn = '';
  const draw = () => {
    // offset*, not getBoundingClientRect: a transform scales the filter with the element.
    const width = element.offsetWidth;
    const height = element.offsetHeight;
    if (width === 0 || height === 0) return;
    const radius = cornerRadius(element, width);
    const key = `${width} ${height} ${radius}`;
    if (key === drawn) return;
    drawn = key;

    const resolution = Math.min(1, Math.sqrt(MAX_MAP_PIXELS / (width * height)));
    const map = lensMap({ width, height, radius, resolution, ...lens });
    canvas.width = map.width;
    canvas.height = map.height;
    // The cast is here, not in LensMap: before TypeScript 5.7 the type takes no argument, and
    // LensMap is in the published types.
    const pixels = map.data as Uint8ClampedArray<ArrayBuffer>;
    context.putImageData(new ImageData(pixels, map.width, map.height), 0, 0);

    // A new id each time: Chromium keeps painting the old filter when only its contents change.
    const id = `lg-lens-${++lensCount}`;
    const box = { x: 0, y: 0, width, height };
    const filter = createSvg('filter', {
      id,
      ...box,
      filterUnits: 'userSpaceOnUse',
      primitiveUnits: 'userSpaceOnUse',
      // The map holds numbers, not colours: linearRGB would bend them.
      'color-interpolation-filters': 'sRGB',
    });
    filter.append(
      createSvg('feImage', {
        href: canvas.toDataURL(),
        ...box,
        preserveAspectRatio: 'none',
        result: 'map',
      }),
      createSvg('feDisplacementMap', {
        in: 'SourceGraphic',
        in2: 'map',
        scale: map.scale,
        xChannelSelector: 'R',
        yChannelSelector: 'G',
      }),
    );
    svg.replaceChildren(filter);
    element.style.setProperty('--lg-lens', `url(#${id})`);
    element.setAttribute('data-lg-lens', '');
  };

  draw();
  const observer = new ResizeObserver(draw);
  observer.observe(element, { box: 'border-box' });

  return () => {
    observer.disconnect();
    svg.remove();
    element.style.removeProperty('--lg-lens');
    element.removeAttribute('data-lg-lens');
  };
}
