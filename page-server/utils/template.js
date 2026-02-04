/**
 * @import { TemplateConfig, MergedTemplateConfig, PositionInfo } from '../JSDocTypes.js'
 */

const fs = require("fs");
const { tmplPathResolve } = require('./path');
const { readJsonFile, writeJsonFile } = require('./file');

function isTmplExists(id, isOriginal = false) {
    const {
        originalTmplDir,
        siteTmplDir,
    } = tmplPathResolve(id);

    const dir = isOriginal ? originalTmplDir : siteTmplDir;

    return fs.existsSync(dir);
}

function getTmplConfig(id) {
    const { siteTmplConfigPath } = tmplPathResolve(id);

    /** @type {TemplateConfig | null} */
    const config = readJsonFile(siteTmplConfigPath);

    return config;
}

function getMergedTmplConfig(id, isOmitData = false) {
    /** @type {MergedTemplateConfig} */
    const config = getTmplConfig(id) || {};

    const { siteTmplConfigPath } = tmplPathResolve(id);
    const stats = fs.lstatSync(siteTmplConfigPath);
    config.createTime = stats.birthtimeMs;
    config.updateTime = stats.mtimeMs;

    if (isOmitData) {
        config.data = {};
    }

    return config;
}

function getPositionInfo(id) {
    const { sitePositionInfoPath } = tmplPathResolve(id);

    /** @type {PositionInfo | null} */
    const info = readJsonFile(sitePositionInfoPath);

    return info;
}

/**
 * @param {string} id 
 * @param {TemplateConfig} tmplConfig
 * @param {boolean} useTempDir 是否使用 SERVER_DATA_ROOT 临时目录，默认是，写入临时目录后再全量复制到 站点目录
 * @returns 
 */
function writeTmplConfig(id, tmplConfig, useTempDir = true) {
    const {
        tmplConfigPath,
        siteTmplConfigPath,
    } = tmplPathResolve(id);

    const configPath = useTempDir ? tmplConfigPath : siteTmplConfigPath;
    writeJsonFile(configPath, tmplConfig);
}

/**
 * @param {string} id 
 * @param {PositionInfo} PositionInfo
 * @param {boolean} useTempDir 是否使用 SERVER_DATA_ROOT 临时目录，默认是，写入临时目录后再全量复制到 站点目录
 * @returns 
 */
function writePositionInfo(id, positionInfo, useTempDir = true) {
    const {
        positionInfoPath,
        sitePositionInfoPath,
    } = tmplPathResolve(id);

    const infoPath = useTempDir ? positionInfoPath : sitePositionInfoPath;
    writeJsonFile(infoPath, positionInfo);
}

module.exports = {
    isTmplExists,
    getTmplConfig,
    getMergedTmplConfig,
    getPositionInfo,
    writeTmplConfig,
    writePositionInfo,
};
