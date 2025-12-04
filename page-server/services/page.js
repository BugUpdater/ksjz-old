const express = require('express');
const fs = require("fs");
const path = require('path');
const { omit } = require('lodash');

const { API_PREFIX, getRandomString, pathResolve, readJsonFile, TEST_USER_ID, PAGE_CONFIG_ROOT, PAGE_BACKUP_CONFIG_ROOT } = require('../utils');

function checkPageExist(pageId) {
    const { pageConfigPath } = pathResolve({ pageId });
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
function writePageConfig(pageId, config) {
    const { pageConfigPath } = pathResolve({ pageId });

    if (fs.existsSync(pageConfigPath)) {
        const backupPath = path.join(PAGE_CONFIG_ROOT, `${pageId}_bk_${Date.now()}.json`);
        fs.renameSync(pageConfigPath, backupPath);
    }
    fs.writeFileSync(pageConfigPath, JSON.stringify(config, null, 2), "utf-8");
}

function initPageConfig(tmplId, pageId, userId) {
    const { siteTmplConfigPath } = pathResolve({ tmplId, pageId });
    const tmplConfig = readJsonFile(siteTmplConfigPath) || {};
    const config = {
        id: pageId,
        tmplId,
        tmplName: tmplConfig.name,
        tmplParseId: tmplConfig.parseId,
        userId,
        data: {},
    };

    writePageConfig(pageId, config);
}

function savePageConfig(pageId, modifys) {
    // 注: 模板重复解析时保证elId不变，页面配置仍有效，这样就不需要校验 tmplParseId 是否一致
    const { pageConfigPath } = pathResolve({ pageId });
    const config = readJsonFile(pageConfigPath) || {};
    const { data = {} } = config;

    Object.entries(modifys).forEach(([elId, elModifys]) => {
        const elConfig = (data[elId] || {})

        Object.entries(elModifys).forEach(([prop, modify]) => {
            const { type } = modify
            if (type === 'set') {
                elConfig[prop] = modify.value
            } else if (type === 'remove') {
                delete elConfig[prop]
            }
        })

        if (Object.keys(elConfig).length) {
            data[elId] = elConfig
        } else {
            delete data[elId]
        }
    })

    config.data = data;

    writePageConfig(pageId, config);
}

function renderPage(id) {
    const { tmplId, siteTmplDir, siteTmplConfigPath, pageConfigPath, pageDir, sitePageDir } = pathResolve({ pageId: id });

    // Copy template files to page directory
    fs.cpSync(siteTmplDir, pageDir, { recursive: true });

    const tmplConfig = readJsonFile(siteTmplConfigPath) || {};
    const pageConfig = readJsonFile(pageConfigPath) || {};

    if (pageConfig.tmplParseId === tmplConfig.parseId) {
        console.log(`Use page config ${pageConfigPath} (tmplParseId: ${tmplConfig.parseId}).`);
        const { data: pageData = {} } = pageConfig;

        fs.readdirSync(pageDir).forEach((file) => {
            if (!file.endsWith(".html")) {
                return;
            }

            const htmlFilePath = path.join(pageDir, file);

            const content = fs.readFileSync(htmlFilePath, "utf-8");
            const updatedContent = content.replace(/(<img\b[^>]+data-tmpl-el-id="([^"]+)" )\bsrc="[^"]+"/g, (match, prefix, elementId) => {
                const imgConfig = pageData[elementId];
                if (imgConfig && imgConfig.src) {
                    return `${prefix}src="${imgConfig.src}"`;
                }
                return match;
            });

            fs.writeFileSync(htmlFilePath, updatedContent, "utf-8");

            console.log(`Rendered ${htmlFilePath}`);
        });
    } else {
        console.log(`Invalid page config for page ${id} (tmplParseId: ${tmplConfig.parseId}).Recreate...`);
        initPageConfig(tmplId, id, TEST_USER_ID);
    }

    // After rendering, move the page directory to the site page directory
    if (fs.existsSync(sitePageDir)) {
        fs.rmSync(sitePageDir, { recursive: true, force: true });
    }
    fs.renameSync(pageDir, sitePageDir);
    console.log(`Moved rendered page to site directory: ${sitePageDir}`);
}

/**
 * @param {express.Express} app
 */
function setUpPageServices(app) {
    // curl http://localhost:8888/page-server/page/list
    app.get(`${API_PREFIX}/page/list`, (req, res) => {
        try {
            const pages = fs
                .readdirSync(PAGE_CONFIG_ROOT)
                .filter(file => {
                    const isBackup = /_bk_\d+\.json$/.test(file);
                    return !isBackup;
                })
                .map(file => {
                    const filePath = path.join(PAGE_CONFIG_ROOT, file);
                    const config = readJsonFile(filePath);
                    if (config.id === 'a9dw0') {
                        config.domain = 'fengyielec.com';
                    }
                    return omit(config, 'data');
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
            res.status(500).json({
                success: false,
                message: '查询页面列表出错',
                error: err.message
            });
        }
    });

    // curl http://localhost:8888/page-server/page/config\?id\=ly37r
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

            const { pageConfigPath } = pathResolve({ pageId: id });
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
            res.status(500).json({
                success: false,
                message: '查询页面配置出错',
                error: err.message
            });
        }
    })

    // curl -X POST http://localhost:8888/page-server/page/new -H "Content-Type: application/json" -d '{"templateId": "rsw5x"}'
    app.post(`${API_PREFIX}/page/new`, (req, res) => {
        try {
            const tmplId = req.body.templateId;
            if (!tmplId) {
                return res.status(200).json({
                    success: false,
                    message: '入参校验失败: 缺少templateId',
                });
            }

            const newId = getRandomString();
            initPageConfig(tmplId, newId, TEST_USER_ID);

            renderPage(newId);

            res.status(200).json({
                success: true,
                message: '页面创建成功',
                data: { id: newId },
            });
        } catch (err) {
            res.status(500).json({
                success: false,
                message: `页面创建出错`,
                error: err.message
            });
        }
    });


    // curl -X POST http://localhost:8888/page-server/page/save -H "Content-Type: application/json" -d '{"id": "ly37r", "modifys": {"img-1u8k5": {"src": {"type": "set", "value": "https://img.freepik.com/free-vector/colorful-bird-illustration-gradient_343694-1741.jpg"}}}}'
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

            // 保存页面配置
            savePageConfig(id, modifys);

            // 重新生成页面
            renderPage(id);

            res.status(200).json({
                success: true,
                message: '页面保存成功',
                data: { id },
            });
        } catch (err) {
            res.status(500).json({
                success: false,
                message: `页面保存出错`,
                error: err.message
            });
        }
    });

    // curl -X POST http://localhost:8888/page-server/page/delete -H "Content-Type: application/json" -d '{"id": "upzpz"}'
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

            const { pageConfigPath, deletedPageConfigPath } = pathResolve({ pageId: id });
            if (fs.existsSync(pageConfigPath)) {
                fs.renameSync(pageConfigPath, deletedPageConfigPath);

                res.status(200).json({
                    success: true,
                    message: '页面删除成功',
                    data: { id },
                });
            } else {
                res.status(200).json({
                    success: true,
                    message: `未找到页面(${id})`,
                });
            }
        } catch (err) {
            res.status(500).json({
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
