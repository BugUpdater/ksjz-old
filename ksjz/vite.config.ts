import { defineConfig, loadEnv, type CommonServerOptions } from 'vite';
import react from '@vitejs/plugin-react';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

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

const getServerProxy = (viteEnv: Record<string, string>) => {
  const proxy: CommonServerOptions['proxy'] = {
    // 图片上传接口固定用 服务端的接口以获得有效图片链接 (测试本地upload接口时可以注释掉)
    '/api/page-server/file': {
      target: 'http://ksjz.store',
      changeOrigin: true,
      secure: false,
      ws: true,
    },
    '/api/': {
      ...apiBackends[viteEnv.VITE_BACKEND_TYPE as 'local' | 'server'],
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
    // page url: 'http://localhost:5255/test-edit-page/'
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
  };

  const TEST_PAGE_ASSETS = resolve(
    __dirname,
    '../page.ksjz.store/f7jbd/assets',
  );
  fs.readdirSync(TEST_PAGE_ASSETS, { withFileTypes: true })
    .filter((dirent) => dirent.isFile() && /(js|css)$/i.test(dirent.name))
    .forEach((dirent) => {
      proxy[`/assets/${dirent.name}`] = {
        target: viteEnv.VITE_LOCAL_TEST_PAGE,
        changeOrigin: true,
        secure: false,
        ws: true,
      };
    });

  return proxy;
};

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
      proxy: getServerProxy(viteEnv),
    },
  };
});
