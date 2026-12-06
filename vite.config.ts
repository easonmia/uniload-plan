import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
export default defineConfig({plugins:[react()], test: { environment: 'node' }, build: {rollupOptions: {output: {manualChunks: (id) => id.includes('node_modules/three/') ? 'three-engine' : undefined}}}});
