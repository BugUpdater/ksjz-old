/**
 * @import { PageConfig, MergedPageConfig, TemplateConfig } from '../JSDocTypes'
 */

const fs = require("fs");
const { pagePathResolve } = require('./path');
const { readJsonFile, writeJsonFile } = require('./file');
const { getTmplConfig } = require('./template');
const { getMergedRenderData } = require('./render');

function isPageExists(id) {
    const { pageConfigPath } = pagePathResolve(id);
    return fs.existsSync(pageConfigPath);
}

function getPageConfig(id, isDeleted = false) {
    const {
        pageConfigPath,
        deletedPageConfigPath,
    } = pagePathResolve(id);

    const configPath = isDeleted ? deletedPageConfigPath : pageConfigPath;

    /** @type {PageConfig | null} */
    const config = readJsonFile(configPath);

    if (config && config.id === 'a9dw0') {
        config.domain = 'fengyielec.com';
    }

    return config;
}

function getMergedPageConfig(id, isOmitData = false) {
    /** @type {MergedPageConfig} */
    const config = getPageConfig(id) || {};

    config.modified = Object.keys(config.data || {}).length > 0;

    if (isOmitData) {
        config.data = {};
    } else {
        const tmplId = config.tmplId;

        /** @type {TemplateConfig} */
        const tmplConfig = getTmplConfig(tmplId) || {};

        config.data = getMergedRenderData(tmplConfig.data, config.data);
    }

    return config;
}

/**
 * write to page config and backup old version
 */
function writePageConfig(id, config) {
    const { pageConfigPath } = pagePathResolve(id);
    writeJsonFile(pageConfigPath, config);
}

function deletePage(id) {
    const {
        pageConfigPath,
        deletedPageConfigPath,
        sitePageDir,
        siteDeletedPageDir,
    } = pagePathResolve(id);

    // 移动配置文件
    fs.renameSync(pageConfigPath, deletedPageConfigPath);

    // 重命名页面文件
    if (fs.existsSync(sitePageDir)) {
        fs.renameSync(sitePageDir, siteDeletedPageDir);
    }
}

/**
 * tmplId 可以从 pageConfig 中解析出来
 */
function getTmplIdFromPageId(pageId) {
    if (!pageId) {
        return ''
    }

    const config = getPageConfig(pageId) || getPageConfig(pageId, true) || {};

    return config.tmplId || ''
}

module.exports = {
    isPageExists,
    getPageConfig,
    getMergedPageConfig,
    writePageConfig,
    deletePage,
    getTmplIdFromPageId,
};
