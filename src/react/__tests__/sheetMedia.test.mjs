// @vitest-environment node
// glass.css and tailwind.css cannot import GLASS_SHEET_MEDIA, so they repeat its query. This
// keeps every copy the same string, so the layout and the gesture switch at the same width.
// An .mjs file, like scripts/__tests__: it reads the stylesheets with node:fs.
import { readFileSync } from 'node:fs';
import postcss from 'postcss';
import { GLASS_SHEET_MEDIA } from '../../core/swipe.ts';

const parse = (file) =>
  postcss.parse(readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'));

/** The params of every `@media` that `node` sits in, innermost first. */
function mediaAround(node) {
  const found = [];
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.type === 'atrule' && parent.name === 'media') found.push(parent.params);
  }
  return found;
}

describe('the sheet-mode query', () => {
  it('is the one glass.css shows the grabber under', () => {
    const queries = [];
    parse('glass.css').walkRules('.glass-dialog-grabber', (rule) => {
      queries.push(...mediaAround(rule));
    });

    expect(queries).toEqual([GLASS_SHEET_MEDIA]);
  });

  it('is the only one glass.css uses with the phone breakpoint', () => {
    const queries = [];
    parse('glass.css').walkAtRules('media', (atRule) => {
      if (atRule.params.includes('639.98px')) queries.push(atRule.params);
    });

    expect(queries).toEqual([GLASS_SHEET_MEDIA]);
  });

  it('is the one the lg-sheet variant in tailwind.css applies under', () => {
    const queries = [];
    parse('tailwind.css').walkAtRules('custom-variant', (variant) => {
      if (variant.params !== 'lg-sheet') return;
      variant.walkAtRules('media', (atRule) => {
        queries.push(atRule.params);
      });
    });

    expect(queries).toEqual([GLASS_SHEET_MEDIA]);
  });
});
