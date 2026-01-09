
const { pagePathResolve } = require('./path');
const { readJsonFile } = require('./file');

const API_PREFIX = '/page-server';

/**
 * 生成随机字符串
 */
const getRandomString = (length = 5) => Math.random().toString(36).substring(2).slice(0, length);

/**
 * tmplId 可以从 pageConfig 中解析出来
 */
function getTmplIdFromPageId(pageId) {
    if (!pageId) {
        return ''
    }

    const {
        pageConfigPath,
        deletedPageConfigPath,
    } = pagePathResolve(pageId);
    const config = readJsonFile(pageConfigPath) || readJsonFile(deletedPageConfigPath) || {};

    return config.tmplId || ''
}

module.exports = {
    API_PREFIX,
    getRandomString,
    getTmplIdFromPageId,
    // todo: get userId from token
    TEST_USER_ID: 'tobqp',
};
