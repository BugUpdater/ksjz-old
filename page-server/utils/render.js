/**
 * @import { ModifierCallback, RenderData, RenderOptions, PageInjectCase, RenderCallbackMap } from '../JSDocTypes'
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
 * 移动端图片配置属性
 * 页面运行时根据该属性在移动端视口下切换图片，未配置时移动端与 PC 端使用同一张图片
 */
const MOBILE_IMG_SRC_ATTR = 'data-ksjz-mobile-src';
/** 移动端图片运行时脚本 id */
const MOBILE_IMG_RUNTIME_SCRIPT_ID = 'ksjz-mobile-img-runtime';

/**
 * 移动端图片运行时脚本
 * - 移动端视口（宽度 <= 768px）时，使用 img[data-ksjz-mobile-src] 的值替换图片地址
 * - 未配置移动端图片时，保持 PC 端图片
 * - 监听属性变化，支持编辑页通过 postMessage 实时预览
 */
function getMobileImgRuntimeScript() {
    return `
(function () {
    var MOBILE_SRC_ATTR = '${MOBILE_IMG_SRC_ATTR}';
    var mql = window.matchMedia ? window.matchMedia('(max-width: 768px)') : null;
    // 图片的 PC 端地址，移动端切换后用于恢复
    var pcSrcMap = new WeakMap();
    // 脚本自身设置的图片地址，用于区分外部（如编辑页）修改
    var selfSrcMap = new WeakMap();

    function isMobile() {
        return !!(mql && mql.matches);
    }

    function getMobileSrc(img) {
        return img.getAttribute(MOBILE_SRC_ATTR) || '';
    }

    function setSrc(img, src) {
        if (!src || img.getAttribute('src') === src) {
            return;
        }
        selfSrcMap.set(img, src);
        img.setAttribute('src', src);
    }

    function restorePcSrc(img) {
        var pcSrc = pcSrcMap.get(img);
        if (pcSrc) {
            setSrc(img, pcSrc);
        }
        pcSrcMap.delete(img);
    }

    function apply(img) {
        var mobileSrc = getMobileSrc(img);
        if (!mobileSrc) {
            restorePcSrc(img);
            return;
        }
        if (isMobile()) {
            if (!pcSrcMap.has(img)) {
                pcSrcMap.set(img, img.getAttribute('src') || '');
            }
            setSrc(img, mobileSrc);
        } else {
            restorePcSrc(img);
        }
    }

    function applyAll(root) {
        var scope = root && root.querySelectorAll ? root : document;
        if (scope.nodeType === 1 && scope.tagName === 'IMG' && scope.hasAttribute(MOBILE_SRC_ATTR)) {
            apply(scope);
        }
        var imgs = scope.querySelectorAll('img[' + MOBILE_SRC_ATTR + ']');
        Array.prototype.forEach.call(imgs, apply);
    }

    function handleViewportChange() {
        applyAll(document);
    }

    function observe() {
        if (!window.MutationObserver) {
            return;
        }
        var observer = new MutationObserver(function (mutations) {
            mutations.forEach(function (mutation) {
                if (mutation.type === 'childList') {
                    Array.prototype.forEach.call(mutation.addedNodes, function (node) {
                        node.nodeType === 1 && applyAll(node);
                    });
                    return;
                }

                var target = mutation.target;
                if (target.nodeType !== 1 || target.tagName !== 'IMG') {
                    return;
                }

                // 移动端图片属性被移除时，恢复 PC 端图片
                if (!target.hasAttribute(MOBILE_SRC_ATTR)) {
                    restorePcSrc(target);
                    return;
                }

                if (mutation.attributeName === 'src') {
                    var currentSrc = target.getAttribute('src') || '';
                    if (selfSrcMap.get(target) === currentSrc) {
                        selfSrcMap.delete(target);
                    } else {
                        var mobileSrc = getMobileSrc(target);
                        // 外部更新了 PC 端图片（如编辑页实时预览），记录新的 PC 端地址
                        if (currentSrc && mobileSrc && currentSrc !== mobileSrc) {
                            pcSrcMap.set(target, currentSrc);
                        }
                    }
                }

                apply(target);
            });
        });
        observer.observe(document.documentElement, {
            subtree: true,
            childList: true,
            attributes: true,
            attributeFilter: ['src', MOBILE_SRC_ATTR],
        });
    }

    if (mql) {
        if (mql.addEventListener) {
            mql.addEventListener('change', handleViewportChange);
        } else if (mql.addListener) {
            mql.addListener(handleViewportChange);
        }
    }
    window.addEventListener('resize', handleViewportChange);

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () {
            applyAll(document);
            observe();
        });
    } else {
        applyAll(document);
        observe();
    }
})();
`;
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
            const { pageType, id, document } = options;
            const customScript = readCustomScript(id);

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

    // 注入移动端图片运行时
    [
        // 以 html 节点为条件，保证只执行一次
        node => node.nodeType === 1 && node.nodeName.toLowerCase() === 'html',
        (options) => {
            const { document } = options;

            /** @type {HTMLScriptElement} */
            const existScript = document.querySelector(`#${MOBILE_IMG_RUNTIME_SCRIPT_ID}`);
            const scriptEl = existScript || document.createElement('script');

            if (!existScript) {
                scriptEl.setAttribute('id', MOBILE_IMG_RUNTIME_SCRIPT_ID);
                document.head.appendChild(scriptEl);
            }

            scriptEl.text = getMobileImgRuntimeScript();
        },
    ],

    // script 节点
    [
        node => node.nodeType === 1 && node.nodeName.toLowerCase() === 'script',
        (options) => {
            const { pageType, node, mergedConfig } = options;

            const scriptEl = /** @type {HTMLScriptElement} */ (node);

            // 页面配置注入
            const configScriptId = 'ksjz-page-config-inject';
            if (scriptEl.getAttribute('id') === configScriptId) {
                let scriptText = `\nwindow.__KSJZ_PAGE_TYPE__ = '${pageType}';\n`

                scriptText += `window.__KSJZ_${pageType.toUpperCase()}_CONFIG__ = ${JSON.stringify(mergedConfig)};`;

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

        const { src, mobileSrc } = config;
        if (src) {
            const isLazy = !!imgEl.getAttribute('lazy');
            imgEl.setAttribute(isLazy ? 'lazy' : 'src', src);
        }

        // 移动端图片：未配置时移除属性，移动端与 PC 端使用同一张图片
        if (mobileSrc) {
            imgEl.setAttribute(MOBILE_IMG_SRC_ATTR, mobileSrc);
        } else {
            imgEl.removeAttribute(MOBILE_IMG_SRC_ATTR);
        }
    },

    // 文本
    'txt': ({ element, tmplElId, mergedConfig, renderData }) => {
        const config = renderData[tmplElId];

        if (!config) {
            return;
        }

        const { text: pageText = '' } = config;

        const { index, leftSpace = '', rightSpace = '' } = mergedConfig.data[tmplElId] || {};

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
