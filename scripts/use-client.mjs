// Marks the React entry as client code, so a React Server Component (Next.js App Router) can
// render these components without a wrapper file of its own. Done after the bundle is written:
// esbuild drops the directive from the sources when it bundles them. The core entry stays
// unmarked, so `glassButtonClasses` from there works on the server too.
import { readFileSync, writeFileSync } from 'node:fs';

const ENTRY = 'dist/react/index.js';
const DIRECTIVE = "'use client';";

const code = readFileSync(ENTRY, 'utf8');
if (!code.startsWith(DIRECTIVE)) {
  // On the first line, with no line break: the source map keeps pointing at the right lines.
  writeFileSync(ENTRY, DIRECTIVE + code);
}
