// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';

// SITE_URL deve essere impostato dal proprietario del sito al momento della pubblicazione
// (es. su Netlify come variabile d'ambiente). Senza, la sitemap non viene generata.
const site = process.env.SITE_URL || undefined;

export default defineConfig({
  ...(site ? { site } : {}),
  output: 'static',
  trailingSlash: 'always',
  integrations: [react(), ...(site ? [sitemap()] : [])],
  build: { inlineStylesheets: 'auto' },
  // CSP con hash degli script inline generata da Astro (meta tag per pagina).
  // frame-ancestors non è ammesso nei meta: è impostato come header in netlify.toml.
  security: {
    csp: {
      algorithm: 'SHA-256',
      directives: [
        "default-src 'self'",
        "img-src 'self' data: blob:",
        "font-src 'self'",
        "connect-src 'self'",
        "worker-src 'self' blob:",
        'child-src blob:',
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'none'",
      ],
      scriptDirective: { resources: ["'self'"] },
      styleDirective: { resources: ["'self'", { resource: "'unsafe-inline'", kind: 'attribute' }] },
    },
  },
  vite: {
    build: { chunkSizeWarningLimit: 1200 },
  },
});
