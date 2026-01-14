/**
 * @import { ModifierCallback, PageInjectCase, RenderCallbackMap, TemplateConfig, PageConfig } from '../JSDocTypes.js'
 */

const express = require('express');
const fs = require("fs");
const path = require('path');
const { omit } = require('lodash');

const {
    API_PREFIX,
    getRandomString,
    tmplPathResolve,
    pagePathResolve,
    getTmplIdFromPageId,
    readFile,
    readJsonFile,
    TEST_USER_ID,
    PAGE_CONFIG_ROOT,
    modifyDomToHTML,
    writeJsonFile,
    writeFile,
    moveDir,
    logRequestError,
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

function saveCustomScript(pageId, script) {
    const { customScriptPath } = pagePathResolve(pageId);
    writeFile(customScriptPath, script);
}

function deleteCustomScript(pageId) {
    const { customScriptPath } = pagePathResolve(pageId);
    if (fs.existsSync(customScriptPath)) {
        fs.unlinkSync(customScriptPath);
    }
}

function readCustomScript(pageId) {
    const { customScriptPath } = pagePathResolve(pageId);
    return readFile(customScriptPath);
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
        node => node.nodeType === 1 && node.nodeName && node.nodeName.toLowerCase() === 'html',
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
];

/**
 * @type {RenderCallbackMap}
 * @note
 * - 元素节点 Node.ELEMENT_NODE === 1
 * - 文本节点 Node.TEXT_NODE === 3
 */
const pageConfigRenders = {
    // 图片
    'img': ({ element, tmplElId, tmplConfig, pageConfig }) => {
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

        const { index, text: tmplText = '' } = tmplData[tmplElId] || {};

        if (typeof index !== 'number' || index === -1 || !tmplText) {
            return;
        }

        const textNode = /** @type {Text} */ (element.childNodes[index]);

        if (!textNode || !textNode.nodeValue) {
            return;
        }

        // tmplText 是 trim() 后的文本，因此为保留前后空白字符，用 replace 而不是直接 pageText 赋值
        textNode.nodeValue = textNode.nodeValue.replace(
            textNode.nodeValue.trim(),
            pageText
        );
    },

    // 链接
    'link': ({ element, tmplElId, tmplConfig, pageConfig }) => {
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
    const { pageConfigPath } = pagePathResolve(pageId);
    if (!fs.existsSync(pageConfigPath)) {
        return {
            success: false,
            message: `页面不存在: 请检查页面是否已删除 (id: ${pageId})`,
        }
    }
}

/**
 * write to page config and backup old version
 */
function writePageConfig(id, config) {
    const { pageConfigPath } = pagePathResolve(id);
    writeJsonFile(pageConfigPath, config);
}

function initPageConfig(tmplId, id, name, userId) {
    const { siteTmplConfigPath } = tmplPathResolve(tmplId);
    const tmplConfig = readJsonFile(siteTmplConfigPath) || {};

    /** @type {PageConfig} */
    const config = {
        id,
        name,
        title: '',
        tmplId,
        tmplName: tmplConfig.name,
        userId,
        data: {},
    };

    writePageConfig(id, config);
}

function getModifyLog(id) {
    const { modifyLogPath } = pagePathResolve(id);
    return readJsonFile(modifyLogPath) || [];
}

/**
 * 记录修改日志
 */
function writeModifyLog(id, changes) {
    if (!changes.length) {
        return;
    }

    const logs = getModifyLog(id);
    logs.unshift({
        timestamp: Date.now(),
        changes,
    });
    const { modifyLogPath } = pagePathResolve(id);
    writeJsonFile(modifyLogPath, logs);
}

function savePageConfig(id, modifys, tmplId) {
    tmplId ||= getTmplIdFromPageId(id);

    const { siteTmplConfigPath } = tmplPathResolve(tmplId);
    /** @type {TemplateConfig} */
    const tmplConfig = readJsonFile(siteTmplConfigPath) || {};
    const { data: tmplData = {} } = tmplConfig;

    const { pageConfigPath } = pagePathResolve(id);
    /** @type {PageConfig} */
    const config = readJsonFile(pageConfigPath) || {};
    const { data = {} } = config;

    // 修改记录
    const changes = [];

    Object.entries(modifys).forEach(([elId, elModifys]) => {
        const tmplElConfig = (tmplData[elId] || {})
        const elConfig = (data[elId] || {})

        Object.entries(elModifys).forEach(([prop, modify]) => {
            const tmplValue = tmplElConfig[prop] || ''
            const oldValue = typeof elConfig[prop] === 'undefined' ? tmplValue : elConfig[prop]

            const { type, value } = modify
            if (type === 'set') {
                elConfig[prop] = value

                changes.push({
                    elId,
                    prop,
                    before: oldValue,
                    after: value,
                })
            } else if (type === 'remove') {
                delete elConfig[prop]

                changes.push({
                    elId,
                    prop,
                    before: oldValue,
                    after: tmplValue,
                })
            }
        })

        if (Object.keys(elConfig).length) {
            data[elId] = elConfig
        } else {
            delete data[elId]
        }
    });

    config.data = data;

    writePageConfig(id, config);
    writeModifyLog(id, changes);
}

function renderPage(id, tmplId) {
    tmplId ||= getTmplIdFromPageId(id);

    const { siteTmplDir, siteTmplConfigPath } = tmplPathResolve(tmplId);
    const { pageConfigPath, pageDir, sitePageDir } = pagePathResolve(id);

    // Copy template files to page directory
    fs.cpSync(siteTmplDir, pageDir, { recursive: true });

    /** @type {TemplateConfig} */
    const tmplConfig = readJsonFile(siteTmplConfigPath);

    /** @type {PageConfig} */
    const pageConfig = readJsonFile(pageConfigPath);

    if (pageConfig) {
        console.log(`Use page config ${pageConfigPath}.`);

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

            /** @type ModifierCallback */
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
    }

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
            const pages = fs
                .readdirSync(PAGE_CONFIG_ROOT)
                .map(file => {
                    const filePath = path.join(PAGE_CONFIG_ROOT, file);
                    const stats = fs.lstatSync(filePath);
                    return {
                        name: file,
                        path: filePath,
                        stats,
                    };
                })
                .filter(({ name, stats }) => {
                    return stats.isFile() && /^[0-9a-z]+\.json$/.test(name);
                })
                // 按修改时间倒序
                .sort((a, b) => {
                    return b.stats.mtime - a.stats.mtime;
                })
                .map(({ path, stats }) => {
                    const config = readJsonFile(path);
                    if (config.id === 'a9dw0') {
                        config.domain = 'fengyielec.com';
                    }
                    return {
                        ...omit(config, 'data'),
                        modified: Object.keys(config.data || {}).length > 0,
                        createTime: stats.birthtimeMs,
                        updateTime: stats.mtimeMs,
                    };
                })
                .filter(config => {
                    return config && config.userId === TEST_USER_ID;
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

            const { pageConfigPath } = pagePathResolve(id);
            const config = readJsonFile(pageConfigPath);
            if (id === 'a9dw0') {
                config.domain = 'fengyielec.com';
            }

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

            renderPage(newId, tmplId);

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
            if (!modifys) {
                return res.status(200).json({
                    success: false,
                    message: '入参校验失败: 缺少modifys',
                });
            }

            const existError = checkPageExist(id);
            if (existError) {
                return res.status(200).json(existError);
            }

            const tmplId = getTmplIdFromPageId(id);

            // 保存页面配置
            savePageConfig(id, modifys, tmplId);

            // 重新生成页面
            renderPage(id, tmplId);

            res.status(200).json({
                success: true,
                message: '页面保存成功',
                data: { id },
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

            const {
                pageConfigPath,
                deletedPageConfigPath,
                sitePageDir,
                siteDeletedPageDir,
            } = pagePathResolve(id);

            // 移动配置文件
            fs.renameSync(pageConfigPath, deletedPageConfigPath);
            // 重命名页面文件
            if (fs.existsSync(sitePageDir)) {
                fs.renameSync(sitePageDir, siteDeletedPageDir);
            }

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
