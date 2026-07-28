const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const { readFile } = require('./file');

function execScript(script) {
    return new Promise((resolve, reject) => {
        exec(script, (error, stdout, stderr) => {
            if (error) reject({ error, stderr });
            else resolve({ stdout, stderr });
        });
    });
}

function execShellDirScript(script) {
    const shellDir = '_codes/Shell/';
    const fullDir = fs.existsSync(shellDir) ? shellDir : path.join('~/files/codes/notes', shellDir);
    return execScript(fullDir + script);
}

/** 最小删除路径长度，避免误删系统文件 */
const MIN_REMOVE_FILE_PATH_LENGTH = 5;

/**
 * rm -rf 危险操作，校验一下 filePath 长度避免bug直接删除了 系统根目录 。。。
 */
async function safeRemoveFile(filePath) {
    if (filePath.length >= MIN_REMOVE_FILE_PATH_LENGTH) {
        await execScript(`rm -rf ${filePath}`);
    } else {
        console.error(`执行脚本 rm -rf 的 filePath 路径长度小于 ${MIN_REMOVE_FILE_PATH_LENGTH}，请检查入参: filePath = ${filePath}`);
    }
}

/**
 * 刷新 selinux
 */
async function reloadSELinux(params) {
    const hasSELinux = !!readFile('/etc/selinux/config');
    if (hasSELinux) {
        await execScript('restorecon -R /sites');
    }
}

module.exports = {
    execScript,
    execShellDirScript,
    safeRemoveFile,
    reloadSELinux,
};
