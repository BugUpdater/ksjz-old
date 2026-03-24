const fs = require("fs");
const path = require('path');
const os = require('os');

function isValidFile(path) {
    return fs.existsSync(path) && fs.lstatSync(path).isFile();
}

function isValidDirectory(path) {
    return fs.existsSync(path) && fs.lstatSync(path).isDirectory();
}

/**
 * Node.js 不能直接识别 `~`，需要手动展开
 * @note ~ 是 shell 的语法，由 bash/zsh 展开，Node.js 的文件 API 直接调用系统调用，不经过 shell，所以无法识别
 */
function expandHome(filePath) {
    if (filePath.startsWith('~/') || filePath === '~') {
        return path.join(os.homedir(), filePath.slice(1));
    }
    return filePath;
}

/**
 * 读取文件，自动检查文件是否存在
 */
function readFile(filePath) {
    if (isValidFile(filePath)) {
        return fs.readFileSync(filePath, "utf-8");
    }
    return '';
}

/**
 * 读取并解析 JSON 文件
 */
function readJsonFile(filePath) {
    const content = readFile(filePath);
    if (content) {
        try {
            return JSON.parse(content);
        } catch (error) {
            console.error(`Error parsing JSON file (${filePath}):`, error);
        }
    }
    return null;
}

/**
 * 获取备份文件路径
 * - 自动加上 _bk_时间戳
 * - 保持 原有扩展名 或 无扩展名
 */
function getBackupPath(filePath) {
    const key = `_bk_${Date.now()}`;
    const extname = path.extname(filePath);
    if (extname) {
        const filenameWithoutExt = path.basename(filePath, extname);
        const backupName = `${filenameWithoutExt}${key}${extname}`;
        return path.join(path.dirname(filePath), backupName);
    }
    return `${filePath}${key}`
}

/**
 * @typedef {object} WriteFileOptions
 * @property {boolean} backup 是否备份已存在文件，默认 true
 */

/**
 * 写入文件
 * @param {string} filePath 
 * @param {string} data
 * @param {WriteFileOptions} [options]
 */
function writeFile(filePath, data, { backup = true } = {}) {
    if (backup && fs.existsSync(filePath)) {
        fs.renameSync(filePath, getBackupPath(filePath));
    }
    fs.writeFileSync(filePath, data, "utf-8");
}

/**
 * 写入 JSON 文件
 * @param {string} filePath 
 * @param {object} data
 * @param {WriteFileOptions} [options]
 */
function writeJsonFile(filePath, data, options) {
    writeFile(filePath, JSON.stringify(data, null, 2), options);
}

function moveDir(source, dest, backup = true) {
    if (fs.existsSync(dest)) {
        if (backup) {
            fs.renameSync(dest, getBackupPath(dest));
        } else {
            fs.rmSync(dest, { recursive: true, force: true });
        }
    }
    fs.renameSync(source, dest);
}

function readdirFiles(path) {
    if (!isValidDirectory(path)) {
        return []
    }
    return fs
        .readdirSync(path, { withFileTypes: true })
        .filter(dirent => dirent.isFile())
        .map(dirent => dirent.name)
}

function readdirDirectories(path) {
    if (!isValidDirectory(path)) {
        return []
    }
    return fs
        .readdirSync(path, { withFileTypes: true })
        .filter(dirent => dirent.isDirectory())
        .map(dirent => dirent.name)
}

function deleteFile(path, backup = true) {
    if (fs.existsSync(path)) {
        if (backup) {
            fs.renameSync(path, getBackupPath(path));
        } else {
            fs.unlinkSync(path);
        }
    }
}

module.exports = {
    isValidFile,
    isValidDirectory,
    expandHome,
    readFile,
    readJsonFile,
    getBackupPath,
    writeFile,
    writeJsonFile,
    moveDir,
    readdirFiles,
    readdirDirectories,
    deleteFile,
};
