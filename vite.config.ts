import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  build: {
    target: 'esnext',
    chunkSizeWarningLimit: 3000,
    modulePreload: {
      resolveDependencies: (_filename, deps) =>
        deps.filter(
          (dep) =>
            !dep.includes('vendor-xlsx') &&
            !dep.includes('vendor-jspdf') &&
            !dep.includes('vendor-html2canvas') &&
            !dep.includes('vendor-charts') &&
            !dep.includes('vendor-firebase') &&
            !dep.includes('vendor-three')
        ),
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (
            id.includes('commonjsHelpers') ||
            id.includes('\0commonjsHelpers') ||
            id.includes('vite/preload-helper') ||
            id.includes('\0vite/preload-helper')
          ) {
            return 'vendor-react';
          }
          if (id.includes('node_modules')) {
            if (
              id.includes('/react/') ||
              id.includes('/react-dom/') ||
              id.includes('/scheduler/')
            ) {
              return 'vendor-react';
            }
            if (id.includes('firebase') || id.includes('@firebase')) {
              return 'vendor-firebase';
            }
            if (id.includes('lucide-react')) {
              return 'vendor-icons';
            }
            if (id.includes('xlsx')) {
              return 'vendor-xlsx';
            }
            if (id.includes('jspdf')) {
              return 'vendor-jspdf';
            }
            if (id.includes('html2canvas')) {
              return 'vendor-html2canvas';
            }
            if (id.includes('recharts') || id.includes('d3-')) {
              return 'vendor-charts';
            }
            if (id.includes('three')) {
              return 'vendor-three';
            }
          }
        },
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    hmr: false,
  },
});
