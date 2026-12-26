import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';
import {configureApiRoot, handleApiRequest} from './server/apiMiddleware';
import 'dotenv/config';

function apiPlugin(): Plugin {
  return {
    name: 'api-middleware-plugin',
    // Preview needs the same local API as development; secrets remain server-side.
    configurePreviewServer(server) {
      server.middlewares.use(handleApiRequest);
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.url?.startsWith('/api/')) {
          await handleApiRequest(req, res, next);
        } else {
          next();
        }
      });
    },
  };
}

export default defineConfig(() => {
  // La API resuelve datos privados desde la raíz de la aplicación, incluso si
  // Vite se inicia desde la carpeta superior con --dir.
  configureApiRoot(__dirname);
  return {
    plugins: [react(), tailwindcss(), apiPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      host: '127.0.0.1',
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
