# ksjz-old

ksjz 旧版系统的合并仓库，由原先独立的两个仓库按子目录合并而成，两边的提交历史均完整保留。

## 目录结构

- `ksjz/` — ksjz Web 项目（原仓库 BugUpdater/ksjz）
- `page-server/` — 页面生成与托管服务（原仓库 BugUpdater/page-server）

## 提交历史

两个项目的历史通过路径重写迁移到对应子目录，可按子目录追溯：

```bash
git log -- ksjz/          # Web 项目历史
git log -- page-server/   # 服务端历史
```

## 合并过程

原先 `BugUpdater/ksjz` 与 `BugUpdater/page-server` 是两个独立仓库。合并时通过路径重写把各自全部提交的文件整体移入同名子目录，再用 `--allow-unrelated-histories` 接入两段互不相关的历史；提交作者、日期、提交信息均原样保留。以下为实际使用的命令，便于复现或参考。

### 1. 拉取源仓库

在 `ksjz-old` 仓库根目录执行：

```bash
git remote add ps /path/to/page-server
git remote add web /path/to/ksjz
git fetch ps main:refs/heads/import/page-server
git fetch web main:refs/heads/import/ksjz
```

### 2. 重写路径前缀

新建 `.git/prefix-index.sh`（辅助脚本，不提交，用完即删）：

```bash
#!/bin/bash
# 给索引中所有路径加上统一前缀，供 git filter-branch --index-filter 使用
set -euo pipefail

prefix="$1"
new_index="${GIT_INDEX_FILE}.prefixed"

git ls-files -s |
  sed -E "s/^([0-7]{6} [0-9a-f]+ [0-9]+)\t/\1\t${prefix}\//" |
  GIT_INDEX_FILE="$new_index" git update-index --index-info

mv "$new_index" "$GIT_INDEX_FILE"
```

分别重写两段历史，把文件整体移入 `page-server/`、`ksjz/` 子目录：

```bash
FILTER_BRANCH_SQUELCH_WARNING=1 git filter-branch -f \
  --index-filter 'bash .git/prefix-index.sh page-server' -- refs/heads/import/page-server
FILTER_BRANCH_SQUELCH_WARNING=1 git filter-branch -f \
  --index-filter 'bash .git/prefix-index.sh ksjz' -- refs/heads/import/ksjz
```

### 3. 合并不相关历史

```bash
git merge --allow-unrelated-histories import/page-server \
  -m "merge(page-server): 引入 page-server 项目历史，代码位于 page-server/ 子目录"
git merge --allow-unrelated-histories import/ksjz \
  -m "merge(ksjz): 引入 ksjz Web 项目历史，代码位于 ksjz/ 子目录"
```

### 4. 校验

```bash
git diff import/page-server HEAD -- page-server/   # 无输出即内容与原仓库一致
git diff import/ksjz HEAD -- ksjz/                 # 无输出即内容与原仓库一致
git log --oneline -- page-server/ | wc -l          # 183
git log --oneline -- ksjz/ | wc -l                 # 205
```

### 5. 清理临时引用

```bash
git branch -D import/page-server import/ksjz
git for-each-ref --format='%(refname)' refs/original/ | xargs -r -n1 git update-ref -d
git remote remove ps
git remote remove web
rm .git/prefix-index.sh
```

> 供参考：合并完成时 `main` 共 392 个提交（1 个初始提交 + 183 + 205 + 2 个合并提交 + 1 个 README 提交）。由于历史已重写，首次同步到 `origin` 需强推：`git push --force-with-lease origin main`。
