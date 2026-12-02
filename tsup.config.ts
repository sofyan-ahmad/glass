import { defineConfig } from 'tsup';

export default defineConfig({
  entry: { 'react/index': 'src/react/index.ts' },
  format: ['esm'],
  dts: true,
  clean: true,
  sourcemap: true,
  external: ['react', 'react-dom', 'react/jsx-runtime'],
});
