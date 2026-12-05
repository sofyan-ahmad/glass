// @vitest-environment node
// The flat buttons (outline, soft, the ghosts, dashed, inverse, ...) share one set of rules: no
// blur, sheen, shadow or specular rim, a border in forced colours where they need an edge, and
// no dark fill from dark.css. A flat variant missing from one of these lists renders as glass
// there. An .mjs file, like buttonDensity.test.mjs: it reads the stylesheets with node:fs.
import { readFileSync } from 'node:fs';
import postcss from 'postcss';
import selectorParser from 'postcss-selector-parser';

const FLAT = [
  '.glass-outline',
  '.glass-outline-danger',
  '.glass-outline-danger-hover',
  '.glass-soft',
  '.glass-ghost',
  '.glass-ghost-accent',
  '.glass-ghost-danger',
  '.glass-ghost-success',
  '.glass-ghost-inverse',
  '.glass-dashed',
  '.glass-inverse',
];
const CLEAR_AT_REST = [
  '.glass-ghost',
  '.glass-ghost-accent',
  '.glass-ghost-danger',
  '.glass-ghost-success',
  '.glass-ghost-inverse',
  '.glass-dashed',
];

const read = (file) => postcss.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
const glassCss = read('../../glass.css');
const darkCss = read('../../dark.css');

/** The at-rules (other than @layer) around a node, outermost first. */
function context(node) {
  const found = [];
  for (let parent = node.parent; parent?.type === 'atrule'; parent = parent.parent) {
    if (parent.name !== 'layer') found.unshift(`@${parent.name} ${parent.params}`);
  }
  return found.join(' > ');
}

/** The selectors of each rule under `at` (no at-rule: '') that sets every `prop: value`. */
function selectorsSetting(root, at, declarations) {
  const found = [];
  root.walkRules((rule) => {
    if (context(rule) !== at) return;
    const set = {};
    rule.walkDecls((decl) => {
      set[decl.prop] = decl.value;
    });
    if (Object.entries(declarations).every(([prop, value]) => set[prop] === value)) {
      found.push(rule.selectors);
    }
  });
  return found;
}

describe('flat buttons', () => {
  it('drop the blur, the sheen and the shadow', () => {
    expect(
      selectorsSetting(glassCss, '', {
        '--lg-shadow': '0 0 #0000',
        '--lg-surface-sheen': 'none',
        'backdrop-filter': 'none',
      }),
    ).toEqual([FLAT]);
  });

  it('drop the specular rim', () => {
    expect(selectorsSetting(glassCss, '', { content: 'none' })).toEqual([
      FLAT.map((selector) => `${selector}::before`),
    ]);
  });

  it('are clear at rest when they are ghosts or dashed', () => {
    expect(
      selectorsSetting(glassCss, '', { '--lg-fill': 'transparent', '--lg-edge': 'transparent' }),
    ).toEqual([CLEAR_AT_REST]);
  });

  it('give outline-danger-hover the outline rules at rest', () => {
    const outline = { '--lg-edge': 'rgb(var(--lg-c-line) / 0.14)', color: 'rgb(var(--lg-c-ink))' };

    expect(selectorsSetting(glassCss, '', outline)).toEqual([
      ['.glass-outline', '.glass-outline-danger-hover'],
    ]);
    expect(selectorsSetting(glassCss, '', { '--lg-fill': 'rgb(var(--lg-c-paper))' })).toEqual([
      ['.glass-outline', '.glass-outline-danger', '.glass-outline-danger-hover'],
    ]);
  });

  it('give dashed a real dashed border, as the inset edge cannot be dashed', () => {
    expect(
      selectorsSetting(glassCss, '', {
        border: '1px dashed var(--lg-dash, rgb(var(--lg-c-line) / 0.3))',
      }),
    ).toEqual([['.glass-dashed']]);
  });

  it('keep an edge in forced colours where they need one', () => {
    const forced = '@media (forced-colors: active)';

    expect(selectorsSetting(glassCss, forced, { border: '1px solid ButtonText' })).toEqual([
      [
        '.glass-outline',
        '.glass-outline-danger',
        '.glass-outline-danger-hover',
        '.glass-soft',
        '.glass-inverse',
      ],
    ]);
    expect(selectorsSetting(glassCss, forced, { 'border-color': 'ButtonText' })).toEqual([
      ['.glass-dashed'],
    ]);
  });
});

describe('success text', () => {
  it('is a token in glass.css and is retuned by dark.css', () => {
    const value = (root) => {
      let found;
      root.walkDecls('--lg-success-text', (decl) => {
        found = decl.value;
      });
      return found;
    };

    expect(value(glassCss)).toBe('#1a7f37');
    expect(value(darkCss)).toBe('#30d158');
  });
});

describe('dark.css', () => {
  it('leaves every flat button out of the denser menu and sheet fills', () => {
    const skipped = [];
    darkCss.walkRules((rule) => {
      if (!/\.glass-(menu|sheet):where/.test(rule.selector)) return;
      const classes = [];
      selectorParser((selectors) => {
        selectors.walkPseudos((pseudo) => {
          if (pseudo.value !== ':not') return;
          pseudo.walkClasses((node) => {
            classes.push(`.${node.value}`);
          });
        });
      }).processSync(rule.selector);
      skipped.push(classes);
    });

    expect(skipped).toHaveLength(2);
    for (const classes of skipped) expect(classes).toEqual(expect.arrayContaining(FLAT));
  });
});
