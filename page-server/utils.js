const fs = require("fs");
const path = require('path');

/**
 * 生成随机字符串
 */
const getRandomString = () => Math.random().toString(36).substring(2);

/**
 * 路径解析
 */
function pathResolve(info) {
    const { tmplId: _tmplId, pageId } = info;
    // tmplId 可以从 pageId 中解析出来
    const tmplId = !_tmplId && pageId ? pageId.split('-')[0] : _tmplId;

    // tmpl
    const ORIGINAL_TMPL_DIR = path.resolve(__dirname, '../../sites/page-tmpl.ksjz.store', tmplId);
    const TMPL_DIR = path.join(__dirname, tmplId);
    const TMPL_CONFIG_PATH = path.join(TMPL_DIR, 'tmpl-config.json');

    // page
    const PAGE_CONFIG_PATH = path.join(__dirname, `${pageId}.json`);
    const PAGE_DIR = path.join(__dirname, pageId);
    const SITE_PAGE_DIR = path.resolve(__dirname, '../../sites/page.ksjz.store', pageId);

    return {
        /** 原始模板目录 */
        ORIGINAL_TMPL_DIR,
        /** 解析后的模板目录 (标记节点、注入脚本) */
        TMPL_DIR,
        /** 模板配置路径 */
        TMPL_CONFIG_PATH,

        /** 页面配置路径 */
        PAGE_CONFIG_PATH,
        /** 页面临时目录 (渲染后再移至 SITE_PAGE_DIR，防止渲染过程中页面不可访问) */
        PAGE_DIR,
        /** 页面站点目录 */
        SITE_PAGE_DIR,
    }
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
    getRandomString,
    pathResolve,
    readJsonFile,
};
