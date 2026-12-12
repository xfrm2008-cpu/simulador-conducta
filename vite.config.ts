/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';

/**
 * Content Security Policy for the published site (not the dev server, whose
 * hot reload needs a websocket). The app loads nothing from other sites, so
 * scripts, workers, fonts and data stay on the same origin; inline styles are
 * allowed because the charts colour their legends with style attributes.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

const csp = (): Plugin => ({
  name: 'csp',
  apply: 'build',
  transformIndexHtml: (html) => html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`),
});

export default defineConfig({
  // Relative base so the static build works from any sub-path (e.g. GitHub Pages).
  base: './',
  worker: { format: 'es' },
  plugins: [csp()],
  test: {
    include: ['test/**/*.test.ts'],
    environment: 'node',
    setupFiles: ['test/setup/seedOffset.ts'],
  },
});
