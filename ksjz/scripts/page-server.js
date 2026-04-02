import { readdirSync, writeFileSync } from 'fs';
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PAGE_ROOT = path.resolve(__dirname, '../../page.ksjz.store');
const START_PORT = 5380;

const pages = readdirSync(PAGE_ROOT, { withFileTypes: true })
  .filter((d) => d.isDirectory() && /^[0-9a-z]+$/.test(d.name))
  .map((d) => d.name)
  .sort();

if (pages.length === 0) {
  console.error(`No pages found in ${PAGE_ROOT}`);
  process.exit(1);
}

// 生成 id → port 映射文件，供前端根据 id 获取对应的本地调试地址
const portMap = Object.fromEntries(
  pages.map((page, i) => [page, START_PORT + i]),
);
writeFileSync(
  path.resolve(__dirname, '../src/page-port-map.json'),
  JSON.stringify(portMap, null, 2),
);

console.log('\nStarting page servers...\n');

const children = [];

pages.forEach((page) => {
  const port = portMap[page];
  const child = spawn(
    'npx',
    [
      'live-server',
      `--port=${port}`,
      '--no-browser',
      path.join(PAGE_ROOT, page),
    ],
    { stdio: 'inherit', shell: true },
  );
  children.push(child);
  console.log(`  http://localhost:${port}  →  ${page}`);
});

console.log();

// 统一终止所有子进程
const shutdown = () => {
  children.forEach((c) => c.kill());
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
