// Builds buttons.css from glass.css: the tokens and every rule that styles a button, nothing
// else, for apps whose own CSS already uses other glass class names (.glass, .glass-thick, ...).
// The source stays the one place the button is written. Pure: CSS in, CSS out.
import postcss from 'postcss';
import selectorParser from 'postcss-selector-parser';

/**
 * Every class <GlassButton> can put on a button. A rule that names any other glass class
 * (glass, glass-menu, glass-lift, glass-thick, ...) styles some other surface and is dropped.
 */
export const BUTTON_CLASSES = new Set([
  'glass-btn',
  'glass-btn-sm',
  'glass-btn-lg',
  'glass-btn-compact',
  'glass-btn-reach',
  'glass-block',
  'glass-pill',
  'glass-dark',
  'glass-clear',
  'glass-tinted',
  'glass-tinted-secondary',
  'glass-danger',
  'glass-success',
  'glass-outline',
  'glass-outline-danger',
  'glass-outline-danger-hover',
  'glass-soft',
  'glass-ghost',
  'glass-ghost-accent',
  'glass-ghost-danger',
  'glass-ghost-success',
  'glass-ghost-inverse',
  'glass-dashed',
  'glass-inverse',
  'glass-link',
]);

const BUTTON = 'glass-btn';
const GLASS_CLASS = /^glass(-|$)/;
/** Pseudo-classes that take a selector list and match when one item matches. */
const ANY_OF = new Set([':is', ':where']);
const KEYFRAMES = /^(-webkit-)?keyframes$/i;
const ANIMATION = /^(-webkit-)?animation(-name)?$/i;

const HEADER = `/*
 * @sofyan/glass: buttons only
 * ---------------------------------------------------------------------------
 * Generated from src/glass.css by the build: its tokens and every rule that styles a
 * button, in the same order and in the same cascade layers, with the selectors of the other
 * surfaces taken out. Edit the source, not this file.
 *
 * For an app that wants the glass button but cannot import glass.css, for example because
 * its own CSS already has classes named .glass, .glass-thick or .glass-bar. Each rule here
 * needs the class glass-btn, or only sets tokens on :root, so it styles nothing else. The
 * tones and shapes (glass-tinted, glass-outline, glass-pill, ...) are scoped with
 * :where(.glass-btn), so they are exactly as specific as in glass.css.
 *
 * glass.css already holds all of this. Import one or the other, never both: the second copy
 * would change which rules win. dark.css works with either.
 *
 * Cascade: the same layers as glass.css, in Tailwind v4's order, so Tailwind utilities always
 * beat these classes and any unlayered CSS of yours beats both.
 */`;

/**
 * @param {string} source glass.css.
 * @returns {string} buttons.css: the tokens, plus the button rules with only their button
 *   selectors, under a generated-file header.
 */
export function buttonsCss(source) {
  const root = postcss.parse(source);

  if (root.first?.type !== 'comment') {
    throw new Error('glass.css: expected a header comment first. Has the source changed shape?');
  }
  root.first.replaceWith(postcss.parse(HEADER).first);

  // A comment belongs to the node after it: it goes when that node goes.
  const owners = new Map();
  root.walkComments((comment) => {
    let next = comment.next();
    while (next?.type === 'comment') next = next.next();
    owners.set(comment, next);
  });

  root.walkRules((rule) => {
    if (rule.parent.type === 'atrule' && KEYFRAMES.test(rule.parent.name)) return;
    if (rule.selectors.every((selector) => selector === ':root')) return;
    keepButtonSelectors(rule);
  });

  dropUnusedKeyframes(root);
  dropEmptyBlocks(root);

  for (const [comment, owner] of owners) {
    if (!owner?.parent) comment.remove();
  }
  // A block whose first child went would open with a blank line.
  root.walk((node) => {
    const first = node.nodes?.[0];
    if (first?.raws.before) first.raws.before = first.raws.before.replace(/^\n+/, '\n');
  });

  return root.toString();
}

/** Rewrites a rule to its button selectors only, or removes it when it has none. */
function keepButtonSelectors(rule) {
  const kept = [];
  for (const selector of selectorParser().astSync(rule.selector).nodes) {
    if (!prune(selector, rule.selector)) continue;
    if (!names(selector).some((name) => BUTTON_CLASSES.has(name))) continue;
    if (!needsButton(selector)) scopeToButton(selector);
    kept.push(selector.toString().trim());
  }

  if (kept.length === 0) {
    rule.remove();
    return;
  }
  if (kept.join(',') === rule.selectors.join(',')) return;
  const indent = rule.raws.before?.slice(rule.raws.before.lastIndexOf('\n') + 1) ?? '';
  rule.selector = kept.join(rule.selector.includes('\n') ? `,\n${indent}` : ', ');
}

/**
 * Takes the items naming another surface out of each :is() and :where() list. False when the
 * selector itself names one, or a list loses every item: it can never match a button.
 */
