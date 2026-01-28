import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

const apiBackends = {
  local: {
    target: 'http://localhost:8880',
    rewrite: (path: string) => path.replace(/^\/api/, ''),
  },
  server: {
    target: 'http://ksjz.store',
  },
};

/** 本地开发切换后端环境 */
// const backendType = 'local';
const backendType = 'server';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // 参考: https://www.dreamlove.top/eb7b141c.html
  const viteEnv = loadEnv(mode, process.cwd());

  return {
    base: process.env.NODE_ENV === 'production' ? viteEnv.VITE_CDN_PATH : '/',
    plugins: [react()],
    resolve: {
      alias: {
        '@': resolve(__dirname, './src'),
        '@build-page': resolve(__dirname, './src/views/build-page'),
      },
    },
    build: {
      rollupOptions: {
        input: {
          main: resolve(__dirname, 'index.html'),
          // editPage: resolve(__dirname, 'build-page/edit-page.html'),
        },
      },
    },
    server: {
      port: 5255,
      proxy: {
        // 图片上传接口固定用 服务端的接口以获得有效图片链接 (测试本地upload接口时可以注释掉)
        '/api/page-server/file': {
          target: 'http://ksjz.store',
          changeOrigin: true,
          secure: false,
          ws: true,
        },
        '/api/': {
          ...apiBackends[backendType],
          changeOrigin: true,
          secure: false,
          ws: true,
          // configure: (proxy, options) => {
          //   proxy.on('error', (err, req, res) => {
          //     console.log('proxy error', err);
          //   });
          //   proxy.on('proxyReq', (proxyReq, req, res) => {
          //     console.log('Sending Request to the Target:', req.method, req.url);
          //   });
          //   proxy.on('proxyRes', (proxyRes, req, res) => {
          //     console.log('Received Response from the Target:', proxyRes.statusCode, req.url);
          //   });
          // },
        },
        // page url: 'http://localhost:5173/test-edit-page/'
        '/test-edit-page/': {
          target: viteEnv.VITE_LOCAL_TEST_PAGE,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/test-edit-page/, ''),
          secure: false,
          ws: true,
          // configure: (proxy, options) => {
          //   proxy.on('error', (err, req, res) => {
          //     console.log('proxy error', err);
          //   });
          //   proxy.on('proxyReq', (proxyReq, req, res) => {
          //     console.log('Sending Request to the Target:', req.method, req.url);
          //   });
          //   proxy.on('proxyRes', (proxyRes, req, res) => {
          //     console.log('Received Response from the Target:', proxyRes.statusCode, req.url);
          //   });
          // },
        },
      },
    },
  };
});
