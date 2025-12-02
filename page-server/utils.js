const fs = require("fs");
const path = require('path');

const API_PREFIX = '/page-server';

/** 模板导入站点根目录 (源模板) */
const TMPL_IMPORT_SITE_ROOT = path.resolve(__dirname, '../../sites/page-tmpl-import.ksjz.store');
/** 模板站点根目录 (已解析的模板) */
const TMPL_SITE_ROOT = path.resolve(__dirname, '../../sites/page-tmpl.ksjz.store');
/** 页面站点根目录 */
const PAGE_SITE_ROOT = path.resolve(__dirname, '../../sites/page.ksjz.store');
/** 服务器数据根目录 */
const SERVER_DATA_ROOT = path.resolve(__dirname, '../page-server-data');

/** 文件上传根目录(子目录以用户id分类存放) */
const UPLOAD_ROOT = path.resolve(__dirname, '../uploads');

/**
 * 生成随机字符串
 */
const getRandomString = (length = 5) => Math.random().toString(36).substring(2).slice(0, 5);

/**
 * 路径解析
 */
function pathResolve(info) {
    const { tmplId: _tmplId, pageId } = info;

    const p = {
        /** 模板id */
        tmplId: '',
        /** 原始模板目录 */
        originalTmplDir: '',
        /** 解析后的模板目录 (标记节点、注入脚本) */
        tmplDir: '',
        /** 模板配置路径 */
        tmplConfigPath: '',

        /** 页面id */
        pageId: '',
        /** 页面配置路径 */
        pageConfigPath: '',
        /** 页面临时目录 (渲染后再移至 sitePageDir 防止渲染过程中页面不可访问) */
        pageDir: '',
        /** 页面站点目录 */
        sitePageDir: '',
    };

    // page
    if (pageId) {
        p.pageId = pageId;
        p.pageConfigPath = path.join(SERVER_DATA_ROOT, `${pageId}.json`);
        p.pageDir = path.join(SERVER_DATA_ROOT, pageId);
        p.sitePageDir = path.resolve(PAGE_SITE_ROOT, pageId);
    }

    // tmplId 可以从 pageConfig 中解析出来
    const tmplId = (() => {
        if (_tmplId) {
            return _tmplId;
        }
        if (pageId) {
            const config = readJsonFile(p.pageConfigPath) || {};
            return config.tmplId || ''
        }
        return ''
    })();

    // tmpl
    p.tmplId = tmplId;
    p.originalTmplDir = path.resolve(TMPL_IMPORT_SITE_ROOT, tmplId);
    p.tmplDir = path.join(TMPL_SITE_ROOT, tmplId);
    p.tmplConfigPath = path.join(p.tmplDir, 'tmpl-config.json');

    console.log('------>> p:', p)

    return p;
}

/**
 * 读取并解析 JSON 文件
 */
function readJsonFile(filePath) {
    if (fs.existsSync(filePath)) {
        try {
            return JSON.parse(fs.readFileSync(filePath, "utf-8"));
        } catch (error) {
            console.error(`Error parsing JSON file (${filePath}):`, error);
        }
    }
    return null;
}

module.exports = {
    API_PREFIX,
    TMPL_SITE_ROOT,
    PAGE_SITE_ROOT,
    SERVER_DATA_ROOT,
    UPLOAD_ROOT,
    getRandomString,
    pathResolve,
    readJsonFile,
    // todo: get userId from token
    TEST_USER_ID: 'tobqp',
};
