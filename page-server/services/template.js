/**
 * @import { ModifierCallback, TemplateInjectCase, ModifyElType, PosInfo, TemplateInjectParams, TemplateConfig, PositionInfo, PageModifys, RenderData, RenderTmplOptions } from '../JSDocTypes'
 */

const express = require('express');
const fs = require("fs");
const path = require('path');
const { isEqualWith, isEqual, cloneDeep } = require('lodash');

const {
    API_PREFIX,
    tmplPathResolve,
    getRandomString,
    TMPL_SITE_ROOT,
    modifyDomToHTML,
    getNodeIndex,
    moveDir,
    writeFile,
    logRequestError,
    isTmplExists,
    getTmplConfig,
    getPositionInfo,
    writeTmplConfig,
    writePositionInfo,
    readdirDirectories,
    writeModifyLog,
    getRenderDataDiff,
    renderPageDir,
    getBackupPath,
    execScript,
} = require('../utils');

/**
 * 注入元素类型
 * @param {HTMLElement} el
 * @param {string} id
 * @returns {void}
 */
function injectTmplElId(el, id) {
    const existId = el.dataset.tmplElId;

    // 合并id
    const mergedId = existId ? `${existId},${id}` : id;
    el.dataset.tmplElId = mergedId;
}

/**
 * @param {TemplateInjectParams} options
 * @param {string} key
 * @param {PosInfo} posInfo
 * @returns {string | null}
 */
function getExistIdByPosInfo(options, key, posInfo) {
    const { existPositionInfo, tmplConfig } = options;
    if (!existPositionInfo) {
        return null;
    }

    const existPosList = existPositionInfo.data[key] || [];
    if (!existPosList.length) {
        return null;
    }

    // 1. 通过属性匹配
    const matchItems = existPosList.filter(p => isEqualWith(p, posInfo, (value, other, key) => {
        // 忽略id比较其它属性
        if (key === 'id') {
            return true;
        }
    }));

    // 通过属性匹配到多个时，用元素排序位置按顺序匹配
    const foundByProps = matchItems.find(p => p.id && !tmplConfig.data[p.id]);
    if (foundByProps && foundByProps.id) {
        return foundByProps.id
    }

    // console.log('属性匹配无效 =====>', key, posInfo);
    // 2. 属性匹配无效时，用元素排序位置按顺序匹配
    const foundBySort = existPosList.find(p => p.id && !tmplConfig.data[p.id]);
    return foundBySort ? foundBySort.id : null;
}

/**
 * 生成位置信息
 * @note 模板重复解析时保证elId不变，页面配置仍有效，这样就不需要校验 parseId 是否一致
 * @param {TemplateInjectParams} options
 * @param {ModifyElType} type
 * @param {HTMLElement} el
 * @param {string} key
 * @param {string[]} props
 * @returns {PosInfo}
 */
function generatePosInfo(options, type, el, key, props) {
    const { positionInfo } = options;

    /**
     * 位置信息元数据 (用于精确定位元素位置，以复用 tmplElId)
     * @type {PosInfo}
     */
    const posInfo = Object.fromEntries(
        props.map(
            prop => [
                prop === 'class' ? 'className' : prop,
                prop === 'tagName' ? el.tagName.toLowerCase() : el.getAttribute(prop) || '',
            ]
        )
    );

    // 复用已有id
    const existId = getExistIdByPosInfo(options, key, posInfo);
    posInfo.id = existId || `${type}-${getRandomString()}`;

    // 位置信息保存
    positionInfo.data[key] = [
        ...(positionInfo.data[key] || []),
        posInfo,
    ];

    return posInfo;
}

/**
 * @type {TemplateInjectCase[]}
 * @note
 * - 元素节点 Node.ELEMENT_NODE === 1
 * - 文本节点 Node.TEXT_NODE === 3
 */
