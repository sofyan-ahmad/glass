// @vitest-environment node
import { readFileSync } from 'node:fs';
import postcss from 'postcss';
import { unlayer } from '../unlayer.mjs';

const collapse = (text) => text.replace(/\s+/g, ' ').trim();

/** Each rule as "@media … > selector { prop: value; … }", in source order, layers ignored. */
function rules(css) {
  const found = [];
  postcss.parse(css).walkRules((rule) => {
    const context = [];
    for (let parent = rule.parent; parent?.type === 'atrule'; parent = parent.parent) {
      if (parent.name.toLowerCase() === 'layer') continue;
      context.unshift(`@${parent.name} ${parent.params}`);
    }
    const declarations = rule.nodes
      .filter((node) => node.type === 'decl')
      .map((decl) => `${decl.prop}: ${decl.value}${decl.important ? ' !important' : ''};`);
    found.push(
      collapse(`${[...context, rule.selector].join(' > ')} { ${declarations.join(' ')} }`),
    );
  });
  return found;
}

function comments(css) {
  const found = [];
  postcss.parse(css).walkComments((comment) => {
    found.push(collapse(comment.text));
  });
  return found;
}

describe('unlayer', () => {
  it('drops the order statement and unwraps each layer block, keeping its rules in order', () => {
    const css = `/* fixture */

@layer base, components;

@layer base {
  :root {
    --x: 1;
  }

  @supports not (backdrop-filter: blur(1px)) {
    :root {
      --x: 2;
    }
  }
}

@layer components {
  /* first */
  .a {
    color: red;
  }

  @media (max-width: 600px) {
    .a {
      color: blue;
    }
  }
}
`;

    const output = unlayer(css);

    expect(output).toBe(`/* fixture */

:root {
  --x: 1;
}

@supports not (backdrop-filter: blur(1px)) {
  :root {
    --x: 2;
  }
}

/* first */
.a {
  color: red;
}

@media (max-width: 600px) {
  .a {
    color: blue;
  }
}
`);
  });

  it('unwraps a layer block nested in another one', () => {
    const css = '@layer a {\n  @layer b {\n    .x {\n      color: red;\n    }\n  }\n}\n';

    const output = unlayer(css);

    expect(output).toBe('.x {\n  color: red;\n}\n');
  });

  it.each([
    ['no layer at all', '.a { color: red; }'],
    ['only an order statement', '@layer a, b;\n.a { color: red; }'],
  ])('throws when the stylesheet has %s', (_, css) => {
    expect(() => unlayer(css, { from: 'src/x.css' })).toThrow(
      'src/x.css: no @layer block to unwrap',
    );
  });
});

describe.each(['glass.css', 'dark.css'])('unlayer on src/%s', (file) => {
  const source = readFileSync(new URL(`../../src/${file}`, import.meta.url), 'utf8');

  it('leaves no @layer', () => {
    const output = unlayer(source, { from: `src/${file}` });

    expect(output).not.toMatch(/@layer/i);
  });

  it('keeps every rule, with the same declarations, in the same order', () => {
    const expected = rules(source);

    const output = unlayer(source, { from: `src/${file}` });

    expect(expected.length).toBeGreaterThan(0);
    expect(rules(output)).toEqual(expected);
  });

  it('keeps every comment', () => {
    const expected = comments(source);

    const output = unlayer(source, { from: `src/${file}` });

    expect(comments(output)).toEqual(expected);
  });
});
