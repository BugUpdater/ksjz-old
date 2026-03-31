同步服务器数据到本地脚本:

```sh
# tmpl import
rsync -P -avz --delete svv:/sites/page-tmpl-import.ksjz.store/ ~/files/codes/sites/page-tmpl-import.ksjz.store/
# tmpl
rsync -P -avz --delete svv:/sites/page-tmpl.ksjz.store/ ~/files/codes/sites/page-tmpl.ksjz.store/
# page
rsync -P -avz --delete svv:/sites/page.ksjz.store/ ~/files/codes/sites/page.ksjz.store/
# server data
rsync -P -avz --delete svv:/sites-server/page-server-data/ ~/files/codes/sites-server/page-server-data/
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
