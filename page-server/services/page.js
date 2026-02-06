/**
 * @import { ModifierCallback, PageInjectCase, RenderCallbackMap, TemplateConfig, PageConfig, MergedPageConfig, PageModifys } from '../JSDocTypes.js'
 */

const express = require('express');
const fs = require("fs");
const path = require('path');
const { isEqual } = require('lodash');

const {
    API_PREFIX,
    getRandomString,
    tmplPathResolve,
    pagePathResolve,
    TEST_USER_ID,
    PAGE_CONFIG_ROOT,
    modifyDomToHTML,
    writeFile,
    moveDir,
    logRequestError,
    isPageExists,
    getTmplConfig,
    getPageConfig,
    getMergedPageConfig,
    getModulePropDiff,
    writePageConfig,
    deletePage,
    readCustomScript,
    saveCustomScript,
    deleteCustomScript,
    getModifyLog,
    writeModifyLog,
    readdirFiles,
} = require('../utils');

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
            const { document, pageId } = options;

            const customScript = readCustomScript(pageId);
            if (!customScript) {
                return;
            }

            const scriptEl = document.createElement('script');
            scriptEl.text = wrapCustomScript(customScript);

            // 脚本放在 body 第一个 script 元素前面，保证在其它脚本执行前执行，且这里通常是在 body 页面结构之后，能保证 DOM 已经基本加载完成
            const firstBodyScript = document.querySelector('body > script');
            document.body.insertBefore(scriptEl, firstBodyScript);
        },
    ],

    // script 节点
    [
        node => node.nodeType === 1 && node.nodeName.toLowerCase() === 'script',
        (options) => {
            const { node, pageId } = options;

            const scriptEl = /** @type {HTMLScriptElement} */ (node);

            // 页面配置注入
            if (scriptEl.getAttribute('id') === 'ksjz-page-config-inject') {
                const mergedPageConfig = getMergedPageConfig(pageId);

                scriptEl.text = `
                    window.__KSJZ_PAGE_TYPE__ = 'page';
                    window.__KSJZ_PAGE_CONFIG__ = ${JSON.stringify(mergedPageConfig)};
                    (function () {
                    const thisScript = document.querySelector('#ksjz-page-config-inject');
                    thisScript && thisScript.remove();
                    })();
                `;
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
    'img': ({ element, tmplElId, pageConfig }) => {
        const { data: pageData = {} } = pageConfig;

        const imgEl = /** @type {HTMLImageElement} */ (element);
        const config = pageData[tmplElId];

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
    'txt': ({ element, tmplElId, tmplConfig, pageConfig }) => {
        const { data: tmplData = {} } = tmplConfig;
        const { data: pageData = {} } = pageConfig;

        const config = pageData[tmplElId];

        if (!config) {
            return;
        }

        const { text: pageText = '' } = config;

        const { index } = tmplData[tmplElId] || {};

        if (typeof index !== 'number' || index === -1) {
            return;
        }

        const textNode = /** @type {Text} */ (element.childNodes[index]);

        if (!textNode || !textNode.nodeValue) {
            return;
        }

        textNode.nodeValue = pageText;
    },

    // 链接
    'link': ({ element, tmplElId, pageConfig }) => {
        const { data: pageData = {} } = pageConfig;

        const linkEl = /** @type {HTMLAnchorElement} */ (element);
        const config = pageData[tmplElId];

        if (!config) {
            return;
        }

        const { href } = config;
        href && linkEl.setAttribute('href', href);
    },
}

function checkPageExist(pageId) {
    if (!isPageExists(pageId)) {
        return {
            success: false,
            message: `页面不存在: 请检查页面是否已删除 (id: ${pageId})`,
        }
    }
}

function initPageConfig(tmplId, id, name, userId) {
    const tmplConfig = getTmplConfig(tmplId) || {};

    const now = Date.now();

    /** @type {PageConfig} */
    const config = {
        id,
        name,
        tmplId,
        tmplName: tmplConfig.name,
        userId,
        createTime: now,
        updateTime: now,
        data: {},
    };

    writePageConfig(id, config);
}

/**
 * 根据修改信息保存页面配置
 * @param {string} id 页面ID
 * @param {PageModifys} modifys 页面修改 (针对 mergedConfig)
 * @returns 
 */
function savePageConfig(id, modifys) {
    /** @type {PageConfig} 页面自定义配置，modifys 最终的修改目标 */
    const config = getPageConfig(id) || {};
    const { tmplId, data = {} } = config;

    /** @type {MergedPageConfig} 合并配置，前端拿到的配置，用于比较旧配置 */
    const mergedConfig = getMergedPageConfig(id) || {};
    const { data: mergedData = {} } = mergedConfig;

    /** @type {TemplateConfig} 模板配置，用于比较出是否为自定义配置 */
    const tmplConfig = getTmplConfig(tmplId) || {};
    const { data: tmplData = {} } = tmplConfig;

    // 修改记录
    const changes = [];

    Object.entries(modifys).forEach(([moduleKey, moduleModifys]) => {
        const moduleConfig = (data[moduleKey] || {});
        const mergedModuleConfig = (mergedData[moduleKey] || {});
        const tmplModuleConfig = (tmplData[moduleKey] || {});

        Object.entries(moduleModifys).forEach(([prop, modify]) => {
            const oldValue = mergedModuleConfig[prop];
            const tmplValue = tmplModuleConfig[prop];

            const { type, value } = modify;
            /** 设置属性新值 */
            const isSetNewValue = type === 'set' && typeof value !== 'undefined' && !isEqual(value, oldValue);
            /** 移除属性 */
            const isRemoveProp = type === 'remove' && typeof oldValue !== 'undefined';

            if (isSetNewValue) {
                // 新值等于模板值，相当于恢复模板数据，移除页面自定义配置
                if (isEqual(value, tmplValue)) {
                    delete moduleConfig[prop];
                } else {
                    moduleConfig[prop] = getModulePropDiff(value, tmplValue);
                }

                changes.push({
                    pageType: 'page',
                    moduleKey,
                    prop,
                    before: oldValue,
                    after: value,
                });
            } else if (isRemoveProp) {
                // lodash merge 的配置，只能用 null 来替换掉移除的属性，用 undefined 或 直接不用字段 merge时会被忽略
                moduleConfig[prop] = null;

                changes.push({
                    pageType: 'page',
                    moduleKey,
                    prop,
                    before: oldValue,
                    after: null,
                });
            }
        })

        if (Object.keys(moduleConfig).length) {
            data[moduleKey] = moduleConfig
        } else {
            delete data[moduleKey]
        }
    });

    config.data = data;

    // 未修改不重新生成配置文件和更新日志
    if (changes.length) {
        config.updateTime = Date.now();
        writePageConfig(id, config);
        writeModifyLog(id, changes);
    }

    return changes.length > 0;
}

function renderPage(id) {
    /** @type {PageConfig} */
    const pageConfig = getPageConfig(id);

    if (!pageConfig) {
        throw new Error('未找到页面配置');
    }

    const tmplId = pageConfig.tmplId;

    /** @type {TemplateConfig} */
    const tmplConfig = getTmplConfig(tmplId);

    const { siteTmplDir } = tmplPathResolve(tmplId);
    const { pageDir, sitePageDir } = pagePathResolve(id);

    // Copy template files to page directory
    const omitFiles = ['tmpl-config.json', 'position-info.json'];
    fs.cpSync(siteTmplDir, pageDir, {
        recursive: true,
        filter: (source) => {
            const shouldOmit = omitFiles.some(file => source.endsWith(file));
            return !shouldOmit;
        },
    });

    fs.readdirSync(pageDir).forEach((file) => {
        if (!file.endsWith(".html")) {
            return;
        }

        const htmlFilePath = path.join(pageDir, file);

        const content = fs.readFileSync(htmlFilePath, "utf-8");
        // const updatedContent = content.replace(/(<img\b[^>]+data-tmpl-el-id="([^"]+)" )\bsrc="[^"]+"/g, (match, prefix, elementId) => {
        //     const imgConfig = pageConfig.data[elementId];
        //     if (imgConfig && imgConfig.src) {
        //         return `${prefix}src="${imgConfig.src}"`;
        //     }
        //     return match;
        // });

        /** @type {ModifierCallback} */
        const modifier = (node, document) => {
            const injectParams = {
                node,
                document,
                pageId: id,
                tmplConfig,
                pageConfig,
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

    // After rendering, move the page directory to the site page directory
    moveDir(pageDir, sitePageDir, false);
    console.log(`Moved rendered page to site directory: ${sitePageDir}`);
}

/**
 * @param {express.Express} app
 */
function setUpPageServices(app) {
    // curl http://localhost:8880/page-server/page/list
    app.get(`${API_PREFIX}/page/list`, (req, res) => {
        try {
            const pages = readdirFiles(PAGE_CONFIG_ROOT)
                .filter(file => {
                    return /^[0-9a-z]+\.json$/.test(file);
                })
                .map(file => {
                    const id = path.basename(file, path.extname(file));
                    return getMergedPageConfig(id, true);
                })
                .filter(config => {
                    return config && config.userId === TEST_USER_ID;
                })
                // 按修改时间倒序
                .sort((a, b) => {
                    return b.updateTime - a.updateTime;
                });

            res.status(200).json({
                success: true,
                message: '查询页面列表成功',
                data: pages,
            });
        } catch (err) {
            logRequestError(req, err);
            res.status(200).json({
                success: false,
                message: '查询页面列表出错',
                error: err.message
            });
        }
    });

    // curl http://localhost:8880/page-server/page/config\?id\=f7jbd
    app.get(`${API_PREFIX}/page/config`, (req, res) => {
        try {
            const id = req.query.id;
            if (!id) {
                return res.status(200).json({
                    success: false,
                    message: '入参校验失败: 缺少id',
                });
            }

            const existError = checkPageExist(id);
            if (existError) {
                return res.status(200).json(existError);
            }

            const config = getMergedPageConfig(id);

            res.status(200).json({
                success: true,
                message: '查询页面配置成功',
                data: config,
            });
        } catch (err) {
            logRequestError(req, err);
            res.status(200).json({
                success: false,
                message: '查询页面配置出错',
                error: err.message
            });
        }
    })

    // curl -X POST http://localhost:8880/page-server/page/new -H "Content-Type: application/json" -d '{"templateId": "rsw5x"}'
    app.post(`${API_PREFIX}/page/new`, (req, res) => {
        try {
            const { templateId: tmplId, name, id } = req.body;
            if (!tmplId) {
                return res.status(200).json({
                    success: false,
                    message: '入参校验失败: 缺少templateId',
                });
            }

            // 允许指定 id 创建 todo: 唯一性校验
            const newId = id || getRandomString();
            initPageConfig(tmplId, newId, name || newId, TEST_USER_ID);

            renderPage(newId);

            res.status(200).json({
                success: true,
                message: '页面创建成功',
                data: { id: newId },
            });
        } catch (err) {
            logRequestError(req, err);
            res.status(200).json({
                success: false,
                message: `页面创建出错`,
                error: err.message
            });
        }
    });


    // curl -X POST http://localhost:8880/page-server/page/save -H "Content-Type: application/json" -d '{"id": "f7jbd", "modifys": {"img-1u8k5": {"src": {"type": "set", "value": "https://img.freepik.com/free-vector/colorful-bird-illustration-gradient_343694-1741.jpg"}}}}'
    app.post(`${API_PREFIX}/page/save`, (req, res) => {
        try {
            const { id, modifys } = req.body;
            if (!id) {
                return res.status(200).json({
                    success: false,
                    message: '入参校验失败: 缺少id',
                });
            }
            if (!modifys || (typeof modifys === 'object' && !Object.keys(modifys).length)) {
                return res.status(200).json({
                    success: false,
                    message: '入参校验失败: 缺少modifys',
                });
            }

            const existError = checkPageExist(id);
            if (existError) {
                return res.status(200).json(existError);
            }

            // 保存页面配置
            const isChanged = savePageConfig(id, modifys);

            // 重新生成页面
            isChanged && renderPage(id);

            res.status(200).json({
                success: true,
                message: '页面保存成功',
                data: { id, isChanged },
            });
        } catch (err) {
            logRequestError(req, err);
            res.status(200).json({
                success: false,
                message: `页面保存出错`,
                error: err.message
            });
        }
    });

    // curl -X POST http://localhost:8880/page-server/page/recreate -H "Content-Type: application/json" -d '{"id": "f7jbd"}'
    app.post(`${API_PREFIX}/page/recreate`, (req, res) => {
        try {
            const { id } = req.body;
            if (!id) {
                return res.status(200).json({
                    success: false,
                    message: '入参校验失败: 缺少id',
                });
            }

            const existError = checkPageExist(id);
            if (existError) {
                return res.status(200).json(existError);
            }

            // 重新生成页面
            renderPage(id);

            res.status(200).json({
                success: true,
                message: '页面重新创建成功',
                data: { id },
            });
        } catch (err) {
            logRequestError(req, err);
            res.status(200).json({
                success: false,
                message: `页面重新创建出错`,
                error: err.message
            });
        }
    });

    // curl -X POST http://localhost:8880/page-server/page/script/save -H "Content-Type: application/json" -d '{"id": "f7jbd", "script": "console.log('\''Custom script executed'\'');"}'
    app.post(`${API_PREFIX}/page/script/save`, (req, res) => {
        try {
            const { id, script } = req.body;
            if (!id) {
                return res.status(200).json({
                    success: false,
                    message: '入参校验失败: 缺少id',
                });
            }
            if (typeof script === 'undefined') {
                return res.status(200).json({
                    success: false,
                    message: '入参校验失败: 缺少script',
                });
            }

            const existError = checkPageExist(id);
            if (existError) {
                return res.status(200).json(existError);
            }

            // 自定义脚本保存或删除
            if (script.trim()) {
                // 保存
                saveCustomScript(id, script.trim());
            } else {
                // 删除
                deleteCustomScript(id);
            }

            // 重新生成页面
            renderPage(id);

            res.status(200).json({
                success: true,
                message: '自定义脚本保存成功',
                data: { id },
            });
        } catch (err) {
            logRequestError(req, err);
            res.status(200).json({
                success: false,
                message: `自定义脚本保存出错`,
                error: err.message
            });
        }
    });

    // curl http://localhost:8880/page-server/page/script/query\?id\=f7jbd
    app.get(`${API_PREFIX}/page/script/query`, (req, res) => {
        try {
            const id = req.query.id;
            if (!id) {
                return res.status(200).json({
                    success: false,
                    message: '入参校验失败: 缺少id',
                });
            }

            const existError = checkPageExist(id);
            if (existError) {
                return res.status(200).json(existError);
            }

            const script = readCustomScript(id);

            res.status(200).json({
                success: true,
                message: '自定义脚本查询成功',
                data: {
                    id,
                    script,
                },
            });
        } catch (err) {
            logRequestError(req, err);
            res.status(200).json({
                success: false,
                message: `自定义脚本查询出错`,
                error: err.message
            });
        }
    });

    // curl http://localhost:8880/page-server/page/log\?id\=f7jbd
    app.get(`${API_PREFIX}/page/log`, (req, res) => {
        try {
            const id = req.query.id;
            if (!id) {
                return res.status(200).json({
                    success: false,
                    message: '入参校验失败: 缺少id',
                });
            }

            const existError = checkPageExist(id);
            if (existError) {
                return res.status(200).json(existError);
            }

            const logs = getModifyLog(id);

            res.status(200).json({
                success: true,
                message: '修改日志查询成功',
                data: {
                    id,
                    logs,
                },
            });
        } catch (err) {
            logRequestError(req, err);
            res.status(200).json({
                success: false,
                message: `自定义脚本查询出错`,
                error: err.message
            });
        }
    });

    // curl -X POST http://localhost:8880/page-server/page/delete -H "Content-Type: application/json" -d '{"id": "upzpz"}'
    app.post(`${API_PREFIX}/page/delete`, (req, res) => {
        try {
            const id = req.body.id;
            if (!id) {
                return res.status(200).json({
                    success: false,
                    message: '入参校验失败: 缺少id',
                });
            }

            const existError = checkPageExist(id);
            if (existError) {
                return res.status(200).json(existError);
            }

            deletePage(id);

            res.status(200).json({
                success: true,
                message: '页面删除成功',
                data: { id },
            });
        } catch (err) {
            logRequestError(req, err);
            res.status(200).json({
                success: false,
                message: `页面删除出错`,
                error: err.message
            });
        }
    });
}

module.exports = {
    setUpPageServices,
};
