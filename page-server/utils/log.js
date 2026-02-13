/**
 * @import { PageConfig, MergedPageConfig, TemplateConfig } from '../JSDocTypes'
 */

const path = require('path');
const { MODIFY_LOG_ROOT } = require('./path');
const { readJsonFile, writeJsonFile, deleteFile } = require('./file');

/**
 * 获取 修改日志文件
 */
function getModifyLogFile(id) {
    return path.join(MODIFY_LOG_ROOT, `${id}.json`);
}

function getModifyLog(id) {
    const logPath = getModifyLogFile(id);
    return readJsonFile(logPath) || [];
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
    const logPath = getModifyLogFile(id);
    writeJsonFile(logPath, logs);
}

function deleteModifyLog(id) {
    const logPath = getModifyLogFile(id);
    deleteFile(logPath);
}

module.exports = {
    getModifyLogFile,
    getModifyLog,
    writeModifyLog,
    deleteModifyLog,
};
