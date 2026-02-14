/**
 * @import { ModifierCallback, RenderData, RenderOptions } from '../JSDocTypes'
 */

const fs = require("fs");
const path = require('path');
const { mergeWith } = require('lodash');

const { getObjectDiff } = require('./common');
const { modifyDomToHTML } = require('./dom');
const { writeFile } = require('./file');
const { readCustomScript } = require('./script');

/**
 * @param {RenderData} base
 * @param {RenderData} custom
 * @returns {RenderData}
 */
function getMergedRenderData(base, custom) {
    return mergeWith(
        base,
        custom,
        // 数组类型直接替换，不合并，防止出现多余末尾成员。如: [1, 2, 3] + [4, 5] ==> [4, 5, 3]
        (objValue, srcValue) => {
            if (Array.isArray(srcValue)) {
                return srcValue;
            }
        }
    );
}

/**
 * 对应 getMergedRenderData，反推出用于 mergeWith 的 增量配置
 * @param {RenderData} mergedValue
 * @param {RenderData} base
 * @returns {RenderData}
 */
function getRenderDataDiff(mergedValue, base) {
    // 处理顶层数组类型 -- 数组类型直接替换，按全量更新模式
    if (Array.isArray(mergedValue)) {
        return mergedValue;
    }

    return getObjectDiff(
        mergedValue,
        base,
        { addMissingProps: false },
        objValue => {
            // 处理嵌套数组类型 -- 数组类型直接替换，按全量更新模式
            if (Array.isArray(objValue)) {
                return objValue;
            }
        }
    );
}

/**
 * @param {string} script
 */
function wrapCustomScript(script) {
    return `
        (function() {
            try {
                ${script}
            } catch (error) {
                console.error('Custom script error:', error);
            }
        }());
    `;
}

/**
 * @type {PageInjectCase[]}
 * @note
 * - 元素节点 Node.ELEMENT_NODE === 1
 * - 文本节点 Node.TEXT_NODE === 3
 */
const pageInjectors = [
    // 注入自定义脚本
    [
        // 以 html 节点为条件，保证只执行一次
        // (注意判断 nodeType === 1，因为 <!DOCTYPE html> 节点 nodeName 也是 html，但 nodeType === 10 即 Node.DOCUMENT_TYPE_NODE)
        node => node.nodeType === 1 && node.nodeName.toLowerCase() === 'html',
        (options) => {
            const { pageType, tmplId, pageId, document } = options;
            const customScript = readCustomScript(pageType === 'tmpl' ? tmplId : pageId);

            const getScriptElId = (/** @type {PageType} */ type) => `ksjz-${type}-custom-script`;
            const scriptElId = getScriptElId(pageType);

            /** @type {HTMLScriptElement} */
            const existScript = document.querySelector(`#${scriptElId}`);

            if (!customScript) {
                existScript && existScript.remove();
                return;
            }

            const scriptEl = (() => {
                if (existScript) {
                    return existScript;
                }

                /** @type {HTMLScriptElement} */
                const newScriptEl = document.createElement('script');
                newScriptEl.setAttribute('id', scriptElId);

                // 普通页面类型时，确保自定义脚本 要插入到 模板的自定义脚本 的后面
                const anchorSelector = pageType === 'tmpl' ? 'body > script' : `body > script:not(#${getScriptElId('tmpl')})`;
                // 脚本放在 body 第一个 script 元素前面，保证在其它脚本执行前执行，且这里通常是在 body 页面结构之后，能保证 DOM 已经基本加载完成
                const firstBodyScript = document.querySelector(anchorSelector);
                document.body.insertBefore(newScriptEl, firstBodyScript);
                return newScriptEl;
            })();

            scriptEl.text = wrapCustomScript(customScript);
        },
    ],

    // script 节点
    [
        node => node.nodeType === 1 && node.nodeName.toLowerCase() === 'script',
        (options) => {
            const { pageType, node, tmplConfig, mergedPageConfig } = options;

            const scriptEl = /** @type {HTMLScriptElement} */ (node);

            // 页面配置注入
            const configScriptId = 'ksjz-page-config-inject';
            if (scriptEl.getAttribute('id') === configScriptId) {
                let scriptText = `\nwindow.__KSJZ_PAGE_TYPE__ = '${pageType}';\n`

                scriptText += pageType === 'tmpl'
                    ? `window.__KSJZ_TMPL_CONFIG__ = ${JSON.stringify(tmplConfig)};`
                    : `window.__KSJZ_PAGE_CONFIG__ = ${JSON.stringify(mergedPageConfig)};`;

                scriptText += `
                    (function () {
                        const thisScript = document.querySelector('#${configScriptId}');
                        thisScript && thisScript.remove();
                    })();
                `;
                scriptEl.text = scriptText;
            }
        },
    ],
];

