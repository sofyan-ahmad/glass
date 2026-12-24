// Turns a stylesheet written in cascade layers into an unlayered one: each `@layer a, b;`
// order statement goes, and each `@layer name { ... }` block is replaced by its contents,
// so every rule stays where it was. Pure: CSS in, CSS out.
import postcss from 'postcss';

const LAYER = /^layer$/i;

/**
 * @param {string} css A stylesheet with at least one `@layer name { ... }` block.
 * @param {{ from?: string }} [options] `from` names the stylesheet in error messages.
 * @returns {string} The same rules in the same order, outside any cascade layer.
 */
export function unlayer(css, { from } = {}) {
  const name = from ?? 'stylesheet';
  const root = postcss.parse(css, from ? { from } : undefined);

  const layers = [];
  root.walkAtRules(LAYER, (atRule) => {
    layers.push(atRule);
  });
  if (!layers.some((atRule) => atRule.nodes)) {
    throw new Error(`${name}: no @layer block to unwrap. Has the source changed shape?`);
  }

  // Changed after the walk, not during it: the walk would not revisit contents moved up
  // into the parent. Outer blocks come first, so a nested block is moved out, then unwrapped.
  for (const atRule of layers) {
    if (atRule.nodes) {
      unwrap(atRule);
    } else {
      atRule.remove();
    }
  }

  const output = root.toString();
  const left = /@layer\b/i.exec(output);
  if (left) {
    const line = output.slice(0, left.index).split('\n').length;
    throw new Error(`${name}: the unlayered output still contains @layer (line ${line}).`);
  }
  return output;
}

/**
 * Takes out each `@layer base.reset` block and the comments over it. A reset only works below
 * everything else, and without layers nothing is below: it would beat every layered utility.
 */
export function dropReset(css) {
  const root = postcss.parse(css);
  root.walkAtRules(LAYER, (atRule) => {
    if (atRule.params.trim() !== 'base.reset') return;
    while (atRule.prev()?.type === 'comment') atRule.prev().remove();
    atRule.remove();
  });
  return root.toString();
}

/** Replaces a block at-rule with its children, moved one indent level out. */
function unwrap(block) {
  const children = [...(block.nodes ?? [])];
  // Detached first: a Root gives inserted nodes that still have a parent the spacing of
  // the node they replace, and the children should keep their own.
  block.removeAll();

  const outer = indentOf(block.raws.before) ?? '';
  const inner = children[0] && indentOf(children[0].raws.before);
  if (inner !== undefined && inner.startsWith(outer)) {
    for (const child of children) dedent(child, inner, outer);
  }
  // The first child takes the block's place, so it takes the block's spacing too.
  if (children[0]) children[0].raws.before = block.raws.before;

  block.replaceWith(...children);
}

/** The indentation at the end of a run of whitespace, or undefined if it has no newline. */
function indentOf(whitespace = '') {
  const newline = whitespace.lastIndexOf('\n');
  return newline === -1 ? undefined : whitespace.slice(newline + 1);
}

/** Where each node type keeps text that can span lines (as written, in raws[prop].raw). */
const TEXT = { atrule: 'params', comment: 'text', decl: 'value', rule: 'selector' };

/**
 * Re-indents a node and everything inside it: every line indented by `from` starts with
 * `to` instead. Whitespace only, so the CSS means the same.
 */
function dedent(node, from, to) {
  const fix = (text) => text.replaceAll(`\n${from}`, `\n${to}`);
  const visit = (each) => {
    for (const [key, value] of Object.entries(each.raws)) {
      if (typeof value === 'string') each.raws[key] = fix(value);
    }
    const prop = TEXT[each.type];
    each[prop] = fix(each[prop]);
    const raw = each.raws[prop];
    if (raw) each.raws[prop] = { value: fix(raw.value), raw: fix(raw.raw) };
  };

  visit(node);
  node.walk?.(visit);
}
