import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The playground. It runs on the sources in ../src, so a change there shows at once.
export default defineConfig({
  plugins: [react()],
  // Relative, so the build works under any path.
  base: './',
  build: { outDir: '../site-dist', emptyOutDir: true },
});