const tmplElIdInjectors = [
    // 图片
    [
        node => node.nodeType === 1 && node.nodeName.toLowerCase() === 'img',
        (options) => {
            const { node, tmplConfig } = options;

            const imgEl = /** @type {HTMLImageElement} */ (node);
            const url = imgEl.getAttribute('lazy') || imgEl.getAttribute('src');
            if (!url) {
                return;
            }

            // 生成位置信息 并 复用 tmplElId
            const { id } = generatePosInfo(options, 'img', imgEl, url, ['class', 'alt']);

            // 注入 tmplElId
            injectTmplElId(imgEl, id);

            // 写入配置
            tmplConfig.data[id] = {
                src: url,
            };
        },
    ],

    // 文本
    [
        node => {
            const isInHead = node.parentElement && node.parentElement.closest('head');
            const isScriptText = node.parentElement && node.parentElement.tagName.toLowerCase() === 'script';
            const isTextWithContent = node.nodeType === 3 && typeof node.nodeValue === 'string' && node.nodeValue.trim().length > 0;
            return !isInHead && !isScriptText && isTextWithContent;
        },
        (options) => {
            const { node, tmplConfig } = options;

            if (!node.parentElement) {
                return;
            }

            const textNode = /** @type {Text} */ (node);
            const [, leftSpace, text, rightSpace] = /^(\s*)([\s\S]+?)(\s*)$/.exec(textNode.nodeValue) || [];

            const txtParentEl = /** @type {HTMLElement} */ (textNode.parentElement);

            // 生成位置信息 并 复用 tmplElId
            const { id } = generatePosInfo(options, 'txt', txtParentEl, text, ['tagName', 'class']);

            // 注入 tmplElId
            injectTmplElId(txtParentEl, id);

            // 写入配置
            tmplConfig.data[id] = {
                index: getNodeIndex(textNode),
                text,
                // undefined 时转 json 刚好过滤掉
                leftSpace: leftSpace || undefined,
                rightSpace: rightSpace || undefined,
            };
        },
    ],

    // 链接
    [
        node => node.nodeType === 1 && node.nodeName.toLowerCase() === 'a',
        (options) => {
            const { node, tmplConfig } = options;

            const linkEl = /** @type {HTMLAnchorElement} */ (node);
            const url = linkEl.getAttribute('href');

            // 忽略 空链接 和 相对路径
            if (!url || !url.startsWith('http')) {
                return;
            }

            // 生成位置信息 并 复用 tmplElId
            const { id } = generatePosInfo(options, 'link', linkEl, url, ['class']);

            // 注入 tmplElId
            injectTmplElId(linkEl, id);

            // 写入配置
            tmplConfig.data[id] = {
                href: url,
            };
        },
    ],
];

function checkTmplExist(id, isOriginal = false) {
    if (!isTmplExists(id, isOriginal)) {
        return {
            success: false,
            message: `模板不存在: 请检查模板是否已删除 (id: ${id})`,
        }
    }
}

/**
 * 用于项目初期已解析过的模板补充位置信息文件 (只支持img节点)
 */
function createPosFileFromConfig(id, name) {
    const positionInfo = {
        id,
        name,
        // parseId,
        data: {},
    };
    const existTmplConfig = getTmplConfig(id);
    if (existTmplConfig) {
        Object.entries(existTmplConfig.data).forEach(([id, props]) => {
            const list = positionInfo.data[props.src] || [];
            list.push({ id });
            positionInfo.data[props.src] = list;
        })
    }

    writePositionInfo(id, positionInfo, false);

    return {
        success: true,
        message: '位置文件生成成功',
        data: { id },
    };
}

