// tsup builds the JS; the stylesheets ship as written.
import { copyFileSync, mkdirSync } from 'node:fs';

mkdirSync('dist', { recursive: true });
for (const file of ['glass.css', 'tailwind.css', 'dark.css']) {
  copyFileSync(`src/${file}`, `dist/${file}`);
}
