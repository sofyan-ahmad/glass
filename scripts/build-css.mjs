// tsup builds the JS. The stylesheets ship as written, plus an unlayered build of glass.css
// dark.css and controls.css for apps that can't use cascade layers (see unlayer.mjs), and buttons.css, the
// button alone, for apps whose own classes clash with the other glass ones (see buttons-css.mjs).
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { buttonsCss } from './buttons-css.mjs';
import { dropReset, unlayer } from './unlayer.mjs';

/** Lines of a block comment, ` * `-prefixed; an empty string is a blank line. */
const comment = (...lines) => lines.map((line) => (line ? ` * ${line}\n` : ' *\n')).join('');

const generatedFrom = (source) =>
  comment(
    `Generated from src/${source} by the build: the same rules in the same order, with the`,
    'cascade layers taken out. Edit the source, not this file.',
  );

const cascade = comment(
  'Cascade: no cascade layers here, so normal specificity and source order decide.',
  'Tailwind utilities no longer win automatically: an unlayered utility overrides a glass',
  'rule only when it is more specific, or as specific and loaded later, and a layered one',
  'never does. So load the glass files before your own CSS.',
);

// Each source header describes the layered file, so the generated file gets these edits.
// Each `find` must occur exactly once in the source.
const UNLAYERED = [
  {
    source: 'glass.css',
    output: 'glass.unlayered.css',
    header: [
      [
        ' * @sofyan/glass: Liquid Glass material\n',
        ' * @sofyan/glass: Liquid Glass material, unlayered build\n',
      ],
      [
        ' * A translucent, light-bending material',
        generatedFrom('glass.css') +
          comment(
            '',
            "Use it instead of glass.css when your app's own CSS is unlayered, or when it must",
            'support browsers without cascade layers (before Safari 15.4, Chrome 99, Firefox 97),',
            'which drop layered CSS entirely.',
            '',
          ) +
          ' * A translucent, light-bending material',
      ],
      [
        comment(
          "Cascade: everything lives in cascade layers, in Tailwind v4's order. Tailwind",
          'utilities (layer `utilities`) therefore always beat these classes, and any unlayered',
          'CSS of yours beats both. The order is declared here as well, so it holds even when',
          'this file is imported before Tailwind, or in a project without Tailwind.',
        ),
        cascade,
      ],
    ],
  },
  {
    source: 'dark.css',
    output: 'dark.unlayered.css',
    header: [
      [
        ' * @sofyan/glass: opt-in dark theme\n',
        ' * @sofyan/glass: opt-in dark theme, unlayered build\n',
      ],
      [
        comment(
          'Import it after glass.css (or tailwind.css):',
          '',
          "  @import '@sofyan/glass/tailwind.css';",
          "  @import '@sofyan/glass/dark.css';",
        ),
        generatedFrom('dark.css') +
          comment(
            '',
            'The dark theme for glass.unlayered.css. Import it after that file:',
            '',
            "  @import '@sofyan/glass/glass.unlayered.css';",
            "  @import '@sofyan/glass/dark.unlayered.css';",
          ),
      ],
      [' * stay as they are.\n */', ` * stay as they are.\n *\n${cascade} */`],
    ],
  },
  {
    source: 'controls.css',
    output: 'controls.unlayered.css',
    header: [
      [
        ' * @sofyan/glass: controls, lens and light\n',
        ' * @sofyan/glass: controls, lens and light, unlayered build\n',
      ],
      [
        comment(
          'Import it after glass.css (or tailwind.css), and before or after dark.css:',
          '',
          "  @import '@sofyan/glass/tailwind.css';",
          "  @import '@sofyan/glass/controls.css';",
        ),
        generatedFrom('controls.css') +
          comment(
            '',
            'The controls for glass.unlayered.css. Import it after that file:',
            '',
            "  @import '@sofyan/glass/glass.unlayered.css';",
            "  @import '@sofyan/glass/controls.unlayered.css';",
          ),
      ],
      [
        comment(
          'Cascade: the same layers as glass.css, so Tailwind utilities always beat these classes.',
        ),
        cascade,
      ],
    ],
  },
];

function replaceOnce(text, find, replacement, file) {
  const at = text.indexOf(find);
  if (at === -1 || text.includes(find, at + 1)) {
    const first = find.trim().split('\n')[0];
    throw new Error(
      `${file}: expected exactly one "${first}" in the header. ` +
        'Update the header edits in scripts/build-css.mjs to match it.',
    );
  }
  return text.slice(0, at) + replacement + text.slice(at + find.length);
}

mkdirSync('dist', { recursive: true });
for (const file of ['glass.css', 'tailwind.css', 'dark.css', 'controls.css']) {
  copyFileSync(`src/${file}`, `dist/${file}`);
}

for (const { source, output, header } of UNLAYERED) {
  const from = `src/${source}`;
  let css = readFileSync(from, 'utf8');
  for (const [find, replacement] of header) css = replaceOnce(css, find, replacement, from);
  writeFileSync(`dist/${output}`, unlayer(dropReset(css), { from }));
}

writeFileSync('dist/buttons.css', buttonsCss(readFileSync('src/glass.css', 'utf8')));
