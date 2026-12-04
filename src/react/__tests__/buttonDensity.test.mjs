// @vitest-environment node
// Compact buttons give up the 44px touch target for density with a mouse, but must stay at or
// above the 24×24 CSS px of WCAG 2.2 SC 2.5.8 Target Size (Minimum, AA). On a touch screen
// they get the 44×44 CSS px of SC 2.5.5 Target Size (Enhanced, AAA) back.
// An .mjs file, like sheetMedia.test.mjs: it reads the stylesheet with node:fs.
import { readFileSync } from 'node:fs';
import postcss from 'postcss';

const MIN_TARGET_PX = 24;
const TOUCH_TARGET_PX = 44;
const COARSE_POINTER = '(pointer: coarse)';
const COMPACT_SELECTORS = [
  '.glass-btn-compact',
  '.glass-btn-compact:where(.glass-btn-sm)',
  '.glass-btn-compact:where(.glass-btn-lg)',
];

const glassCss = postcss.parse(readFileSync(new URL('../../glass.css', import.meta.url), 'utf8'));

/** The params of every `@media` that `node` sits in, innermost first. */
function mediaAround(node) {
  const found = [];
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.type === 'atrule' && parent.name === 'media') found.push(parent.params);
  }
  return found;
}

/** The compact button rules that sit in exactly the `@media` list `media`, innermost first. */
function compactRules(media = []) {
  const found = [];
  glassCss.walkRules((rule) => {
    if (!rule.selector.includes('.glass-btn-compact')) return;
    if (mediaAround(rule).join('\n') !== media.join('\n')) return;
    found.push(rule);
  });
  return found;
}

/** The min-height of each compact button selector under `media`, by selector. */
function compactMinHeights(media = []) {
  const found = {};
  for (const rule of compactRules(media)) {
    rule.walkDecls('min-height', (decl) => {
      for (const selector of rule.selectors) found[selector] = decl.value;
    });
  }
  return found;
}

describe('compact buttons', () => {
  it('set a min-height for each size', () => {
    expect(Object.keys(compactMinHeights())).toEqual(COMPACT_SELECTORS);
  });

  it('are at least 24px tall (WCAG 2.2 SC 2.5.8)', () => {
    for (const value of Object.values(compactMinHeights())) {
      expect(value).toMatch(/^\d+(\.\d+)?px$/);
      expect(Number.parseFloat(value)).toBeGreaterThanOrEqual(MIN_TARGET_PX);
    }
  });
});

describe('compact buttons on a coarse pointer', () => {
  it('are 44px tall for each size (WCAG 2.2 SC 2.5.5)', () => {
    expect(compactMinHeights([COARSE_POINTER])).toEqual(
      Object.fromEntries(COMPACT_SELECTORS.map((selector) => [selector, `${TOUCH_TARGET_PX}px`])),
    );
  });

  it('change only the min-height, so the padding and text stay compact', () => {
    const properties = new Set();
    for (const rule of compactRules([COARSE_POINTER])) {
      rule.walkDecls((decl) => {
        properties.add(decl.prop);
      });
    }

    expect([...properties]).toEqual(['min-height']);
  });
});
