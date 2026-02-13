const path = require('path');

const { CUSTOM_SCRIPT_ROOT } = require('./path');
const { readFile, writeFile, deleteFile } = require('./file');

/**
 * 自定义脚本路径
 */
function getCustomScriptPath(id) {
    return path.join(CUSTOM_SCRIPT_ROOT, `${id}.js`);
}

function readCustomScript(id) {
    const scriptPath = getCustomScriptPath(id);
    return readFile(scriptPath);
}

function saveCustomScript(id, script) {
    const scriptPath = getCustomScriptPath(id);
    writeFile(scriptPath, script);
}

function deleteCustomScript(id) {
    const scriptPath = getCustomScriptPath(id);
    deleteFile(scriptPath);
}

module.exports = {
    getCustomScriptPath,
    readCustomScript,
    saveCustomScript,
    deleteCustomScript,
};
