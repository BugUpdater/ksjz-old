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
