/**
 * @import { PageConfig, MergedPageConfig, TemplateConfig } from '../JSDocTypes.js'
 */

const fs = require("fs");
const { mergeWith } = require('lodash');
const { pagePathResolve } = require('./path');
const { readJsonFile, writeJsonFile, readFile, writeFile } = require('./file');
const { getTmplConfig } = require('./template');
const { getObjectDiff } = require('./common');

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

        config.data = mergeWith(
            tmplConfig.data,
            config.data,
            // 数组类型直接替换，不合并，防止出现多余末尾成员。如: [1, 2, 3] + [4, 5] ==> [4, 5, 3]
            (objValue, srcValue) => {
                if (Array.isArray(srcValue)) {
                    return srcValue;
                }
            }
        );
    }

    return config;
}

/**
 * 对应 getMergedPageConfig，反推出用于 mergeWith 的 增量配置
 */
function getModulePropDiff(mergeValue, tmplValue) {
    // 处理顶层数组类型 -- 数组类型直接替换，按全量更新模式
    if (Array.isArray(mergeValue)) {
        return mergeValue;
    }

    return getObjectDiff(
        mergeValue,
        tmplValue,
        { addMissingProps: false },
        objValue => {
            // 处理嵌套数组类型 -- 数组类型直接替换，按全量更新模式
            if (Array.isArray(objValue)) {
                return objValue;
            }
        });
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
    getModulePropDiff,
    writePageConfig,
    deletePage,
    readCustomScript,
    saveCustomScript,
    deleteCustomScript,
    getModifyLog,
    writeModifyLog,
    getTmplIdFromPageId,
};
