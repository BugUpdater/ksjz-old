import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // 参考: https://www.dreamlove.top/eb7b141c.html
  const viteEnv = loadEnv(mode, process.cwd());

  return {
    base: process.env.NODE_ENV === 'production' ? viteEnv.VITE_CDN_PATH : '/',
    plugins: [react()],
    resolve: {
      alias: {
        "@": resolve(__dirname, "./src"),
        "@build-page": resolve(__dirname, "./src/views/build-page"),
      },
    },
    build: {
      rollupOptions: {
        input: {
          main: resolve(__dirname, "index.html"),
          // editPage: resolve(__dirname, 'build-page/edit-page.html'),
        },
      },
    },
    server: {
      proxy: {
        '/api/': {
          // target: 'http://localhost:8888',
          // rewrite: path => path.replace(/^\/api/, ''),
          target: 'http://ksjz.store',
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
          rewrite: path => path.replace(/^\/test-edit-page/, ''),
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
        }
      }
    }
  };
});
