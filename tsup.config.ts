import { defineConfig } from 'tsup';

export default defineConfig({
  entry: { 'core/index': 'src/core/index.ts', 'react/index': 'src/react/index.ts' },
  format: ['esm'],
  dts: true,
  clean: true,
  sourcemap: true,
  external: ['react', 'react-dom', 'react/jsx-runtime'],
});
