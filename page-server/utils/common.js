
const express = require('express');
const { getPageConfig } = require('./page');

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

    const config = getPageConfig(pageId) || getPageConfig(pageId, true) || {};

    return config.tmplId || ''
}

/**
 * 统一格式化记录请求报错日志
 * @param {express.Request} req
 * @param {unknown} err
 */
function logRequestError(req, err) {
    const { method, url, query, body } = req;
    const data = method === 'GET' ? query : body;
    console.error(`[RequestError] ${method} ${url} ${JSON.stringify(data)} -->>`, err);
}

module.exports = {
    API_PREFIX,
    getRandomString,
    getTmplIdFromPageId,
    logRequestError,
    // todo: get userId from token
    TEST_USER_ID: 'tobqp',
};
