const fs = require("fs");

/**
 * 读取并解析 JSON 文件
 */
function readJsonFile(filePath) {
    if (fs.existsSync(filePath) && fs.lstatSync(filePath).isFile()) {
        try {
            return JSON.parse(fs.readFileSync(filePath, "utf-8"));
        } catch (error) {
            console.error(`Error parsing JSON file (${filePath}):`, error);
        }
    }
    return null;
}

module.exports = {
    readJsonFile,
};
