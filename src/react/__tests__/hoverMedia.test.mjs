// @vitest-environment node
// On a touch screen :hover sticks after a tap, so a tapped button would keep its hover fill.
// Every hover style therefore sits in @media (hover: hover), as with Tailwind v4's hover:
// variant, and nothing else does: :focus-visible and :active still show on touch. Checked on
// the sources and on the files the build generates from them. An .mjs file, like
// buttonDensity.test.mjs: it reads the stylesheets with node:fs.
import { readFileSync } from 'node:fs';
import postcss from 'postcss';
import { buttonsCss } from '../../../scripts/buttons-css.mjs';
import { unlayer } from '../../../scripts/unlayer.mjs';

const HOVER_MEDIA = '(hover: hover)';
const HOVER = /:hover(?![\w-])/;

const read = (file) => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
const glassCss = read('glass.css');
const darkCss = read('dark.css');
const controlsCss = read('controls.css');

const STYLESHEETS = [
  ['src/glass.css', glassCss],
  ['src/dark.css', darkCss],
  ['src/controls.css', controlsCss],
  ['buttons.css', buttonsCss(glassCss)],
  ['glass.unlayered.css', unlayer(glassCss)],
  ['dark.unlayered.css', unlayer(darkCss)],
];

/** The params of every `@media` that `node` sits in, innermost first. */
function mediaAround(node) {
  const found = [];
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.type === 'atrule' && parent.name === 'media') found.push(parent.params);
  }
  return found;
}

const inHoverMedia = (node) => mediaAround(node).some((params) => params.includes(HOVER_MEDIA));

/** Each selector of each rule, with whether the rule sits in @media (hover: hover). */
function selectors(css) {
  const found = [];
  postcss.parse(css).walkRules((rule) => {
    const hoverMedia = inHoverMedia(rule);
    for (const selector of rule.selectors) found.push({ selector, hoverMedia });
  });
  return found;
}

describe.each(STYLESHEETS)('%s', (_, css) => {
  const all = selectors(css);

  it('puts every :hover selector in @media (hover: hover)', () => {
    const hover = all.filter(({ selector }) => HOVER.test(selector));

    expect(hover.length).toBeGreaterThan(0);
    expect(hover.filter(({ hoverMedia }) => !hoverMedia).map(({ selector }) => selector)).toEqual(
      [],
    );
  });

  it('puts nothing else in it, so focus and press styles still show on touch', () => {
    const inside = all.filter(({ hoverMedia }) => hoverMedia);

    expect(inside.filter(({ selector }) => !HOVER.test(selector))).toEqual([]);
  });
});

describe('reduced motion', () => {
  it('still undoes the hover lift, after it, on a device that can hover', () => {
    const lifts = [];
    postcss.parse(glassCss).walkRules('.glass-lift:hover', (rule) => {
      const transform = rule.nodes.find((node) => node.prop === 'transform');
      lifts.push([mediaAround(rule), transform?.value]);
    });

    expect(lifts).toEqual([
      [[HOVER_MEDIA], 'translateY(-4px)'],
      [[HOVER_MEDIA, '(prefers-reduced-motion: reduce)'], 'none'],
    ]);
  });
});

describe('disabled', () => {
  // A hover fill on a disabled button would say it still takes the press. Checked on the
  // source and on buttons.css, which rewrites the selector.
  it.each([
    ['src/glass.css', glassCss],
    ['buttons.css', buttonsCss(glassCss)],
  ])('gives a disabled button no hover fill, at no extra specificity, in %s', (_, css) => {
    const fills = [];
    postcss.parse(css).walkDecls('background-color', (decl) => {
      if (decl.value === 'var(--lg-fill-hover)') fills.push(...decl.parent.selectors);
    });

    expect(fills.length).toBeGreaterThan(0);
    for (const selector of fills) {
      expect(selector).toContain(":where(:not(:disabled, [aria-disabled='true'])):hover");
    }
  });
});