function parseTemplate(id, name) {
    const {
        originalTmplDir,
        tmplDir,
        siteTmplDir,
    } = tmplPathResolve(id);

    // Copy original template files to working template directory
    fs.cpSync(originalTmplDir, tmplDir, { recursive: true });

    const parseId = getRandomString();
    const now = Date.now();

    /** @type {TemplateConfig} */
    const tmplConfig = {
        id,
        name,
        // 同个模板多次解析时，parseId 不同
        parseId,
        createTime: now,
        updateTime: now,
        data: {},
    };

    /** @type {PositionInfo} */
    const positionInfo = {
        id,
        name,
        parseId,
        data: {},
    };

    /** 可复用的已存在位置信息配置 (多次解析时) */
    const existPositionInfo = getPositionInfo(id);

    fs.readdirSync(tmplDir, { recursive: true }).forEach((file) => {
        if (!file.endsWith(".html")) {
            return;
        }

        const htmlFilePath = path.join(tmplDir, file);

        const content = fs.readFileSync(htmlFilePath, "utf-8");

        // const updatedContent = content.replace(/(<img\b[^>]+)(\bsrc="([^"]+)")/g, (match, prefix, srcProp, url) => {
        //     const elementId = `img-${getRandomString()}`;
        //     tmplConfig.data[elementId] = {
        //         type: "image",
        //         src: url,
        //     };
        //     return `${prefix}data-tmpl-el-id="${elementId}" ${srcProp}`;
        // });

        /** @type ModifierCallback */
        const modifier = (node, document) => {
            tmplElIdInjectors.forEach(([condition, injectFunc]) => {
                if (condition(node)) {
                    injectFunc({
                        node,
                        document,
                        tmplConfig,
                        positionInfo,
                        existPositionInfo,
                    });
                }
            });
        };

        const updatedContent = modifyDomToHTML(content, modifier);

        writeFile(htmlFilePath, updatedContent, { backup: false });

        console.log(`Parsed ${htmlFilePath}`);
    });

    writeTmplConfig(id, tmplConfig);
    writePositionInfo(id, positionInfo);

    console.log(`Wrote tmpl-config.json for ${id}`);

    // 移至公共目录
    moveDir(tmplDir, siteTmplDir);
    console.log(`Moved parsed template to site directory: ${siteTmplDir}`);

    return {
        success: true,
        message: '模板解析成功',
        data: { id },
    };
}

/**
 * 更新位置信息
 * @param {PositionInfo | null} info
 * @param {'set' | 'remove'} type
 * @param {string} moduleKey
 * @param {string} prop
 * @param {any} oldValue
 * @param {any} newValue
 */
function updatePositionInfo(info, type, moduleKey, prop, oldValue, newValue) {
    let modified = false;

    if (!info) {
        return modified;
    }

    // 图片
    const isUpdateImgSrc = moduleKey.startsWith('img-') && prop === 'src';
    // 文本
    const isUpdateTxtContent = moduleKey.startsWith('txt-') && prop === 'text';
    // 链接
    const isUpdateLinkHref = moduleKey.startsWith('link-') && prop === 'href';

    if (!isUpdateImgSrc && !isUpdateTxtContent && !isUpdateLinkHref) {
        return modified;
    }

    const { data = {} } = info;

    if (type === 'set' || type === 'remove') {
        // 删除旧位置
        const posList = data[oldValue] || [];
        const index = posList.findIndex(pos => pos.id === moduleKey);
        if (index !== -1) {
            const [pos] = posList.splice(index, 1);
            if (!posList.length) {
                delete data[oldValue];
            }

            modified = true;

            if (type === 'remove') {
                return;
            }

            // 新位置保存
            data[newValue] = [
                ...(data[newValue] || []),
                pos,
            ];
        }
    }

    info.data = data;
    return modified;
}

/**
 * 修改模板前先备份整个模板目录，这样后续的配置文件修改可以直接覆盖不备份
 * @param {string} id 模板ID
 */
function backTmpl(id) {
    const { siteTmplDir } = tmplPathResolve(id);
    fs.cpSync(siteTmplDir, getBackupPath(siteTmplDir), { recursive: true });
}

/**
 * 根据修改信息保存模板配置
 * @param {string} id 模板ID
 * @param {PageModifys} modifys 模板修改 (针对 tmplConfig)
 * @returns 
 */
