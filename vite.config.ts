import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  worker: { format: 'es' },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'optional-llm', test: /node_modules\/@mlc-ai\// },
            { name: 'validation', test: /node_modules\/zod/ },
            { name: 'react-runtime', test: /node_modules\/(react|react-dom|scheduler)\// },
          ],
        },
      },
    },
  },
  server: { host: true, allowedHosts: true },
  preview: { host: true, allowedHosts: true },
});
