const fs = require("fs");
const path = require('path');
const { domainPathResolve, CERTBOT_WEBROOT_PATH, pagePathResolve, DOMAIN_SITE_ROOT, DOMAIN_NGINX_CONF_ROOT, ensureDomainNginxConfRoot } = require('./path');
const { isValidFile, writeFile, readdirSymbolicLink, isValidSymbolicLink } = require('./file');
const { execScript, execRootScript, execRootFileSync, safeRemoveFile } = require('./shell');
const { I18N_LANG_KEYS } = require('./i18n');

function existDomainNginxConf(domain) {
    const { domainNginxConf } = domainPathResolve(domain);
    return isValidFile(domainNginxConf)
}

/**
 * @param {string} domain 
 */
function appendI18nDomains(domain) {
    return [domain, ...I18N_LANG_KEYS.map(lang => `${lang}.${domain}`)];
}

/**
 * 写入域名 nginx conf
 * - 配置目录已归属当前用户时直接写入
 * - 否则（未做目录授权）降级为 sudo -n tee 写入
 */
function writeDomainNginxConf(domainNginxConf, content) {
    ensureDomainNginxConfRoot();

    try {
        fs.accessSync(DOMAIN_NGINX_CONF_ROOT, fs.constants.W_OK);
        writeFile(domainNginxConf, content);
        return;
    } catch (e) {
        // 目录不可写，降级到 sudo tee
    }

    execRootFileSync('tee', [domainNginxConf], { input: content, stdio: ['pipe', 'ignore', 'pipe'] });
}

/**
 * 删除域名 nginx conf（nginx 配置校验失败时回滚用）
 * @param {string} domain
 */
function deleteDomainNginxConf(domain) {
    const { domainNginxConf } = domainPathResolve(domain);
    if (!fs.existsSync(domainNginxConf)) {
        return;
    }

    try {
        fs.unlinkSync(domainNginxConf);
    } catch (e) {
        execRootFileSync('rm', ['-f', domainNginxConf]);
    }
}

/**
 * @param {string} domain
 */
function createDomainNginxConf(domain) {
    const { domainSiteDir, domainNginxConf } = domainPathResolve(domain);
    const content = `
server {
    listen 80;
    server_name ${appendI18nDomains(domain).join(' ')};

    # certbot challenge 路径
    location ^~ /.well-known/acme-challenge/ {
        root ${CERTBOT_WEBROOT_PATH};
        allow all;
        default_type text/plain;
        try_files $uri =404;
    }

    # 其余全部请求301跳HTTPS
    location / {
        return 301 https://$host$request_uri;
    }
}

server {
    listen 443 ssl;
    server_name ~^((?<lang>${I18N_LANG_KEYS.join('|')})\\.)?${domain.replace(/\./g, '\\.')}$;

    ssl_certificate /etc/letsencrypt/live/${domain}/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/${domain}/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    # root 目录设置:
    set $root ${domainSiteDir};

    set $flag 0;
    # 1. 确保 lang 变量 有值
    if ($lang ~ .) {
        set $flag "\${flag}1";
    }
    # 2. 确保多语言目录存在
    if (-d ${domainSiteDir}/$lang) {
        set $flag "\${flag}2";
    }
    # 条件都成立时才指向多语言子目录，否则保持主目录
    if ($flag = "012") {
        set $root ${domainSiteDir}/$lang;
    }

    root $root;

    # common conf
    include /etc/nginx/site-base-conf/common.d/*.conf;
}
`;

    writeDomainNginxConf(domainNginxConf, content);
}

async function getDomainCertNames() {
    try {
        const { stdout } = await execRootScript(`certbot certificates 2>/dev/null | grep 'Certificate Name' | awk '{print $3}'`);
        const result = stdout.trim();
        return result ? result.split('\n') : [];
    } catch ({ error, stderr }) {
        console.log(`[getDomainCertNames 执行失败 error.message]`, error.message)
        console.log(`[getDomainCertNames 执行失败 stderr]`, stderr)
        return [];
    }
}

/**
 * @param {string[]} domains
 */
async function createDomainCert(...domains) {
    try {
        const script = domains.reduce(
            (acc, domain) => `${acc} -d ${domain}`,
            `certbot certonly --noninteractive --webroot --webroot-path ${CERTBOT_WEBROOT_PATH} --agree-tos --email willarchen@163.com`
        )
        console.log(`[createDomainCert(${domains}) 证书申请中...]`, script);

        const { stdout, stderr } = await execRootScript(script);
        const output = stdout + stderr; // certbot 部分输出在 stderr

        if (output.includes('Successfully received certificate')) {
            console.log(`[createDomainCert(${domains}) 证书申请成功]`);
            return true;
        } else {
            console.log(`[createDomainCert(${domains}) 证书申请失败]`, output);
            return false;
        }

    } catch ({ error, stderr }) {
        console.log(`[createDomainCert(${domains}) 执行失败 error.message]`, error.message)
        console.log(`[createDomainCert(${domains}) 执行失败 stderr]`, stderr)
        return false;
    }
}

async function unbindDomain(domain) {
    const { domainSiteDir } = domainPathResolve(domain);
    await safeRemoveFile(domainSiteDir);
}

async function linkDomainDirToPage(domain, pageId) {
    const { domainSiteDir } = domainPathResolve(domain);

    // 覆盖模式: 已存在文件先删掉
    if (fs.existsSync(domainSiteDir)) {
        await safeRemoveFile(domainSiteDir);
    }

    const { sitePageDir } = pagePathResolve(pageId);
    // 用相对路径创建软链接，避免跨设备链接失败的问题
    const relativeSitePageDir = path.relative(path.dirname(domainSiteDir), sitePageDir);
    return execScript(`ln -s ${relativeSitePageDir} ${domainSiteDir}`);
}

function getBoundDomains(appendPageInfo = false) {
    // page utils 里有循环依赖 domain，这里 require 放在函数里避免模块加载时就执行，导致死循环
    const { getPageConfig } = require('./page');

    return readdirSymbolicLink(DOMAIN_SITE_ROOT)
        .map(([domain, pageDir]) => {
            const pageId = path.basename(pageDir);
            return { domain, pageId, ...appendPageInfo && { pageInfo: getPageConfig(pageId, { isOmitData: true }) } };
        })
}

function getPageByDomain(domain) {
    // page utils 里有循环依赖 domain，这里 require 放在函数里避免模块加载时就执行，导致死循环
    const { getPageConfig } = require('./page');

    if (!domain) {
        return null;
    }

    const { domainSiteDir } = domainPathResolve(domain);
    if (!isValidSymbolicLink(domainSiteDir)) {
        return null;
    }

    const pageId = path.basename(fs.readlinkSync(domainSiteDir));
    return getPageConfig(pageId, { isOmitData: true });
}

function getDomainsByPage(pageId) {
    return getBoundDomains().filter(d => d.pageId === pageId).map(d => d.domain);
}

module.exports = {
    existDomainNginxConf,
    appendI18nDomains,
    createDomainNginxConf,
    deleteDomainNginxConf,
    getDomainCertNames,
    createDomainCert,
    unbindDomain,
    linkDomainDirToPage,
    getBoundDomains,
    getPageByDomain,
    getDomainsByPage,
};