function saveTmplConfig(id, modifys) {
    backTmpl(id);

    /** @type {TemplateConfig} 模板配置 */
    const tmplConfig = getTmplConfig(id) || {};
    const { data = {} } = tmplConfig;
    /** @type {RenderData} */
    const oldData = cloneDeep(data);

    const positionInfo = getPositionInfo(id);
    let posModified = false;

    // 修改记录
    const changes = [];

    Object.entries(modifys).forEach(([moduleKey, moduleModifys]) => {
        const moduleConfig = (data[moduleKey] || {});

        Object.entries(moduleModifys).forEach(([prop, modify]) => {
            const oldValue = moduleConfig[prop];

            const { type, value } = modify;
            /** 设置属性新值 */
            const isSetNewValue = type === 'set' && typeof value !== 'undefined' && !isEqual(value, oldValue);
            /** 移除属性 */
            const isRemoveProp = type === 'remove' && typeof oldValue !== 'undefined';

            if (isSetNewValue) {
                if (value === null) {
                    // 模板设置null的属性直接移除，避免数据冗余
                    delete moduleConfig[prop];
                    posModified ||= updatePositionInfo(positionInfo, 'remove', moduleKey, prop, oldValue);
                } else {
                    moduleConfig[prop] = value;
                    posModified ||= updatePositionInfo(positionInfo, 'set', moduleKey, prop, oldValue, value);
                }

                changes.push({
                    pageType: 'tmpl',
                    moduleKey,
                    prop,
                    before: oldValue,
                    after: value,
                });
            } else if (isRemoveProp) {
                delete moduleConfig[prop];
                posModified ||= updatePositionInfo(positionInfo, 'remove', moduleKey, prop, oldValue);

                changes.push({
                    pageType: 'tmpl',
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

    tmplConfig.data = data;

    const tmplDataDiff = getRenderDataDiff(data, oldData);

    // 未修改不重新生成配置文件和更新日志
    if (changes.length) {
        tmplConfig.updateTime = Date.now();
        writeTmplConfig(id, tmplConfig, false);
        writeModifyLog(id, changes);
    }

    posModified && writePositionInfo(id, positionInfo, false);

    return { isChanged: changes.length > 0, tmplDataDiff };
}

/**
 * @param {string} id
 * @param {RenderData} [tmplDataDiff] 渲染数据增量，修改模板配置时传入diff可更高效更新模板。不传默认全量配置扫描
 */
async function renderTmpl(id, tmplDataDiff) {
    /** @type {TemplateConfig} 模板配置 */
    const tmplConfig = getTmplConfig(id);

    if (!tmplConfig) {
        throw new Error('未找到模板配置');
    }

    const {
        siteTmplDir,
        tmplDir,
    } = tmplPathResolve(id);

    fs.cpSync(siteTmplDir, tmplDir, { recursive: true });

    /** @type {RenderTmplOptions} */
    const options = {
        pageType: 'tmpl',
        id,
        renderData: tmplDataDiff || tmplConfig.data,
        mergedConfig: tmplConfig,
    };
    renderPageDir(tmplDir, options);

    // 移至公共目录
    moveDir(tmplDir, siteTmplDir, false);
    console.log(`Moved rendered page to site directory: ${siteTmplDir}`);

    // 刷新 selinux
    await execScript('restorecon -R /sites');
}

/**
 * @param {express.Express} app
 */
function setUpTemplateServices(app) {
    // curl -X POST http://localhost:8880/page-server/template/parse -H "Content-Type: application/json" -d '{"id": "rsw5x", "name": "MyBiz"}'
    app.post(`${API_PREFIX}/template/parse`, (req, res) => {
        try {
            const { id, name } = req.body;
            if (!id) {
                return res.status(200).json({
                    success: false,
                    message: '入参校验失败: 缺少id',
                });
            }

            const existError = checkTmplExist(id, true);
            if (existError) {
                return res.status(200).json(existError);
            }

            const result = parseTemplate(id, name || id);

            res.status(200).json(result);
        } catch (err) {
            logRequestError(req, err);
            res.status(200).json({
                success: false,
                message: `模板(${id})解析出错`,
                error: err.message
            });
        }
    })

    // curl -X POST http://localhost:8880/page-server/template/_fixPosFile -H "Content-Type: application/json" -d '{"id": "rsw5x", "name": "MyBiz"}'
    app.post(`${API_PREFIX}/template/_fixPosFile`, (req, res) => {
        try {
            const { id, name } = req.body;
            if (!id) {
                return res.status(200).json({
                    success: false,
                    message: '入参校验失败: 缺少id',
                });
            }

            const existError = checkTmplExist(id, true);
            if (existError) {
                return res.status(200).json(existError);
            }

            const result = createPosFileFromConfig(id, name || id);

            res.status(200).json(result);
        } catch (err) {
            logRequestError(req, err);
            res.status(200).json({
                success: false,
                message: `模板(${id})位置文件生成出错`,
                error: err.message
            });
        }
    })

    // curl http://localhost:8880/page-server/template/list
    app.get(`${API_PREFIX}/template/list`, (req, res) => {
        try {
            const tmpls = readdirDirectories(TMPL_SITE_ROOT)
                .filter(file => {
                    return /^[0-9a-z]+$/.test(file);
                })
                .map(id => {
                    return getTmplConfig(id, true);
                })
                // 按修改时间倒序
                .sort((a, b) => {
                    return b.updateTime - a.updateTime;
                });

            res.status(200).json({
                success: true,
                message: '查询模板列表成功',
                data: tmpls,
            });
        } catch (err) {
            logRequestError(req, err);
            res.status(200).json({
                success: false,
                message: '查询模板列表出错',
                error: err.message
            });
        }
    })

    // curl http://localhost:8880/page-server/template/config\?id\=rsw5x
    app.get(`${API_PREFIX}/template/config`, (req, res) => {
        try {
            const id = req.query.id;
            if (!id) {
                return res.status(200).json({
                    success: false,
                    message: '入参校验失败: 缺少id',
                });
            }

            const config = getTmplConfig(id);

            res.status(200).json({
                success: true,
                message: '查询模板配置成功',
                data: config,
            });
        } catch (err) {
            logRequestError(req, err);
            res.status(200).json({
                success: false,
                message: '查询模板配置出错',
                error: err.message
            });
        }
    })

    // curl -X POST http://localhost:8880/page-server/template/save -H "Content-Type: application/json" -d '{"id": "rsw5x", "modifys": {"img-1u8k5": {"src": {"type": "set", "value": "https://img.freepik.com/free-vector/colorful-bird-illustration-gradient_343694-1741.jpg"}}}}'
    app.post(`${API_PREFIX}/template/save`, async (req, res) => {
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

            const existError = checkTmplExist(id);
            if (existError) {
                return res.status(200).json(existError);
            }

            // 保存模板配置
            const { isChanged, tmplDataDiff } = saveTmplConfig(id, modifys);

            // 重新生成模板
            isChanged && (await renderTmpl(id, tmplDataDiff));

            res.status(200).json({
                success: true,
                message: '模板保存成功',
                data: { id, isChanged },
            });
        } catch (err) {
            logRequestError(req, err);
            res.status(200).json({
                success: false,
                message: `模板保存出错`,
                error: err.message
            });
        }
    });

    // curl -X POST http://localhost:8880/page-server/template/recreate -H "Content-Type: application/json" -d '{"id": "rsw5x"}'
    app.post(`${API_PREFIX}/template/recreate`, async (req, res) => {
        try {
            const { id } = req.body;
            if (!id) {
                return res.status(200).json({
                    success: false,
                    message: '入参校验失败: 缺少id',
                });
            }

            const existError = checkTmplExist(id);
            if (existError) {
                return res.status(200).json(existError);
            }

            backTmpl(id);

            // 重新生成模板
            // (重新生成时，不传 tmplDataDiff 按全量配置生成，因为配置文件可能跟模板不匹配，比如 手动修改配置未经过save接口渲染 或 save接口异常未渲染成功)
            await renderTmpl(id);

            res.status(200).json({
                success: true,
                message: '模板重新创建成功',
                data: { id },
            });
        } catch (err) {
            logRequestError(req, err);
            res.status(200).json({
                success: false,
                message: `模板重新创建出错`,
                error: err.message
            });
        }
    });
}

module.exports = {
    setUpTemplateServices,
    checkTmplExist,
    renderTmpl,
};
