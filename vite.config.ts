/// <reference types="vitest/config" />
import { alphaTab } from '@coderline/alphatab-vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // Where the site is served from. "/" locally; the GitHub Pages workflow sets
  // BASE_PATH=/Woodshed/ (the repo name). Asset URLs use import.meta.env.BASE_URL.
  base: process.env.BASE_PATH ?? '/',
  // alphaTab's plugin bundles its web worker + audio worklet and copies the
  // Bravura font and the SONiVOX SoundFont into public/font and public/soundfont
  // (git-ignored) when the dev server or build starts.
  plugins: [react(), alphaTab()],
  build: {
    // alphaTab's core chunk is ~1.5 MB; that's expected, not a mistake.
    chunkSizeWarningLimit: 2500,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
