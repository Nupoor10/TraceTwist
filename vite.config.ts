import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { devvit } from '@devvit/start/vite';

export default defineConfig({
  plugins: [react(), tailwind(), devvit()],
  build: {
    commonjsOptions: {
      include: [/@erase2d\/fabric/, /node_modules/],
    },
  },
  optimizeDeps: {
    include: ['@erase2d/fabric'],
  },
});
