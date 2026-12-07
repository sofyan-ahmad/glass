// @vitest-environment node
// buttons.css is glass.css cut down to the button. These tests run the generator on the source,
// since dist/ only exists after a build.
import { readFileSync } from 'node:fs';
import postcss from 'postcss';
import selectorParser from 'postcss-selector-parser';
import { glassButtonClasses } from '../../src/react/GlassButton.tsx';
import { BUTTON_CLASSES, buttonsCss } from '../buttons-css.mjs';

const glassCss = readFileSync(new URL('../../src/glass.css', import.meta.url), 'utf8');

const KEYFRAMES = /^(-webkit-)?keyframes$/i;
const ANIMATION = /^(-webkit-)?animation(-name)?$/i;

/** The classes of the other surfaces, which must not reach buttons.css. */
const OTHER_SURFACES = [
  '.glass-menu',
  '.glass-sheet',
  '.glass-chip',
  '.glass-toast',
  '.glass-tabs',
  '.glass-interactive',
  '.glass-lift',
  '.glass-thick',
  '.glass-edge',
  '.glass-bar',
];

/** Every variant of <GlassButton>, old and new. */
const VARIANTS = [
  'glass',
  'dark',
  'clear',
  'primary',
  'secondary',
  'danger',
  'success',
  'outline',
  'soft',
  'danger-outline',
  'outline-danger-hover',
  'ghost',
  'ghost-accent',
  'ghost-danger',
  'ghost-success',
  'ghost-inverse',
  'dashed',
  'inverse',
  'link',
];

/** A stylesheet in the shape buttonsCss() expects: a header comment first. */
const fixture = (css) => `/* fixture */\n${css}`;

/** The rules outside @keyframes, in source order. */
function styleRules(root) {
  const found = [];
  root.walkRules((rule) => {
    if (rule.parent.type === 'atrule' && KEYFRAMES.test(rule.parent.name)) return;
    found.push(rule);
  });
  return found;
}

const selectorsOf = (css) => styleRules(postcss.parse(css)).flatMap((rule) => rule.selectors);

const isTokenRule = (rule) => rule.selectors.every((selector) => selector === ':root');

/** True when the selector only matches an element with the class glass-btn, or one inside it. */
function needsButton(selector) {
  return selector.nodes.some(
    (node) =>
      (node.type === 'class' && node.value === 'glass-btn') ||
      (node.type === 'pseudo' &&
        [':is', ':where'].includes(node.value) &&
        node.nodes.every(needsButton)),
  );
}

/** Each rule as "@media … > { prop: value; … }", without its selector, layers ignored. */
function declarationsInOrder(root) {
  return styleRules(root).map((rule) => {
    const context = [];
    for (let parent = rule.parent; parent?.type === 'atrule'; parent = parent.parent) {
      if (parent.name.toLowerCase() !== 'layer')
        context.unshift(`@${parent.name} ${parent.params}`);
    }
    const declarations = rule.nodes
      .filter((node) => node.type === 'decl')
      .map((decl) => `${decl.prop}: ${decl.value};`);
    return `${context.join(' > ')} > { ${declarations.join(' ')} }`.replace(/\s+/g, ' ');
  });
}

