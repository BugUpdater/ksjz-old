import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync, readFileSync } from 'node:fs';

const __dirname = dirname(fileURLToPath(import.meta.url));

const isLocalDev = process.env.NODE_ENV === 'development';
const isBuild = process.env.NODE_ENV === 'production';

const apiBackends = {
  local: {
    target: 'http://localhost:8880',
    rewrite: (path: string) => path.replace(/^\/api/, ''),
  },
  server: {
    target: 'https://ksjz.store',
  },
};

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // 参考: https://www.dreamlove.top/eb7b141c.html
  const viteEnv = loadEnv(mode, process.cwd());

  const portMapPath = resolve(__dirname, './src/page-port-map.json');
  const tmplPortMapPath = resolve(__dirname, './src/tmpl-port-map.json');

  const readPortMap = (filePath: string) =>
    isLocalDev && existsSync(filePath)
      ? JSON.parse(readFileSync(filePath, 'utf-8'))
      : {};

  const getPagePortMap = () => readPortMap(portMapPath);
  const getTmplPortMap = () => readPortMap(tmplPortMapPath);

  // 虚拟模块插件 (\0 是 Vite/Rollup 的约定前缀，用来标记"这是一个虚拟模块 ID，不要去文件系统里找它，直接交给 load 钩子处理")
  const virtualPageId = 'virtual:page-port-map';
  const resolvedVirtualPageId = '\0' + virtualPageId;
  const virtualTmplId = 'virtual:tmpl-port-map';
  const resolvedVirtualTmplId = '\0' + virtualTmplId;

  return {
    base: isBuild ? viteEnv.VITE_CDN_PATH : '/',
    define: {
      // [define 方案] 在 Vite 启动时读取映射文件注入为全局常量，有启动顺序问题（page-server.js 和 vite 并行启动时文件可能还未生成）
      // __PAGE_PORT_MAP__: JSON.stringify(getPagePortMap()),
    },
    plugins: [
      react(),
      {
        name: 'virtual-page-port-map',
        resolveId(id) {
          if (id === virtualPageId) return resolvedVirtualPageId;
          if (id === virtualTmplId) return resolvedVirtualTmplId;
        },
        load(id) {
          if (id === resolvedVirtualPageId) {
            return `export default ${JSON.stringify(getPagePortMap())}`;
          }
          if (id === resolvedVirtualTmplId) {
            return `export default ${JSON.stringify(getTmplPortMap())}`;
          }
        },
      },
    ],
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
        },
      },
    },
    server: {
      port: 5255,
      proxy: {
        // 图片上传接口固定用 服务端的接口以获得有效图片链接 (测试本地upload接口时可以注释掉)
        '/api/page-server/file': {
          target: 'https://ksjz.store',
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
      },
    },
  };
});
