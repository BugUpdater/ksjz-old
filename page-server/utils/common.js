
const API_PREFIX = '/page-server';

/**
 * 生成随机字符串
 */
const getRandomString = (length = 5) => Math.random().toString(36).substring(2).slice(0, length);

module.exports = {
    API_PREFIX,
    getRandomString,
    // todo: get userId from token
    TEST_USER_ID: 'tobqp',
};
