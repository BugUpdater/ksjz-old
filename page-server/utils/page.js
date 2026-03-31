/**
 * @import { PageConfig, TemplateConfig } from '../JSDocTypes'
 */

const fs = require("fs");
const { pagePathResolve } = require('./path');
const { readJsonFile, writeJsonFile } = require('./file');
const { getTmplConfig } = require('./template');
const { getMergedRenderData } = require('./render');
const { getDomainsByPage } = require('./domain');

function isPageExists(id) {
    const { pageConfigPath } = pagePathResolve(id);
    return fs.existsSync(pageConfigPath);
}

function getPageConfig(id, { isDeleted = false, isOmitData = false } = {}) {
    const {
        pageConfigPath,
        deletedPageConfigPath,
    } = pagePathResolve(id);

    const configPath = isDeleted ? deletedPageConfigPath : pageConfigPath;

    /** @type {PageConfig | null} */
    const config = readJsonFile(configPath);

    config.domains = getDomainsByPage(id);
    config.modified = Object.keys(config.data || {}).length > 0;

    if (isOmitData) {
        config.data = {};
    }

    return config;
}

function getMergedPageConfig(id) {
    /** @type {PageConfig} */
    const config = getPageConfig(id) || {};

    /** @type {TemplateConfig} */
    const tmplConfig = getTmplConfig(config.tmplId) || {};

    config.data = getMergedRenderData(tmplConfig.data, config.data);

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

module.exports = {
    isPageExists,
    getPageConfig,
    getMergedPageConfig,
    writePageConfig,
    deletePage,
};
