/**
 * @import { TemplateConfig, PageConfig, PageModifys, RenderPageOptions } from '../JSDocTypes'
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
    moveDir,
    logRequestError,
    isPageExists,
    getTmplConfig,
    getPageConfig,
    getMergedPageConfig,
    getRenderDataDiff,
    renderPageDir,
    writePageConfig,
    deletePage,
    getModifyLog,
    writeModifyLog,
    readdirFiles,
    execScript,
    execRootScript,
    linkDomainDirToPage,
    existDomainNginxConf,
    createDomainNginxConf,
    deleteDomainNginxConf,
    createDomainCert,
    getPageByDomain,
    unbindDomain,
    appendI18nDomains,
    getDomainCertNames,
    reloadSELinux,
} = require('../utils');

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

    /** @type {PageConfig} 合并配置，前端拿到的配置，用于比较旧配置 */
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
                    moduleConfig[prop] = getRenderDataDiff(value, tmplValue);
                }

                changes.push({
                    pageType: 'page',
                    moduleKey,
                    prop,
                    before: oldValue,
                    after: value,
                });
            } else if (isRemoveProp) {
                if (typeof tmplValue !== 'undefined') {
                    // lodash merge 的配置，只能用 null 来替换掉移除的属性，用 undefined 或 直接不用字段 merge时会被忽略
                    moduleConfig[prop] = null;
                } else {
                    // 模板无对应属性时，可以直接删除
                    delete moduleConfig[prop];
                }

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

async function renderPage(id) {
    /** @type {PageConfig} */
    const pageConfig = getPageConfig(id);

    if (!pageConfig) {
        throw new Error('未找到页面配置');
    }

    const tmplId = pageConfig.tmplId;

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

    /** @type {RenderPageOptions} */
    const options = {
        pageType: 'page',
        id,
        renderData: pageConfig.data,
        mergedConfig: getMergedPageConfig(id),
    };
    renderPageDir(pageDir, options);

    // 移至公共目录
    moveDir(pageDir, sitePageDir, false);
    console.log(`Moved rendered page to site directory: ${sitePageDir}`);

    // 刷新 selinux
    await reloadSELinux();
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
                    return getPageConfig(id, { isOmitData: true });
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
    app.post(`${API_PREFIX}/page/new`, async (req, res) => {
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

            await renderPage(newId);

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
    app.post(`${API_PREFIX}/page/save`, async (req, res) => {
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
            isChanged && (await renderPage(id));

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
    app.post(`${API_PREFIX}/page/recreate`, async (req, res) => {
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
            await renderPage(id);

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

    // curl http://localhost:8880/page-server/page/domain/check\?domain\=fengyielec.com
    app.get(`${API_PREFIX}/page/domain/check`, async (req, res) => {
        const domain = req.query.domain;

        try {
            if (!domain) {
                return res.status(200).json({
                    success: false,
                    message: '入参校验失败: 缺少domain',
                });
            }

            const cnameRspList = await Promise.all(
                appendI18nDomains(domain).map(
                    dm => execScript(`dig +short ${dm} CNAME @8.8.8.8`)
                )
            );
            const isValidCNAME = cnameRspList.every(rsp => rsp.stdout.trim() === 'ksjz.store.');

            res.status(200).json({
                success: true,
                message: '检查域名调用成功',
                data: isValidCNAME,
            });
        } catch (err) {
            logRequestError(req, err);
            res.status(200).json({
                success: false,
                message: `检查域名调用出错: ${domain}`,
                error: err.message
            });
        }
    });

    // curl http://localhost:8880/page-server/page/domain/relatedPage\?domain\=fengyielec.com
    app.get(`${API_PREFIX}/page/domain/relatedPage`, async (req, res) => {
        const domain = req.query.domain;

        try {
            if (!domain) {
                return res.status(200).json({
                    success: false,
                    message: '入参校验失败: 缺少domain',
                });
            }

            const page = getPageByDomain(domain);

            res.status(200).json({
                success: true,
                message: '查询域名关联页面调用成功',
                data: page,
            });
        } catch (err) {
            logRequestError(req, err);
            res.status(200).json({
                success: false,
                message: `查询域名关联页面调用出错: ${domain}`,
                error: err.message
            });
        }
    });

    // curl -X POST http://localhost:8880/page-server/page/domain/bind -H "Content-Type: application/json" -d '{"domain": "ksjz.online", "pageId": "f7jbd"}'
    app.post(`${API_PREFIX}/page/domain/bind`, async (req, res) => {
        const { domain, pageId } = req.body;

        try {
            if (!domain) {
                return res.status(200).json({
                    success: false,
                    message: '入参校验失败: 缺少 domain',
                });
            }
            if (!pageId) {
                return res.status(200).json({
                    success: false,
                    message: '入参校验失败: 缺少 pageId',
                });
            }

            // 需要申请证书 (certbot certificates 命令输出里没有对应域名)
            const existCertNames = await getDomainCertNames();
            const needApplyCert = !existCertNames.includes(domain);

            // 需要创建 NginxConf 文件 (根据域名查找 NginxConf 文件是否存在)
            const needCreateNginxConf = !existDomainNginxConf(domain);

            // 1. 申请证书 (域名的 NginxConf 文件存在时也跳过申请，方便本地调试: 通过创建 域名的 NginxConf 文件 来模拟已存在证书的情况)
            if (needApplyCert && needCreateNginxConf) {
                const applySuccess = await createDomainCert(...appendI18nDomains(domain));
                if (!applySuccess) {
                    res.status(200).json({
                        success: false,
                        message: `绑定域名出错: ${domain} --> ${pageId}`,
                        error: '域名证书申请失败'
                    });
                    return;
                }
            }

            // 2. 不存在对应的 NginxConf 文件 —— 写入 NginxConf 文件，重载 nginx
            if (needCreateNginxConf) {
                createDomainNginxConf(domain);
                try {
                    // 先校验配置，避免坏配置导致 reload 后 nginx 异常
                    await execRootScript('nginx -t');
                    await execRootScript('systemctl reload nginx');
                } catch (error) {
                    // 校验/重载失败，回滚刚生成的 conf 文件
                    deleteDomainNginxConf(domain);
                    console.log('page/domain/bind --> nginx -t / systemctl reload nginx --> error:', error)
                    res.status(200).json({
                        success: false,
                        message: `绑定域名出错: ${domain} --> ${pageId}`,
                        error: 'nginx 配置校验或重载失败'
                    });
                    return;
                }
            }

            // 创建 域名 --> 站点页面 的软连接
            await linkDomainDirToPage(domain, pageId);

            res.status(200).json({
                success: true,
                message: '绑定域名成功',
                data: `${domain} --> ${pageId}`,
            });
        } catch (err) {
            logRequestError(req, err);
            res.status(200).json({
                success: false,
                message: `绑定域名出错: ${domain} --> ${pageId}`,
                error: err.message
            });
        }
    });

    // curl -X POST http://localhost:8880/page-server/page/domain/unbind -H "Content-Type: application/json" -d '{"domain": "ksjz.online"}'
    app.post(`${API_PREFIX}/page/domain/unbind`, async (req, res) => {
        const { domain } = req.body;

        try {
            if (!domain) {
                return res.status(200).json({
                    success: false,
                    message: '入参校验失败: 缺少 domain',
                });
            }

            await unbindDomain(domain)
            res.status(200).json({
                success: true,
                message: '解绑域名成功',
                data: domain,
            });
        } catch (err) {
            logRequestError(req, err);
            res.status(200).json({
                success: false,
                message: `解绑域名出错: ${domain}`,
                error: err.message
            });
        }
    });
}

module.exports = {
    setUpPageServices,
    checkPageExist,
    renderPage,
};
