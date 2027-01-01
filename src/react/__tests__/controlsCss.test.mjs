// @vitest-environment node
// Rules that jsdom cannot show broken, checked on the stylesheets themselves. An .mjs file, like
// hoverMedia.test.mjs: it reads them with node:fs.
import { readFileSync } from 'node:fs';
import postcss from 'postcss';
import { buttonsCss } from '../../../scripts/buttons-css.mjs';
import { dropReset, unlayer } from '../../../scripts/unlayer.mjs';

const read = (file) => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
const glassCss = read('glass.css');
const controlsCss = read('controls.css');

describe.each([
  ['glass.css', glassCss],
  ['controls.css', controlsCss],
])('%s', (_, css) => {
  it('selects right to left by the dir attribute, never by :dir()', () => {
    // Lightning CSS rewrites :dir(rtl) to a list of :lang(), which dir="rtl" alone never matches.
    const selectors = [];
    postcss.parse(css).walkRules((rule) => selectors.push(rule.selector));
    expect(selectors.filter((selector) => selector.includes(':dir('))).toEqual([]);
  });

  it('keeps a vendor pseudo-element out of every list, where it would drop the whole rule', () => {
    const lists = [];
    postcss.parse(css).walkRules((rule) => {
      if (rule.selectors.length > 1 && /::(-webkit|-moz|details-content)/.test(rule.selector)) {
        lists.push(rule.selector);
      }
    });
    expect(lists).toEqual([]);
  });
});

describe('controls.css', () => {
  it('uses only keyframes it holds itself, so it does not lean on those of glass.css', () => {
    const root = postcss.parse(controlsCss);
    const own = new Set();
    root.walkAtRules('keyframes', (rule) => own.add(rule.params));
    const used = new Set();
    root.walkDecls('animation', (decl) => {
      if (decl.value !== 'none') used.add(decl.value.split(/\s/)[0]);
    });
    expect([...used].filter((name) => !own.has(name))).toEqual([]);
    expect([...own].filter((name) => !used.has(name))).toEqual([]);
  });

  it('lets a parent that sizes the tab bar to its content make it narrower', () => {
    // In a centred grid or flex box, `max-content` alone keeps every label on one line.
    const widths = [];
    const maxWidths = [];
    postcss.parse(controlsCss).walkRules('.glass-tabbar', (rule) => {
      rule.walkDecls('width', (decl) => widths.push(decl.value));
      rule.walkDecls('max-width', (decl) => maxWidths.push(decl.value));
    });
    expect(widths.at(-1)).toBe('fit-content');
    expect(maxWidths).toEqual(['100%']);
  });

  it('unwraps into an unlayered build', () => {
    expect(unlayer(controlsCss)).not.toContain('@layer');
  });
});

describe('the reset for pages without Tailwind', () => {
  it('is not in the unlayered build, where it would beat layered utilities', () => {
    expect(glassCss).toContain('@layer base.reset');
    expect(unlayer(dropReset(glassCss))).not.toMatch(/:where\(\.glass-btn, \.glass-input\)/);
  });

  it.each([
    ['glass.css', glassCss],
    ['buttons.css', buttonsCss(glassCss)],
  ])('takes the native border off a button in %s, at no specificity', (_, css) => {
    const resets = [];
    postcss.parse(css).walkDecls('border', (decl) => {
      if (decl.value === '0' && decl.parent.selector.includes('.glass-btn')) {
        resets.push(decl.parent.selector);
      }
    });
    expect(resets).toHaveLength(1);
    expect(resets[0]).toMatch(/^:where\(/);
  });
});
