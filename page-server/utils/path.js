/**
 * @import { TmplPathInfo, PagePathInfo, DomainPathInfo } from '../JSDocTypes'
 */

const fs = require("fs");
const path = require('path');
const { execSync } = require('child_process');

/** 对外网站根目录 */
const PUBLIC_SITES_ROOT  = path.resolve(__dirname, '../../../sites');

/** 模板导入站点根目录 (源模板) */
const TMPL_IMPORT_SITE_ROOT = path.join(PUBLIC_SITES_ROOT, 'page-tmpl-import.ksjz.store');
/** 模板站点根目录 (已解析的模板) */
const TMPL_SITE_ROOT = path.join(PUBLIC_SITES_ROOT, 'page-tmpl.ksjz.store');
/** 页面站点根目录 */
const PAGE_SITE_ROOT = path.join(PUBLIC_SITES_ROOT, 'page.ksjz.store');
/** 域名站点根目录 */
const DOMAIN_SITE_ROOT = path.join(PUBLIC_SITES_ROOT, 'bound-domains');
/** 文件上传根目录(子目录以用户id分类存放) */
const UPLOAD_ROOT = path.join(PUBLIC_SITES_ROOT, 'uploads');
/** certbot --webroot-path */
const CERTBOT_WEBROOT_PATH = path.join(PUBLIC_SITES_ROOT, 'certbot');

/** 服务器数据根目录 */
const SERVER_DATA_ROOT = path.resolve(__dirname, '../../page-server-data');

/** 页面配置根目录 */
const PAGE_CONFIG_ROOT = path.join(SERVER_DATA_ROOT, 'page');
/** 已删除页面配置根目录 */
const DELETED_PAGE_CONFIG_ROOT = path.join(SERVER_DATA_ROOT, 'deleted-page');
/** 自定义脚本根目录 */
const CUSTOM_SCRIPT_ROOT = path.join(SERVER_DATA_ROOT, 'custom-script');
/** 修改日志根目录 */
const MODIFY_LOG_ROOT = path.join(SERVER_DATA_ROOT, 'modify-log');

/** nginx 配置根目录 */
const NGINX_CONF_ROOT = (() => {
    try {
        // nginx -V 输出到 stderr，需要 2>&1 重定向后解析 --conf-path
        const nginxVersionInfo = execSync('nginx -V 2>&1').toString();
        const confPath = /--conf-path=(\S+)/.exec(nginxVersionInfo)?.[1];
        return confPath ? path.dirname(confPath) : '/etc/nginx';
    } catch (e) {
        console.log(`[获取 nginx 配置根目录失败，使用默认值 /etc/nginx]`, e);
        return '/etc/nginx';
    }
})();

/** 域名 nginx 配置根目录 */
const DOMAIN_NGINX_CONF_ROOT = path.join(NGINX_CONF_ROOT, 'conf.d', 'bound-domains');

/**
 * 目录不存在时创建目录
 */
function mkdirIfNotExist(...dirs) {
    dirs.forEach(dir => {
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
    })
}

// 保证基础目录结构
mkdirIfNotExist(
    TMPL_IMPORT_SITE_ROOT,
    TMPL_SITE_ROOT,
    PAGE_SITE_ROOT,
    DOMAIN_SITE_ROOT,
    DOMAIN_NGINX_CONF_ROOT,
    SERVER_DATA_ROOT,
    PAGE_CONFIG_ROOT,
    DELETED_PAGE_CONFIG_ROOT,
    CUSTOM_SCRIPT_ROOT,
    MODIFY_LOG_ROOT,
    UPLOAD_ROOT,
    CERTBOT_WEBROOT_PATH,
)

const tmplCachedPaths = new Map();
const MAX_TMPL_CACHED = 100;

/**
 * 模板路径解析
 * @param {string} tmplId 
 * @returns {TmplPathInfo}
 */
function tmplPathResolve(tmplId) {
    if (!tmplId) {
        throw new Error('Missing tmplId when tmplPathResolve');
    }

    if (tmplCachedPaths.has(tmplId)) {
        return tmplCachedPaths.get(tmplId);
    }

    /** @type {TmplPathInfo} */
    const p = {
        tmplId,
        originalTmplDir: path.resolve(TMPL_IMPORT_SITE_ROOT, tmplId),
        tmplDir: path.join(SERVER_DATA_ROOT, tmplId),
        siteTmplDir: path.join(TMPL_SITE_ROOT, tmplId),
    };

    p.tmplConfigPath = path.join(p.tmplDir, 'tmpl-config.json');
    p.positionInfoPath = path.join(p.tmplDir, 'position-info.json');
    p.siteTmplConfigPath = path.join(p.siteTmplDir, 'tmpl-config.json');
    p.sitePositionInfoPath = path.join(p.siteTmplDir, 'position-info.json');

    tmplCachedPaths.size < MAX_TMPL_CACHED && tmplCachedPaths.set(tmplId, p);

    console.log('------>> tmplPathResolve:', p)
    return p;
}

const pageCachedPaths = new Map();
const MAX_PAGE_CACHED = 1000;

/**
 * 页面路径解析
 * @param {string} pageId 
 * @returns {PagePathInfo}
 */
function pagePathResolve(pageId) {
    if (!pageId) {
        throw new Error('Missing pageId when pagePathResolve');
    }

    if (pageCachedPaths.has(pageId)) {
        return pageCachedPaths.get(pageId);
    }

    /** @type {PagePathInfo} */
    const p = {
        pageId,
        pageConfigPath: path.join(PAGE_CONFIG_ROOT, `${pageId}.json`),
        deletedPageConfigPath: path.join(DELETED_PAGE_CONFIG_ROOT, `${pageId}.json`),
        pageDir: path.join(SERVER_DATA_ROOT, pageId),
        sitePageDir: path.resolve(PAGE_SITE_ROOT, pageId),
        siteDeletedPageDir: path.resolve(PAGE_SITE_ROOT, `_${pageId}`),
    };

    pageCachedPaths.size < MAX_PAGE_CACHED && pageCachedPaths.set(pageId, p);

    console.log('------>> pagePathResolve:', p)
    return p;
}

const domainCachedPaths = new Map();
const MAX_DOMAIN_CACHED = 100;

/**
 * 域名路径解析
 * @param {string} domain 
 * @returns {DomainPathInfo}
 */
function domainPathResolve(domain) {
    if (!domain) {
        throw new Error('Missing domain when domainPathResolve');
    }

    if (domainCachedPaths.has(domain)) {
        return domainCachedPaths.get(domain);
    }

    /** @type {DomainPathInfo} */
    const p = {
        domain,
        domainSiteDir: path.join(DOMAIN_SITE_ROOT, domain),
        domainNginxConf: path.join(DOMAIN_NGINX_CONF_ROOT, `${domain}.conf`),
    };

    domainCachedPaths.size < MAX_DOMAIN_CACHED && domainCachedPaths.set(domain, p);

    console.log('------>> domainPathResolve:', p)
    return p;
}

module.exports = {
    TMPL_SITE_ROOT,
    PAGE_SITE_ROOT,
    DOMAIN_SITE_ROOT,
    SERVER_DATA_ROOT,
    PAGE_CONFIG_ROOT,
    DELETED_PAGE_CONFIG_ROOT,
    CUSTOM_SCRIPT_ROOT,
    MODIFY_LOG_ROOT,
    UPLOAD_ROOT,
    NGINX_CONF_ROOT,
    CERTBOT_WEBROOT_PATH,
    mkdirIfNotExist,
    tmplPathResolve,
    pagePathResolve,
    domainPathResolve,
};
