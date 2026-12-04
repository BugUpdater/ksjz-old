import { readdirSync, writeFileSync } from 'fs';
import { homedir } from 'os';
import { spawn } from 'child_process';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const SITES_ROOT = path.resolve(homedir(), 'files/codes/sites');
const PAGE_ROOT = path.resolve(SITES_ROOT, 'page.ksjz.store');
const TMPL_ROOT = path.resolve(SITES_ROOT, 'page-tmpl.ksjz.store');

const PAGE_START_PORT = 5380;
const TMPL_START_PORT = 5480;

function scanPages(root) {
  return readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory() && /^[0-9a-z]+$/.test(d.name))
    .map((d) => d.name)
    .sort();
}

/**
 * 扫描页面目录，端口按目录排序后的下标分配，
 * 保证同一页面每次运行的端口稳定（与本次选择结果无关）
 */
function collectGroups() {
  return [
    { label: 'page', root: PAGE_ROOT, startPort: PAGE_START_PORT },
    { label: 'tmpl', root: TMPL_ROOT, startPort: TMPL_START_PORT },
  ].map((group) => ({ ...group, pages: scanPages(group.root) }));
}

/**
 * 生成 id → port 映射文件，供前端根据 id 获取对应的本地调试地址
 */
function writePortMaps(groups) {
  groups.forEach(({ label, pages, startPort }) => {
    if (pages.length === 0) {
      return;
    }

    const portMap = Object.fromEntries(
      pages.map((page, i) => [page, startPort + i]),
    );
    writeFileSync(
      path.resolve(__dirname, `../src/${label}-port-map.json`),
      JSON.stringify(portMap, null, 2),
    );
  });
}

/**
 * 解析选择输入
 * - 直接回车：不启动任何页面
 * - a / all：全选
 * - 支持编号列表与区间：1,3,5 / 1-3
 * @returns {number[]} 选中项下标（0 开始）
 */
function parseSelection(input, total) {
  const value = input.trim().toLowerCase();

  if (!value) {
    return [];
  }

  if (value === 'a' || value === 'all') {
    return Array.from({ length: total }, (_, i) => i);
  }

  const indexes = new Set();

  for (const part of value.split(/[,，\s]+/).filter(Boolean)) {
    const range = part.match(/^(\d+)-(\d+)$/);
    if (range) {
      const start = Number(range[1]);
      const end = Number(range[2]);
      if (start > end) {
        throw new Error(`无效的区间: ${part}`);
      }
      for (let n = start; n <= end; n++) {
        indexes.add(n);
      }
      continue;
    }

    if (!/^\d+$/.test(part)) {
      throw new Error(`无效的输入: ${part}`);
    }

    indexes.add(Number(part));
  }

  const selected = [...indexes].sort((a, b) => a - b);
  const invalid = selected.filter((n) => n < 1 || n > total);
  if (invalid.length > 0) {
    throw new Error(`编号超出范围(1-${total}): ${invalid.join(', ')}`);
  }

  return selected.map((n) => n - 1);
}

/**
 * 交互式选择需要启动的页面
 * @returns {Promise<number[]>} 选中项下标（0 开始）
 */
function promptSelection(entries) {
  console.log('\n可启动的页面：\n');
  entries.forEach((entry, i) => {
    console.log(
      `  ${String(i + 1).padStart(2)}. [${entry.label}] ${entry.page}  →  http://localhost:${entry.port}`,
    );
  });
  console.log('');

  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    let answered = false;

    const ask = () => {
      rl.question(
        '请选择要启动的页面（逗号分隔，如 1,3；区间 1-3；a 全选；直接回车不启动）: ',
        (answer) => {
          let selected;
          try {
            selected = parseSelection(answer, entries.length);
          } catch (error) {
            console.log(`  ${error.message}，请重新输入\n`);
            ask();
            return;
          }

          answered = true;
          rl.close();
          resolve(selected);
        },
      );
    };

    // stdin 结束（如非交互环境）时按不启动处理
    rl.on('close', () => {
      if (!answered) {
        resolve([]);
      }
    });

    ask();
  });
}

/**
 * 命令行参数直接指定页面名时跳过交互：pnpm live-page a9dw0 lbe87 / pnpm live-page all
 */
function resolveEntryArgs(args, entries) {
  if (args.length === 1 && ['a', 'all'].includes(args[0].toLowerCase())) {
    return entries;
  }

  const selected = args.flatMap((arg) => {
    const [label, page] = arg.includes(':') ? arg.split(':') : [undefined, arg];
    const matched = entries.filter(
      (entry) => entry.page === page && (!label || entry.label === label),
    );

    if (matched.length === 0) {
      console.error(`未找到页面: ${arg}`);
      process.exit(1);
    }

    return matched;
  });

  // 去重，避免同名页面重复启动导致端口冲突
  return [
    ...new Map(selected.map((entry) => [`${entry.label}:${entry.page}`, entry])).values(),
  ];
}

function startServers(entries) {
  if (entries.length === 0) {
    console.log('未选择任何页面，跳过启动\n');
    return [];
  }

  console.log(`\nStarting ${entries.length} live-server(s)...\n`);

  return entries.map(({ root, page, port }) => {
    const child = spawn(
      'npx',
      ['live-server', `--port=${port}`, '--no-browser', path.join(root, page)],
      { stdio: 'inherit' },
    );
    console.log(`  http://localhost:${port}  →  ${page}`);
    return child;
  });
}

const groups = collectGroups();
const entries = groups.flatMap(({ label, root, startPort, pages }) =>
  pages.map((page, i) => ({ label, root, page, port: startPort + i })),
);

if (entries.length === 0) {
  console.error('No pages found, nothing to start.');
  process.exit(1);
}

writePortMaps(groups);

const args = process.argv.slice(2).filter(Boolean);
const selectedEntries = args.length
  ? resolveEntryArgs(args, entries)
  : (await promptSelection(entries)).map((i) => entries[i]);

const children = startServers(selectedEntries);

console.log();

const shutdown = () => {
  children.forEach((c) => c.kill());
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
