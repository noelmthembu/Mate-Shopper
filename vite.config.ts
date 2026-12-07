import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const webExtensions = [
  '.web.tsx',
  '.web.ts',
  '.web.jsx',
  '.web.js',
  '.mjs',
  '.tsx',
  '.ts',
  '.jsx',
  '.js',
  '.json',
];

export default defineConfig(() => {
  return {
    server: {
      port: 3000,
      host: '0.0.0.0',
    },
    define: {
      global: 'globalThis',
      __DEV__: JSON.stringify(process.env.NODE_ENV !== 'production'),
      'process.env.EXPO_PUBLIC_API_URL': JSON.stringify(process.env.EXPO_PUBLIC_API_URL || ''),
    },
    plugins: [react()],
    optimizeDeps: {
      esbuildOptions: {
        resolveExtensions: webExtensions,
        define: {
          global: 'globalThis',
        },
      },
    },
    resolve: {
      extensions: webExtensions,
      alias: [
        {
          find: /^react-native$/,
          replacement: path.resolve(__dirname, 'node_modules/react-native-web'),
        },
        {
          find: /^expo-status-bar$/,
          replacement: path.resolve(
            __dirname,
            'node_modules/expo-status-bar/build/StatusBar.web.js'
          ),
        },
        {
          find: '@react-native/assets-registry/registry',
          replacement: path.resolve(
            __dirname,
            'node_modules/react-native-web/dist/exports/AssetRegistry/index.js'
          ),
        },
        {
          find: '@',
          replacement: path.resolve(__dirname, '.'),
        },
      ],
    },
  };
});
