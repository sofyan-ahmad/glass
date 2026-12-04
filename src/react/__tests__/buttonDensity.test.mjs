// @vitest-environment node
// Compact buttons give up the 44px touch target for density, but must stay at or above the
// 24×24 CSS px of WCAG 2.2 SC 2.5.8 Target Size (Minimum, AA).
// An .mjs file, like sheetMedia.test.mjs: it reads the stylesheet with node:fs.
import { readFileSync } from 'node:fs';
import postcss from 'postcss';

const MIN_TARGET_PX = 24;

const glassCss = postcss.parse(readFileSync(new URL('../../glass.css', import.meta.url), 'utf8'));

/** The min-height of each compact button rule, by selector. */
function compactMinHeights() {
  const found = {};
  glassCss.walkRules((rule) => {
    if (!rule.selector.includes('.glass-btn-compact')) return;
    rule.walkDecls('min-height', (decl) => {
      found[rule.selector] = decl.value;
    });
  });
  return found;
}

describe('compact buttons', () => {
  it('set a min-height for each size', () => {
    expect(Object.keys(compactMinHeights())).toEqual([
      '.glass-btn-compact',
      '.glass-btn-compact:where(.glass-btn-sm)',
      '.glass-btn-compact:where(.glass-btn-lg)',
    ]);
  });

  it('are at least 24px tall (WCAG 2.2 SC 2.5.8)', () => {
    for (const value of Object.values(compactMinHeights())) {
      expect(value).toMatch(/^\d+(\.\d+)?px$/);
      expect(Number.parseFloat(value)).toBeGreaterThanOrEqual(MIN_TARGET_PX);
    }
  });
});