/**
 * @type {RenderCallbackMap}
 * @note
 * - 元素节点 Node.ELEMENT_NODE === 1
 * - 文本节点 Node.TEXT_NODE === 3
 */
const pageConfigRenders = {
    // 图片
    'img': ({ element, tmplElId, renderData }) => {

        const imgEl = /** @type {HTMLImageElement} */ (element);
        const config = renderData[tmplElId];

        if (!config) {
            return;
        }

        const { src } = config;
        if (src) {
            const isLazy = !!imgEl.getAttribute('lazy');
            imgEl.setAttribute(isLazy ? 'lazy' : 'src', src);
        }
    },

    // 文本
    'txt': ({ element, tmplElId, tmplConfig, renderData }) => {
        const { data: tmplData = {} } = tmplConfig;

        const config = renderData[tmplElId];

        if (!config) {
            return;
        }

        const { text: pageText = '' } = config;

        const { index, leftSpace = '', rightSpace = '' } = tmplData[tmplElId] || {};

        if (typeof index !== 'number' || index === -1) {
            return;
        }

        const textNode = /** @type {Text} */ (element.childNodes[index]);

        if (!textNode || !textNode.nodeValue) {
            return;
        }

        textNode.nodeValue = `${leftSpace}${pageText}${rightSpace}`;
    },

    // 链接
    'link': ({ element, tmplElId, renderData }) => {
        const linkEl = /** @type {HTMLAnchorElement} */ (element);
        const config = renderData[tmplElId];

        if (!config) {
            return;
        }

        const { href } = config;
        href && linkEl.setAttribute('href', href);
    },
}

/**
 * 渲染指定目录的页面 (包括模板页面和普通页面)
 * @param {string} pageDir
 * @param {RenderOptions} options
 */
function renderPageDir(pageDir, options) {
    fs.readdirSync(pageDir).forEach((file) => {
        if (!file.endsWith(".html")) {
            return;
        }

        const htmlFilePath = path.join(pageDir, file);

        const content = fs.readFileSync(htmlFilePath, "utf-8");

        /** @type {ModifierCallback} */
        const modifier = (node, document) => {
            /** @type {PageInjectParams} */
            const injectParams = {
                ...options,
                node,
                document,
            };

            pageInjectors.forEach(([condition, injectFunc]) => {
                if (condition(node)) {
                    injectFunc(injectParams);
                }
            });

            if (node.nodeType !== 1 /* Node.ELEMENT_NODE */) {
                return;
            }

            /** @type {HTMLElement} */
            const element = node;

            const mergedId = element.dataset.tmplElId;
            if (!mergedId) {
                return;
            }

            mergedId.split(',').forEach((tmplElId) => {
                const [type] = tmplElId.split('-');
                const renderFunc = pageConfigRenders[type];
                if (renderFunc) {
                    renderFunc({
                        ...injectParams,
                        element,
                        tmplElId,
                    });
                }
            });
        };
        // NodeFilter.SHOW_ALL
        const updatedContent = modifyDomToHTML(
            content,
            modifier
            // 为支持脚本注入等功能，这里改成遍历所有节点
            // 1, // NodeFilter.SHOW_ELEMENT
            // {
            //     acceptNode: function (/** @type {HTMLElement} */ node) {
            //         return node.dataset.tmplElId
            //             ? 1 // NodeFilter.FILTER_ACCEPT
            //             // FILTER_REJECT 会把当前节点及其全部子节点都跳过，改用 FILTER_SKIP，只跳过当前节点并继续遍历子节点
            //             // : 2; // NodeFilter.FILTER_REJECT
            //             : 3; // NodeFilter.FILTER_SKIP
            //     }
            // },
        );

        writeFile(htmlFilePath, updatedContent, { backup: false });

        console.log(`Rendered ${htmlFilePath}`);
    });
}

module.exports = {
    getMergedRenderData,
    getRenderDataDiff,
    renderPageDir,
};
