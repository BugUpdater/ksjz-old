同步服务器数据到本地脚本:

```sh
# tmpl import
rsync -P -avz --delete sv:/sites/page-tmpl-import.ksjz.store/ ~/files/codes/sites/page-tmpl-import.ksjz.store/
# tmpl
rsync -P -avz --delete sv:/sites/page-tmpl.ksjz.store/ ~/files/codes/sites/page-tmpl.ksjz.store/
# page
rsync -P -avz --delete sv:/sites/page.ksjz.store/ ~/files/codes/sites/page.ksjz.store/
# server data
rsync -P -avz --delete sv:/sites-server/page-server-data/ ~/files/codes/sites-server/page-server-data/
```

```sh
alias cdwww="cd ~/files/codes/sites"
alias cdpg="cd ~/files/codes/sites/page.ksjz.store"
alias cdtp="cd ~/files/codes/sites/page-tmpl.ksjz.store"
alias cdtpi="cd ~/files/codes/sites/page-tmpl-import.ksjz.store"
alias cdnode="cd ~/files/codes/sites-server"
alias cdps="cd ~/files/codes/sites-server/page-server"
alias cdpc="cd ~/files/codes/sites-server/page-server-data/page"
alias cdcs="cd ~/files/codes/sites-server/page-server-data/custom-script"
```

## 部署：nginx 目录与 sudo 免密授权

域名绑定需要写 `/etc/nginx/conf.d/bound-domains/*.conf`、申请证书、reload nginx，这些操作需要 root 权限。
node 服务保持普通用户运行，代码内统一通过 `sudo -n`（非交互）提权，需要在 sudoers 中预先配置 NOPASSWD 免密授权。

> 若服务本身就以 root 运行（如 `sudo pm2 start` 或 systemd `User=root`），可跳过本节全部配置：
> 代码检测到 root 会自动跳过 `sudo` 前缀，也不需要 sudoers。

1. 初始化 nginx 配置目录，并把目录归属给服务运行用户（只需执行一次）：

```sh
SERVICE_USER=ckj   # 按实际部署账号调整
sudo mkdir -p /etc/nginx/conf.d/bound-domains
sudo chown -R "$SERVICE_USER":"$SERVICE_USER" /etc/nginx/conf.d/bound-domains
```

2. 新增 sudoers 配置（用 `sudo visudo -f /etc/sudoers.d/page-server` 写入，避免语法错误锁死 sudo）：

```
ckj ALL=(root) NOPASSWD: /usr/sbin/nginx -t
ckj ALL=(root) NOPASSWD: /usr/bin/systemctl reload nginx
ckj ALL=(root) NOPASSWD: /usr/bin/certbot
ckj ALL=(root) NOPASSWD: /usr/sbin/restorecon -R /sites
```

> 注意：命令路径需按实际环境用 `which nginx systemctl certbot restorecon` 核对。
> certbot 未安装或不需要 SELinux 时，可去掉对应行，对应功能不可用但不影响其他接口。

3. 验证免密授权生效（不需要输入密码）：

```sh
sudo -n nginx -t && sudo -n systemctl reload nginx
```

4. 确认 nginx 主配置已加载域名 conf 目录（`/etc/nginx/conf.d/*.conf` 不递归子目录，需要单独一行）：

```nginx
# /etc/nginx/nginx.conf 的 http 块内
include /etc/nginx/conf.d/bound-domains/*.conf;
```

> 代码对 root 运行做了兼容：若整体以 root 运行（如 `sudo pm2 start`），会自动跳过 `sudo` 前缀。
> 但更推荐普通用户 + `sudo -n` 的最小权限方式。

### 可选：不把目录归属给服务用户（更严格的最小权限）

上面第 1 步把域名配置目录 chown 给了服务用户，等于让该用户能写 nginx 配置；若想更严格，可以只创建目录不 chown，
代码检测到目录不可写时会自动降级为 `sudo -n tee` 写入，此时需在 sudoers 额外放行：

```
ckj ALL=(root) NOPASSWD: /usr/bin/tee /etc/nginx/conf.d/bound-domains/*.conf
ckj ALL=(root) NOPASSWD: /usr/bin/rm -f /etc/nginx/conf.d/bound-domains/*.conf
```

目录需预先存在（否则启动时会尝试 `sudo -n mkdir` + `chown`，需在 sudoers 一并放行）。
