const fs = require('fs');
const path = require('path');
const { exec, execFileSync } = require('child_process');

const { readFile } = require('./file');

/** 当前进程是否以 root 运行 */
const IS_ROOT = typeof process.getuid === 'function' && process.getuid() === 0;

function execScript(script) {
    return new Promise((resolve, reject) => {
        exec(script, (error, stdout, stderr) => {
            if (error) reject({ error, stderr });
            else resolve({ stdout, stderr });
        });
    });
}

/**
 * 执行需要 root 权限的命令
 * - root 运行时直接执行
 * - 普通用户运行时走 `sudo -n`（非交互），需在 sudoers 中预先配置 NOPASSWD 免密授权，
 *   未授权时立即失败，不会阻塞等待密码输入
 */
function execRootScript(script) {
    return execScript(IS_ROOT ? script : `sudo -n ${script}`);
}

/**
 * 同步执行需要 root 权限的命令
 * 使用参数数组形式，避免 shell 拼接导致注入
 */
function execRootFileSync(file, args = [], options) {
    return execFileSync(IS_ROOT ? file : 'sudo', IS_ROOT ? args : ['-n', file, ...args], options);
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
        await execRootScript('restorecon -R /sites');
    }
}

module.exports = {
    IS_ROOT,
    execScript,
    execRootScript,
    execRootFileSync,
    execShellDirScript,
    safeRemoveFile,
    reloadSELinux,
};