describe('buttonsCss', () => {
  it('keeps only the button item of a selector list', () => {
    const css = fixture('.glass,\n.glass-btn,\n.glass-menu {\n  color: red;\n}\n');

    expect(selectorsOf(buttonsCss(css))).toEqual(['.glass-btn']);
  });

  it.each([
    [':is(.glass, .glass-btn, .glass-menu)::before', '.glass-btn::before'],
    [':where(.glass, .glass-btn, .glass-menu)', ':where(.glass-btn)'],
    [':is(.glass-interactive, .glass-btn):hover', '.glass-btn:hover'],
    ['.glass-outline:is(.glass-interactive, .glass-btn):hover', '.glass-outline.glass-btn:hover'],
    ['.glass-tinted', ':where(.glass-btn).glass-tinted'],
    ['.glass-pill', ':where(.glass-btn).glass-pill'],
    [
      '.glass-btn-compact:where(.glass-btn-sm)',
      ':where(.glass-btn).glass-btn-compact:where(.glass-btn-sm)',
    ],
    ['.glass-btn:is(.glass-tinted, .glass-danger)', '.glass-btn:is(.glass-tinted, .glass-danger)'],
    ['.glass-btn > svg', '.glass-btn > svg'],
  ])('rewrites %s to %s', (selector, expected) => {
    const css = fixture(`${selector} {\n  color: red;\n}\n`);

    expect(selectorsOf(buttonsCss(css))).toEqual([expected]);
  });

  it.each([
    '.glass',
    '.glass-menu.glass-dark',
    '.glass-dark .glass-menu-item:hover',
    '.glass-lift:hover',
    '.glass-thick',
    'dialog.glass-dialog[open]',
    '.not-a-glass-class',
  ])('drops a rule for %s', (selector) => {
    const css = fixture(`${selector} {\n  color: red;\n}\n.glass-btn {\n  color: blue;\n}\n`);

    expect(selectorsOf(buttonsCss(css))).toEqual(['.glass-btn']);
  });

  it('keeps the :root token rules as they are', () => {
    const css = fixture(
      '@layer base {\n  :root {\n    --x: 1;\n  }\n\n  @media (prefers-contrast: more) {\n    :root {\n      --x: 2;\n    }\n  }\n}\n',
    );

    expect(buttonsCss(css)).toContain(
      '@layer base {\n  :root {\n    --x: 1;\n  }\n\n  @media (prefers-contrast: more) {\n    :root {\n      --x: 2;\n    }\n  }\n}\n',
    );
  });

  it('drops a block left empty, and the comment above it', () => {
    const css = fixture(
      '/* About the menu. */\n@media (pointer: coarse) {\n  .glass-menu-item {\n    min-height: 44px;\n  }\n}\n\n/* About the button. */\n.glass-btn {\n  color: red;\n}\n',
    );

    const output = buttonsCss(css);

    expect(output).not.toContain('@media');
    expect(output).not.toContain('About the menu');
    expect(output).toContain('/* About the button. */\n.glass-btn {');
  });

  it.each(['@supports not (color: red)', '@media (prefers-contrast: more)'])(
    'keeps the button rules of an @media nested in %s, and drops one left empty',
    (outer) => {
      const css = fixture(
        `${outer} {\n  .glass-soft {\n    color: red;\n  }\n\n` +
          '  @media (hover: hover) {\n    .glass-lift:hover {\n      color: blue;\n    }\n  }\n\n' +
          '  @media (hover: hover) {\n' +
          '    .glass-outline:is(.glass-interactive, .glass-btn):hover {\n' +
          '      color: green;\n    }\n  }\n}\n',
      );

      const output = buttonsCss(css);

      expect(output).toContain(
        `${outer} {\n  :where(.glass-btn).glass-soft {\n    color: red;\n  }\n\n` +
          '  @media (hover: hover) {\n    .glass-outline.glass-btn:hover {\n' +
          '      color: green;\n    }\n  }\n}\n',
      );
      expect(output).not.toContain('glass-lift');
    },
  );

  it('drops the keyframes no kept rule uses, and keeps the ones it uses', () => {
    const css = fixture(
      '.glass-btn {\n  animation: lg-spin 1s linear;\n}\n.glass-menu {\n  animation: lg-pop 1s;\n}\n@keyframes lg-spin {\n  to {\n    transform: rotate(1turn);\n  }\n}\n@keyframes lg-pop {\n  from {\n    transform: scale(0.9);\n  }\n}\n',
    );

    const output = buttonsCss(css);

    expect(output).toContain('@keyframes lg-spin');
    expect(output).not.toContain('lg-pop');
  });

  it('refuses a cut that would make an :is() less specific', () => {
    const css = fixture(':is(.glass-menu.glass-dark, .glass-btn) {\n  color: red;\n}\n');

    expect(() => buttonsCss(css)).toThrow('specificity');
  });

  it('replaces the header with its own', () => {
    const output = buttonsCss(fixture('.glass-btn {\n  color: red;\n}\n'));

    expect(output).toMatch(/^\/\*\n \* @sofyan\/glass: buttons only\n/);
    expect(output).not.toContain('/* fixture */');
    expect(output).toContain('never both');
  });
});

