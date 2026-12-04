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
  vite: {
    build: { chunkSizeWarningLimit: 1200 },
  },
});
