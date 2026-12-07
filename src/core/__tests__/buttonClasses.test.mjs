// @vitest-environment node
// @sofyan/glass/core is for apps without React (Vue, plain DOM) and for React apps that want
// only the classes, so nothing it reaches may import React. An .mjs file, like the stylesheet
// tests: it reads the sources with node:fs.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import * as core from '../index.ts';
import * as react from '../../react/index.ts';

const CORE_DIR = fileURLToPath(new URL('../', import.meta.url));
const ENTRY = fileURLToPath(new URL('../index.ts', import.meta.url));
/** How a relative specifier without an extension resolves, as moduleResolution "Bundler". */
const CANDIDATES = ['', '.ts', '.tsx', '/index.ts'];

/** The specifiers a source file imports or re-exports from, type-only ones included. */
const specifiers = (file) =>
  ts
    .preProcessFile(readFileSync(file, 'utf8'), true, true)
    .importedFiles.map((ref) => ref.fileName);

/** Every source file `entry` reaches through relative imports, and every package they name. */
function moduleGraph(entry) {
  const files = new Set();
  const packages = new Set();
  const visit = (file) => {
    if (files.has(file)) return;
    files.add(file);
    for (const specifier of specifiers(file)) {
      if (!specifier.startsWith('.')) {
        packages.add(specifier);
        continue;
      }
      const base = fileURLToPath(new URL(specifier, pathToFileURL(file)));
      const resolved = CANDIDATES.map((ending) => base + ending).find(
        (path) => existsSync(path) && statSync(path).isFile(),
      );
      if (!resolved) throw new Error(`${file}: cannot resolve "${specifier}"`);
      visit(resolved);
    }
  };
  visit(entry);
  return { files: [...files], packages: [...packages] };
}

describe('glassButtonClasses from @sofyan/glass/core', () => {
  it.each([
    {},
    { variant: 'link' },
    { variant: 'ghost-accent', size: 'sm', density: 'compact', touchTarget: 'reach' },
    { variant: 'primary', size: 'lg', density: 'comfortable', block: true, pill: true },
  ])('gives the same classes as the react entry for %o', (options) => {
    const fromCore = core.glassButtonClasses(options);

    expect(fromCore).toBe(react.glassButtonClasses(options));
  });
});

describe('the core entry', () => {
  it('imports no package, so no React, and stays in src/core, through every file it reaches', () => {
    const { files, packages } = moduleGraph(ENTRY);

    expect(files).toEqual(expect.arrayContaining([ENTRY, `${CORE_DIR}buttonClasses.ts`]));
    expect(files.filter((file) => !file.startsWith(CORE_DIR))).toEqual([]);
    expect(packages).toEqual([]);
  });
});
