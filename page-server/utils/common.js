
const express = require('express');
const { isEqual, isObject } = require('lodash');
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

/**
 * @callback ObjectDiffCustomizer
 * @param {any} objValue 目标对象值
 * @param {any} baseValue 基础对象值
 * @param {string} key 键值
 * @returns {any} 返回 undefined 则保持 getObjectDiff 原逻辑
 */

/**
 * diff between two objects
 * @param {object} object 目标对象
 * @param {object} base 基础对象
 * @param {object} options 选项
 * @param {boolean} options.isDeep 是否深度diff，默认true
 * @param {boolean} options.addMissingProps 是否添加缺少的属性(diff 对应值为 undefined)，默认true，即添加
 * - addMissingProps 为 true 时，用于全量更新，用于 Object.assign 或 ...展开 合并对象，缺少的属性用 undefined 替换)
 * - addMissingProps 为 false 时，用于增量更新，缺少的属性不会有对应diff key，用于 lodash merge 缺少的属性是保持不变而不是删除)
 * @param {ObjectDiffCustomizer} customizer 自定义处理器 (仿照 lodash mergeWith 逻辑)
 * @returns {object} diff 结果
 */
function getObjectDiff(object, base, options, customizer) {
    if (!isObject(object) || !isObject(base)) {
        return object;
    }

    const { isDeep, addMissingProps } = (Object.assign({
        isDeep: true,
        addMissingProps: true,
    }, options || {}));

    // 剩余未访问过的 base key，即已删除的属性
    const restBaseKeys = new Set(Object.keys(base));

    // 仿照 lodash mergeWith 逻辑，支持传入自定义处理器
    const checkCustomizer = (objValue, baseValue, key) => {
        const customValue = customizer ? customizer(objValue, baseValue, key) : undefined;
        const isCustomized = typeof customValue !== 'undefined';
        return [isCustomized, customValue];
    };

    const diff = Object.entries(object).reduce((acc, [key, value]) => {
        restBaseKeys.delete(key);
        const baseValue = base[key];

        const [isCustomized, customValue] = checkCustomizer(value, baseValue, key);
        if (isCustomized) {
            acc[key] = customValue;
            return acc;
        }

        if (!isEqual(value, baseValue)) {
            acc[key] = isDeep
                ? getObjectDiff(value, baseValue, options, customizer)
                : value;
        }
        return acc;
    }, {});

    // 处理已删除的属性，用 undefined 替换
    if (addMissingProps && restBaseKeys.size > 0) {
        restBaseKeys.forEach(key => {
            const [isCustomized, customValue] = checkCustomizer(undefined, base[key], key);
            if (isCustomized) {
                diff[key] = customValue;
                return;
            }

            diff[key] = undefined;
        });
    }

    return diff;
}

module.exports = {
    API_PREFIX,
    getRandomString,
    getTmplIdFromPageId,
    logRequestError,
    getObjectDiff,
    // todo: get userId from token
    TEST_USER_ID: 'tobqp',
};
