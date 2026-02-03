/**
 * @import { PageConfig, MergedPageConfig, TemplateConfig } from '../JSDocTypes.js'
 */

const fs = require("fs");
const { merge } = require('lodash');
const { pagePathResolve } = require('./path');
const { readJsonFile, writeJsonFile, readFile, writeFile } = require('./file');
const { getTmplConfig } = require('./template.js');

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

    const {
        pageConfigPath,
    } = pagePathResolve(id);
    const stats = fs.lstatSync(pageConfigPath);
    config.createTime = stats.birthtimeMs;
    config.updateTime = stats.mtimeMs;

    if (isOmitData) {
        config.data = {};
    } else {
        const tmplId = config.tmplId;

        /** @type {TemplateConfig} */
        const tmplConfig = getTmplConfig(tmplId) || {};

        config.data = merge(tmplConfig.data, config.data);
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

function readCustomScript(pageId) {
    const { customScriptPath } = pagePathResolve(pageId);
    return readFile(customScriptPath);
}

function saveCustomScript(pageId, script) {
    const { customScriptPath } = pagePathResolve(pageId);
    writeFile(customScriptPath, script);
}

function deleteCustomScript(pageId) {
    const { customScriptPath } = pagePathResolve(pageId);
    if (fs.existsSync(customScriptPath)) {
        fs.unlinkSync(customScriptPath);
    }
}

function getModifyLog(id) {
    const { modifyLogPath } = pagePathResolve(id);
    return readJsonFile(modifyLogPath) || [];
}

/**
 * 记录修改日志
 */
function writeModifyLog(id, changes) {
    if (!changes.length) {
        return;
    }

    const logs = getModifyLog(id);
    logs.unshift({
        timestamp: Date.now(),
        changes,
    });
    const { modifyLogPath } = pagePathResolve(id);
    writeJsonFile(modifyLogPath, logs);
}

module.exports = {
    isPageExists,
    getPageConfig,
    getMergedPageConfig,
    writePageConfig,
    deletePage,
    readCustomScript,
    saveCustomScript,
    deleteCustomScript,
    getModifyLog,
    writeModifyLog,
};
