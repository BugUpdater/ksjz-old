/**
 * @import { ModifierCallback } from '../JSDocTypes.js'
 */

const { JSDOM } = require('jsdom');

/**
 * 从 html字符串获取全部 文本节点
 * @param {string} htmlString
 * @returns {Node[]}
 */
function getTextNodesFromHTML(htmlString) {
    const jsDom = new JSDOM(htmlString);
    const { document } = jsDom.window;

    const walker = document.createTreeWalker(
        document.body,
        4, // NodeFilter.SHOW_TEXT
        {
            acceptNode: function (node) {
                return typeof node.nodeValue === 'string'
                    && node.nodeValue.trim().length > 0
                    ? 1 // NodeFilter.FILTER_ACCEPT
                    : 2; // NodeFilter.FILTER_REJECT;
            }
        },
    );

    const textNodes = [];
    let node;
    while (node = walker.nextNode()) {
        textNodes.push(node);
    }

    return textNodes;
}

/**
 * 用jsdom解析html字符串，并通过dom操作修改，最终重新生成html字符串
 * @note Node类型操作参考: https://developer.mozilla.org/zh-CN/docs/Web/API/Node
 * @param {string} htmlString 
 * @param {ModifierCallback} modifier
 * @param {number} [whatToShow] createTreeWalker 第2个参数
 * @param {NodeFilter} [filter] createTreeWalker 第3个参数
 * @returns {string}
 */
function modifyDomToHTML(htmlString, modifier, whatToShow, filter) {
    const jsDom = new JSDOM(htmlString);
    const { document } = jsDom.window;

    const walker = document.createTreeWalker(
        document.documentElement,
        whatToShow,
        filter,
    );

    let node;
    while (node = walker.nextNode()) {
        modifier && modifier(node, document);
    }

    return jsDom.serialize();
}


/**
 * @param {Node} node
 * @returns {number} Index of node, or -1 if not found
 */
function getNodeIndex(node) {
    if (!node.parentNode) return -1;
    return Array.from(node.parentNode.childNodes).indexOf(node);
}

module.exports = {
    getTextNodesFromHTML,
    modifyDomToHTML,
    getNodeIndex,
};