describe('buttonsCss on src/glass.css', () => {
  const output = buttonsCss(glassCss);
  const root = postcss.parse(output);
  const rules = styleRules(root);

  it('has only rules that need the class glass-btn, besides the :root tokens', () => {
    const loose = [];
    for (const rule of rules.filter((each) => !isTokenRule(each))) {
      for (const selector of selectorParser().astSync(rule.selector).nodes) {
        if (!needsButton(selector)) loose.push(selector.toString().trim());
      }
    }

    expect(rules.length).toBeGreaterThan(0);
    expect(loose).toEqual([]);
  });

  it.each(OTHER_SURFACES)('has no selector naming %s', (name) => {
    const pattern = new RegExp(`${name.replace('.', '\\.')}(?![\\w-])`);

    expect(rules.flatMap((rule) => rule.selectors).filter((s) => pattern.test(s))).toEqual([]);
  });

  it('has no selector naming the bare .glass class', () => {
    const selectors = rules.flatMap((rule) => rule.selectors);

    expect(selectors.filter((selector) => /\.glass(?![\w-])/.test(selector))).toEqual([]);
  });

  it('styles every class <GlassButton> can put on a button, and no other glass class', () => {
    const fromGlassButton = new Set(
      [
        ...VARIANTS.map((variant) => glassButtonClasses({ variant })),
        glassButtonClasses({ size: 'sm' }),
        glassButtonClasses({ size: 'lg' }),
        glassButtonClasses({ density: 'compact', touchTarget: 'reach', block: true, pill: true }),
      ].flatMap((classes) => classes.split(' ')),
    );
    const styled = new Set();
    for (const rule of rules) {
      selectorParser((selectors) => {
        selectors.walkClasses((node) => {
          styled.add(node.value);
        });
      }).processSync(rule.selector);
    }

    expect(BUTTON_CLASSES).toEqual(fromGlassButton);
    expect(styled).toEqual(fromGlassButton);
  });

  it('keeps the link variant, scoped to the button, with its hover underline in hover media', () => {
    const declarations = (selector) =>
      rules
        .filter((rule) => rule.selectors.includes(selector))
        .flatMap((rule) => rule.nodes.filter((node) => node.type === 'decl'))
        .map((decl) => `${decl.prop}: ${decl.value}`);
    const hover = ".glass-link.glass-btn:not(:disabled, [aria-disabled='true']):hover";
    const hoverRule = rules.find((rule) => rule.selector === hover);

    expect(declarations(':where(.glass-btn).glass-link')).toEqual(
      expect.arrayContaining(['--lg-fill-hover: transparent', 'padding-inline: 0']),
    );
    expect(declarations(':where(.glass-btn).glass-link::before')).toEqual(['content: none']);
    expect(hoverRule.parent).toMatchObject({
      type: 'atrule',
      name: 'media',
      params: '(hover: hover)',
    });
    expect(declarations(hover)).toEqual([
      'text-decoration: underline',
      'text-underline-offset: 0.15em',
    ]);
  });

  it('keeps every :root token rule of glass.css', () => {
    const tokens = (css) =>
      styleRules(postcss.parse(css))
        .filter(isTokenRule)
        .map((rule) => rule.toString());

    expect(tokens(output)).toEqual(tokens(glassCss));
  });

  it('keeps the declarations of each rule it keeps, in the source order', () => {
    const source = declarationsInOrder(postcss.parse(glassCss));
    let at = 0;
    const missing = [];
    for (const rule of declarationsInOrder(root)) {
      const found = source.indexOf(rule, at);
      if (found === -1) missing.push(rule);
      else at = found + 1;
    }

    expect(missing).toEqual([]);
  });

  it('leaves no empty block and no unused keyframes', () => {
    const empty = [];
    const keyframes = [];
    root.walkAtRules((atRule) => {
      if (KEYFRAMES.test(atRule.name)) keyframes.push(atRule.params);
      if (atRule.nodes?.every((node) => node.type === 'comment')) {
        empty.push(`@${atRule.name} ${atRule.params}`);
      }
    });
    const animations = [];
    root.walkDecls(ANIMATION, (decl) => {
      animations.push(...decl.value.split(/[\s,]+/));
    });

    expect(empty).toEqual([]);
    expect(keyframes.filter((name) => !animations.includes(name))).toEqual([]);
  });

  it('keeps the layer order and the layers of glass.css', () => {
    const layers = (css) => {
      const found = [];
      postcss.parse(css).walkAtRules('layer', (atRule) => {
        found.push(atRule.nodes ? `${atRule.params} { }` : `${atRule.params};`);
      });
      return found;
    };

    expect(layers(output)).toEqual(layers(glassCss));
    expect(layers(output)[0]).toBe('theme, base, components, utilities;');
  });
});
