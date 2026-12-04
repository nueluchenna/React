import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Automatically copies ONNX WebAssembly files from node_modules into public/
 * so they don't need to be committed to Git and work seamlessly on Vercel builds.
 */
function copyOnnxWasmPlugin() {
  return {
    name: 'copy-onnx-wasm',
    buildStart() {
      const srcDir = path.resolve(__dirname, 'node_modules/@xenova/transformers/dist');
      const destDir = path.resolve(__dirname, 'public');
      if (!fs.existsSync(srcDir)) return;
      if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });

      for (const file of fs.readdirSync(srcDir)) {
        if (file.endsWith('.wasm')) {
          const destFile = path.join(destDir, file);
          if (!fs.existsSync(destFile)) {
            fs.copyFileSync(path.join(srcDir, file), destFile);
          }
        }
      }
    }
  };
}

export default defineConfig({
  plugins: [
    copyOnnxWasmPlugin(),
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'klar — German & Bavarian Lecture Captions',
        short_name: 'klar',
        description: 'Live German/Bavarian technical transcription and FSRS flashcard generator',
        theme_color: '#ffffff',
        background_color: '#ffffff',
        display: 'standalone',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
        ]
      },
      workbox: {
        // Precache only lightweight UI assets (~320 KB) for instant <0.5s startup; cache WASM on demand
        globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /\.wasm$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'onnx-wasm-cache',
              expiration: {
                maxEntries: 6,
                maxAgeSeconds: 60 * 60 * 24 * 30
              }
            }
          }
        ]
      }
    })
  ],

  resolve: {
    alias: {
      '@xenova/transformers': path.resolve(
        __dirname,
        'node_modules/@xenova/transformers/dist/transformers.min.js'
      )
    }
  },

  worker: {
    format: 'es'
  },

  optimizeDeps: {
    exclude: ['@xenova/transformers', 'onnxruntime-web', 'onnxruntime-node']
  }
});
