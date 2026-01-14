const fs = require("fs");
const path = require('path');

const { readJsonFile } = require('./file');

/** 模板导入站点根目录 (源模板) */
const TMPL_IMPORT_SITE_ROOT = path.resolve(__dirname, '../../../sites/page-tmpl-import.ksjz.store');
/** 模板站点根目录 (已解析的模板) */
const TMPL_SITE_ROOT = path.resolve(__dirname, '../../../sites/page-tmpl.ksjz.store');
/** 页面站点根目录 */
const PAGE_SITE_ROOT = path.resolve(__dirname, '../../../sites/page.ksjz.store');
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

/** 文件上传根目录(子目录以用户id分类存放) */
const UPLOAD_ROOT = path.resolve(__dirname, '../../uploads');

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
    SERVER_DATA_ROOT,
    PAGE_CONFIG_ROOT,
    DELETED_PAGE_CONFIG_ROOT,
    CUSTOM_SCRIPT_ROOT,
    MODIFY_LOG_ROOT,
    UPLOAD_ROOT,
)

const tmplCachedPaths = new Map();
const MAX_TMPL_CACHED = 100;

/**
 * 模板路径解析
 */
function tmplPathResolve(tmplId) {
    if (!tmplId) {
        throw new Error('Missing tmplId when tmplPathResolve');
    }

    if (tmplCachedPaths.has(tmplId)) {
        return tmplCachedPaths.get(tmplId);
    }

    const p = {
        /** 模板id */
        tmplId: tmplId,
        /** 原始模板目录 */
        originalTmplDir: path.resolve(TMPL_IMPORT_SITE_ROOT, tmplId),
        /** 解析后的模板目录 (标记节点、注入脚本) -- 临时目录 (处理完成再移至 siteTmplDir) */
        tmplDir: path.join(SERVER_DATA_ROOT, tmplId),

        /** 解析后的模板目录 (标记节点、注入脚本) -- 站点目录 (暴露到公共访问) */
        siteTmplDir: path.join(TMPL_SITE_ROOT, tmplId),
    };

    /** 临时目录 模板配置路径 */
    p.tmplConfigPath = path.join(p.tmplDir, 'tmpl-config.json');
    /** 临时目录 位置信息路径 */
    p.positionInfoPath = path.join(p.tmplDir, 'position-info.json');
    /** 站点目录 模板配置路径 */
    p.siteTmplConfigPath = path.join(p.siteTmplDir, 'tmpl-config.json');
    /** 站点目录 位置信息路径 */
    p.sitePositionInfoPath = path.join(p.siteTmplDir, 'position-info.json');

    tmplCachedPaths.size < MAX_TMPL_CACHED && tmplCachedPaths.set(tmplId, p);

    console.log('------>> tmplPathResolve:', p)
    return p;
}

const pageCachedPaths = new Map();
const MAX_PAGE_CACHED = 1000;

/**
 * 页面路径解析
 */
function pagePathResolve(pageId) {
    if (!pageId) {
        throw new Error('Missing pageId when pagePathResolve');
    }

    if (pageCachedPaths.has(pageId)) {
        return pageCachedPaths.get(pageId);
    }

    const p = {
        /** 页面id */
        pageId: pageId,
        /** 页面配置路径 */
        pageConfigPath: path.join(PAGE_CONFIG_ROOT, `${pageId}.json`),
        /** 已删除页面配置路径 */
        deletedPageConfigPath: path.join(DELETED_PAGE_CONFIG_ROOT, `${pageId}.json`),
        /** 自定义脚本路径 */
        customScriptPath: path.join(CUSTOM_SCRIPT_ROOT, `${pageId}.js`),
        /** 修改日志路径 */
        modifyLogPath: path.join(MODIFY_LOG_ROOT, `${pageId}.json`),
        /** 页面临时目录 (渲染后再移至 sitePageDir 防止渲染过程中页面不可访问) */
        pageDir: path.join(SERVER_DATA_ROOT, pageId),
        /** 页面站点目录 (暴露到公共访问) */
        sitePageDir: path.resolve(PAGE_SITE_ROOT, pageId),
        /** 已删除页面站点目录 */
        siteDeletedPageDir: path.resolve(PAGE_SITE_ROOT, `_${pageId}`),
    };

    pageCachedPaths.size < MAX_PAGE_CACHED && pageCachedPaths.set(pageId, p);

    console.log('------>> pagePathResolve:', p)
    return p;
}

module.exports = {
    TMPL_SITE_ROOT,
    PAGE_SITE_ROOT,
    SERVER_DATA_ROOT,
    PAGE_CONFIG_ROOT,
    DELETED_PAGE_CONFIG_ROOT,
    CUSTOM_SCRIPT_ROOT,
    UPLOAD_ROOT,
    mkdirIfNotExist,
    tmplPathResolve,
    pagePathResolve,
};
