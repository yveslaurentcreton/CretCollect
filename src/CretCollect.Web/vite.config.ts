import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { build, defineConfig, type Plugin } from 'vite';

const outDir = '../CretCollect.Api/wwwroot';
const fixedFiles = ['/index.html', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon.svg'];

// Builds the service worker after the app, with the list of the files that it keeps on the device.
function serviceWorker(): Plugin {
  let files: string[] = [];
  return {
    name: 'service-worker',
    apply: 'build',
    generateBundle(_, bundle) {
      files = [...fixedFiles, ...Object.keys(bundle).filter((file) => file.startsWith('assets/')).map((file) => `/${file}`)].sort();
    },
    async closeBundle() {
      // The page and the files of public/ keep their names, so their content counts as well.
      const content = files.map((file) => `${file} ${createHash('sha256').update(readFileSync(new URL(`${outDir}${file}`, import.meta.url))).digest('hex')}`).join('\n');
      const version = createHash('sha256').update(content).digest('hex').slice(0, 12);
      await build({
        configFile: false,
        logLevel: 'warn',
        publicDir: false,
        define: { appFiles: JSON.stringify(files), appVersion: JSON.stringify(version) },
        build: {
          outDir,
          emptyOutDir: false,
          copyPublicDir: false,
          rollupOptions: { input: new URL('src/sw.ts', import.meta.url).pathname, output: { entryFileNames: 'sw.js', format: 'iife' } },
        },
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), serviceWorker()],
  build: {
    outDir,
    emptyOutDir: true,
    // The first versions with light-dark(), which a part of a screen needs to be dark on its own.
    target: ['chrome123', 'edge123', 'firefox121', 'safari17.5'],
    // Above this a file would stand in the code as text; the barcode reader has to be a file of its own.
    assetsInlineLimit: 0,
  },
  worker: { format: 'es' },
  server: {
    proxy: {
      '/api': 'http://localhost:5290',
    },
  },
});
