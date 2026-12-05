// @vitest-environment node
// Compact buttons give up the 44px touch target for density with a mouse, but must stay at or
// above the 24×24 CSS px of WCAG 2.2 SC 2.5.8 Target Size (Minimum, AA). On a touch screen
// they get the 44×44 CSS px of SC 2.5.5 Target Size (Enhanced, AAA) back: by growing (the
// default), or with touchTarget="reach" by a 44px hit area around the compact button.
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
const REACH_SELECTORS = [
  '.glass-btn-compact.glass-btn-reach',
  '.glass-btn-compact.glass-btn-reach:where(.glass-btn-sm)',
  '.glass-btn-compact.glass-btn-reach:where(.glass-btn-lg)',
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

/** The rules that sit in exactly the `@media` list `media`, innermost first. */
function rulesIn(media, keep) {
  const found = [];
  glassCss.walkRules((rule) => {
    if (!keep(rule.selector)) return;
    if (mediaAround(rule).join('\n') !== media.join('\n')) return;
    found.push(rule);
  });
  return found;
}

/** The compact button rules (without reach) under `media`. */
const compactRules = (media = []) =>
  rulesIn(
    media,
    (selector) => selector.includes('.glass-btn-compact') && !selector.includes('.glass-btn-reach'),
  );

/** The reach rules under `media`. */
const reachRules = (media = []) =>
  rulesIn(media, (selector) => selector.includes('.glass-btn-reach'));

/** The min-height of each selector of `rules`, by selector. */
function minHeights(rules) {
  const found = {};
  for (const rule of rules) {
    rule.walkDecls('min-height', (decl) => {
      for (const selector of rule.selectors) found[selector] = decl.value;
    });
  }
  return found;
}

/** The declarations of a rule, as { prop: value }. */
function declarations(rule) {
  const found = {};
  rule.walkDecls((decl) => {
    found[decl.prop] = decl.value;
  });
  return found;
}

describe('compact buttons', () => {
  it('set a min-height for each size', () => {
    expect(Object.keys(minHeights(compactRules()))).toEqual(COMPACT_SELECTORS);
  });

  it('are at least 24px tall (WCAG 2.2 SC 2.5.8)', () => {
    for (const value of Object.values(minHeights(compactRules()))) {
      expect(value).toMatch(/^\d+(\.\d+)?px$/);
      expect(Number.parseFloat(value)).toBeGreaterThanOrEqual(MIN_TARGET_PX);
    }
  });
});

describe('compact buttons on a coarse pointer', () => {
  it('are 44px tall for each size (WCAG 2.2 SC 2.5.5)', () => {
    expect(minHeights(compactRules([COARSE_POINTER]))).toEqual(
      Object.fromEntries(COMPACT_SELECTORS.map((selector) => [selector, `${TOUCH_TARGET_PX}px`])),
    );
  });

  it('change only the min-height, so the padding and text stay compact', () => {
    const properties = new Set();
    for (const rule of [...compactRules([COARSE_POINTER]), ...reachRules([COARSE_POINTER])]) {
      if (rule.selector.endsWith('::after')) continue;
      rule.walkDecls((decl) => {
        properties.add(decl.prop);
      });
    }

    expect([...properties]).toEqual(['min-height']);
  });
});

describe('compact buttons with touchTarget="reach" on a coarse pointer', () => {
  it('keep the compact height of each size', () => {
    const compact = Object.values(minHeights(compactRules()));

    expect(minHeights(reachRules([COARSE_POINTER]))).toEqual(
      Object.fromEntries(REACH_SELECTORS.map((selector, index) => [selector, compact[index]])),
    );
  });

  it('come after the 44px rule, so they win it', () => {
    const [grow] = compactRules([COARSE_POINTER]);
    const [firstReach] = reachRules([COARSE_POINTER]);

    expect(grow.parent).toBe(firstReach.parent);
    expect(grow.parent.index(grow)).toBeLessThan(grow.parent.index(firstReach));
  });

  it('get an invisible hit area 44px tall, centred on the button', () => {
    const after = reachRules([COARSE_POINTER]).filter((rule) => rule.selector.endsWith('::after'));

    expect(after.map((rule) => rule.selector)).toEqual(['.glass-btn-reach::after']);
    expect(declarations(after[0])).toEqual({
      content: "''",
      position: 'absolute',
      'inset-inline': '0',
      'inset-block': `min(0px, calc((100% - ${TOUCH_TARGET_PX}px) / 2))`,
    });
  });

  it('change nothing with a fine pointer', () => {
    expect(reachRules()).toEqual([]);
  });
});

describe('button radius', () => {
  /** The border-radius of each button size rule outside any @media, by selector. */
  function radii() {
    const found = {};
    glassCss.walkRules((rule) => {
      if (mediaAround(rule).length > 0) return;
      if (!rule.selectors.every((selector) => selector.startsWith('.glass-btn'))) return;
      rule.walkDecls('border-radius', (decl) => {
        found[rule.selector] = decl.value;
      });
    });
    return found;
  }

  it('reads --lg-btn-radius at every size and density, with the old radius as its fallback', () => {
    expect(radii()).toEqual({
      '.glass-btn': 'var(--lg-btn-radius, var(--lg-radius-sm))',
      '.glass-btn-compact': 'var(--lg-btn-radius, 0.625rem)',
      '.glass-btn-compact:where(.glass-btn-sm)': 'var(--lg-btn-radius, 0.5rem)',
    });
  });

  it('loses to glass-pill, which comes later and is as specific', () => {
    const order = [];
    glassCss.walkRules((rule) => {
      if (rule.selector in radii() || rule.selector === '.glass-pill') order.push(rule.selector);
    });

    expect(order.at(-1)).toBe('.glass-pill');
  });
});
