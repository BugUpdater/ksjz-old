import { readdirSync, writeFileSync } from 'fs';
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PAGE_ROOT = path.resolve(__dirname, '../../page.ksjz.store');
const TMPL_ROOT = path.resolve(__dirname, '../../page-tmpl.ksjz.store');

const PAGE_START_PORT = 5380;
const TMPL_START_PORT = 5480;

function scanPages(root) {
  return readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory() && /^[0-9a-z]+$/.test(d.name))
    .map((d) => d.name)
    .sort();
}

function startServers(root, startPort, label) {
  const pages = scanPages(root);

  if (pages.length === 0) {
    console.error(`No pages found in ${root}`);
    return [];
  }

  // 生成 id → port 映射文件，供前端根据 id 获取对应的本地调试地址
  const portMap = Object.fromEntries(
    pages.map((page, i) => [page, startPort + i]),
  );
  writeFileSync(
    path.resolve(__dirname, `../src/${label}-port-map.json`),
    JSON.stringify(portMap, null, 2),
  );

  console.log(`\nStarting ${label} servers...\n`);

  return pages.map((page) => {
    const port = portMap[page];
    const child = spawn(
      'npx',
      ['live-server', `--port=${port}`, '--no-browser', path.join(root, page)],
      { stdio: 'inherit', shell: true },
    );
    console.log(`  http://localhost:${port}  →  ${page}`);
    return child;
  });
}

const children = [
  ...startServers(PAGE_ROOT, PAGE_START_PORT, 'page'),
  ...startServers(TMPL_ROOT, TMPL_START_PORT, 'tmpl'),
];

console.log();

const shutdown = () => {
  children.forEach((c) => c.kill());
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