function prune(selector, ruleSelector) {
  for (const node of [...selector.nodes]) {
    if (node.type === 'class' && isOtherSurface(node.value)) return false;
    if (node.type !== 'pseudo' || !ANY_OF.has(node.value.toLowerCase())) continue;

    const before = specificity(node);
    const items = [...node.nodes];
    for (const item of items) {
      if (!prune(item, ruleSelector)) item.remove();
    }
    if (node.nodes.length === 0) return false;
    if (node.nodes.length === items.length) continue;

    // Fewer items can lower the specificity of :is(), which takes its most specific item.
    if (specificity(node).join() !== before.join()) {
      throw new Error(
        `glass.css: keeping only the button items of ${node} in "${ruleSelector}" would ` +
          'change its specificity. Split the rule in the source.',
      );
    }
    node.nodes.forEach((item, index) => setSpaceBefore(item.first, index === 0 ? '' : ' '));
    unwrap(node);
  }
  return true;
}

/** `:is(.a)` becomes `.a`: the same match and specificity, easier to read. */
function unwrap(pseudo) {
  if (pseudo.value.toLowerCase() !== ':is' || pseudo.nodes.length !== 1) return;
  const inner = pseudo.first.nodes;
  const simple = inner.every(
    (node) =>
      ['class', 'attribute', 'id'].includes(node.type) ||
      (node.type === 'pseudo' && !selectorParser.isPseudoElement(node)),
  );
  if (!simple) return;
  inner.forEach((node) => setSpaceBefore(node, ''));
  pseudo.replaceWith(...inner);
}

function setSpaceBefore(node, space) {
  node.spaces.before = space;
  if (node.raws?.spaces) delete node.raws.spaces.before;
}

function isOtherSurface(name) {
  return GLASS_CLASS.test(name) && !BUTTON_CLASSES.has(name);
}

/** Every class a selector names, also inside pseudo-class arguments. */
function names(selector) {
  const found = [];
  selector.walkClasses((node) => {
    found.push(node.value);
  });
  return found;
}

/** True when every element the selector matches has the class glass-btn, or sits in one. */
function needsButton(selector) {
  return selector.nodes.some(
    (node) =>
      (node.type === 'class' && node.value === BUTTON) ||
      (node.type === 'pseudo' &&
        ANY_OF.has(node.value.toLowerCase()) &&
        node.nodes.every((item) => needsButton(item))),
  );
}

/** Adds :where(.glass-btn) to the element the selector styles: no change in specificity. */
function scopeToButton(selector) {
  const nodes = selector.nodes;
  let at = nodes.findLastIndex((node) => node.type === 'combinator') + 1;
  if (['tag', 'universal'].includes(nodes[at]?.type)) at += 1;

  const where = selectorParser.pseudo({ value: ':where' });
  where.append(selectorParser.selector({}).append(selectorParser.className({ value: BUTTON })));
  if (at < nodes.length) {
    setSpaceBefore(where, nodes[at].spaces.before);
    setSpaceBefore(nodes[at], '');
    selector.insertBefore(nodes[at], where);
  } else {
    selector.append(where);
  }
}

/** [ids, classes, types] of a selector node, as Selectors Level 4 counts them. */
function specificity(node) {
  if (node.type === 'selector') {
    return node.nodes.reduce((sum, each) => add(sum, specificity(each)), [0, 0, 0]);
  }
  if (node.type === 'id') return [1, 0, 0];
  if (node.type === 'class' || node.type === 'attribute') return [0, 1, 0];
  if (node.type === 'tag') return [0, 0, 1];
  if (node.type !== 'pseudo') return [0, 0, 0];
  if (selectorParser.isPseudoElement(node)) return [0, 0, 1];

  const name = node.value.toLowerCase();
  if (name === ':where') return [0, 0, 0];
  if ([':is', ':not', ':has'].includes(name)) {
    return node.nodes
      .map(specificity)
      .reduce((max, each) => (compare(each, max) > 0 ? each : max), [0, 0, 0]);
  }
  return [0, 1, 0];
}

const add = (a, b) => a.map((value, index) => value + b[index]);
const compare = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/** Removes each @keyframes that no animation left in the stylesheet uses. */
function dropUnusedKeyframes(root) {
  const used = [];
  root.walkDecls(ANIMATION, (decl) => {
    used.push(...decl.value.split(/[\s,]+/));
  });
  root.walkAtRules(KEYFRAMES, (atRule) => {
    if (!used.includes(atRule.params.trim())) atRule.remove();
  });
}

/** Removes each block (@media, @supports, ...) left with nothing but comments, inner first. */
function dropEmptyBlocks(root) {
  const blocks = [];
  root.walkAtRules((atRule) => {
    if (atRule.nodes) blocks.push(atRule);
  });
  for (const block of blocks.reverse()) {
    if (block.nodes.every((node) => node.type === 'comment')) block.remove();
  }
}
