/**
 * @import { ModifierCallback, InjectCase, ModifyElType, PosInfo, InjectCallbackParams, TemplateConfig, PositionInfo } from '../JSDocTypes.js'
 */

const express = require('express');
const fs = require("fs");
const path = require('path');
const { omit, isEqualWith } = require('lodash');

const {
    API_PREFIX,
    pathResolve,
    getRandomString,
    readJsonFile,
    TMPL_SITE_ROOT,
    modifyDomToHTML,
    getNodeIndex,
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
 * @param {InjectCallbackParams} options
 * @param {string} key
 * @param {PosInfo} posInfo
 * @returns {string | null}
 */
function getExistIdByPosInfo(options, key, posInfo) {
    const { tmplConfig, existTmplConfig, existPositionInfo } = options;
    let existId = null;
    if (existTmplConfig && existPositionInfo) {
        const existPosList = existPositionInfo.data[key] || [];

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
            existId = foundByProps.id
        } else {
            // console.log('属性匹配无效 =====>', key, posInfo);
            // 2. 属性匹配无效时，用元素排序位置按顺序匹配
            const foundBySort = existPosList.find(p => p.id && !tmplConfig.data[p.id]);
            existId = foundBySort ? foundBySort.id : null;
        }
    }
    return existId;
}

/**
 * 生成位置信息
 * @note 模板重复解析时保证elId不变，页面配置仍有效，这样就不需要校验 parseId 是否一致
 * @param {InjectCallbackParams} options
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
 * @type {InjectCase[]}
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
            const url = imgEl.getAttribute('src');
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
        node => node.nodeType === 3 && typeof node.nodeValue === 'string' && node.nodeValue.trim().length > 0,
        (options) => {
            const { node, tmplConfig } = options;

            if (!node.parentElement) {
                return;
            }

            const textNode = /** @type {Text} */ (node);
            const text = textNode.nodeValue.trim();

            const txtParentEl = /** @type {HTMLElement} */ (textNode.parentElement);

            // 生成位置信息 并 复用 tmplElId
            const { id } = generatePosInfo(options, 'txt', txtParentEl, text, ['tagName', 'class']);

            // 注入 tmplElId
            injectTmplElId(txtParentEl, id);

            // 写入配置
            tmplConfig.data[id] = {
                index: getNodeIndex(textNode),
                value: text,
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

/**
 * 用于项目初期已解析过的模板补充位置信息文件 (只支持img节点)
 */
function createPosFileFromConfig(id, name) {
    const {
        originalTmplDir,
        siteTmplDir,
        siteTmplConfigPath,
        sitePositionInfoPath,
    } = pathResolve({ tmplId: id });

    if (!fs.existsSync(originalTmplDir)) {
        return {
            success: false,
            message: `未找到模板(${id})`,
            data: null,
        }
    }

    const positionInfo = {
        id,
        name,
        // parseId,
        data: {},
    };
    const existTmplConfig = readJsonFile(siteTmplConfigPath);
    if (existTmplConfig) {
        Object.entries(existTmplConfig.data).forEach(([id, props]) => {
            const list = positionInfo.data[props.src] || [];
            list.push({ id });
            positionInfo.data[props.src] = list;
        })
    }

    if (fs.existsSync(sitePositionInfoPath)) {
        const backupPath = path.join(siteTmplDir, `position-info_bk_${Date.now()}.json`);
        fs.renameSync(sitePositionInfoPath, backupPath);
    }
    fs.writeFileSync(sitePositionInfoPath, JSON.stringify(positionInfo, null, 2), "utf-8");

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
        tmplConfigPath,
        positionInfoPath,
        siteTmplDir,
        siteTmplConfigPath,
        sitePositionInfoPath,
    } = pathResolve({ tmplId: id });
    if (!fs.existsSync(originalTmplDir)) {
        return {
            success: false,
            message: `未找到模板(${id})`,
            data: null,
        }
    }

    // Copy original template files to working template directory
    fs.cpSync(originalTmplDir, tmplDir, { recursive: true });

    const parseId = getRandomString();

    /** @type {TemplateConfig} */
    const tmplConfig = {
        id,
        name,
        // 同个模板多次解析时，parseId 不同
        parseId,
        data: {},
    };

    /** @type {PositionInfo} */
    const positionInfo = {
        id,
        name,
        parseId,
        data: {},
    };

    /** 已存在的模板配置 (多次解析时) */
    const existTmplConfig = readJsonFile(siteTmplConfigPath);
    const existPositionInfo = readJsonFile(sitePositionInfoPath);

    fs.readdirSync(tmplDir).forEach((file) => {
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
        const modifier = (node) => {
            tmplElIdInjectors.forEach(([condition, injectFunc]) => {
                if (condition(node)) {
                    injectFunc({
                        node,
                        tmplConfig,
                        positionInfo,
                        existTmplConfig,
                        existPositionInfo,
                    });
                }
            });
        };

        const updatedContent = modifyDomToHTML(content, modifier);

        fs.writeFileSync(htmlFilePath, updatedContent, "utf-8");

        console.log(`Parsed ${htmlFilePath}`);
    });

    fs.writeFileSync(tmplConfigPath, JSON.stringify(tmplConfig, null, 2), "utf-8");
    fs.writeFileSync(positionInfoPath, JSON.stringify(positionInfo, null, 2), "utf-8");

    console.log(`Wrote tmpl-config.json for ${id}`);

    // 移至公共目录
    if (fs.existsSync(siteTmplDir)) {
        // fs.rmSync(siteTmplDir, { recursive: true, force: true });
        fs.renameSync(siteTmplDir, `${siteTmplDir}_bk_${Date.now()}`);
    }
    fs.renameSync(tmplDir, siteTmplDir);
    console.log(`Moved rendered template to site directory: ${siteTmplDir}`);

    return {
        success: true,
        message: '模板解析成功',
        data: { id },
    };
}

/**
 * @param {express.Express} app
 */
function setUpTemplateServices(app) {
    // curl -X POST http://localhost:8888/page-server/template/parse -H "Content-Type: application/json" -d '{"id": "rsw5x", "name": "MyBiz"}'
    app.post(`${API_PREFIX}/template/parse`, (req, res) => {
        try {
            const { id, name } = req.body;
            if (!id) {
                return res.status(200).json({
                    success: false,
                    message: '入参校验失败: 缺少id',
                });
            }

            const result = parseTemplate(id, name || id);

            res.status(200).json(result);
        } catch (err) {
            res.status(500).json({
                success: false,
                message: `模板(${id})解析出错`,
                error: err.message
            });
        }
    })

    // curl -X POST http://localhost:8888/page-server/template/_fixPosFile -H "Content-Type: application/json" -d '{"id": "rsw5x", "name": "MyBiz"}'
    app.post(`${API_PREFIX}/template/_fixPosFile`, (req, res) => {
        try {
            const { id, name } = req.body;
            if (!id) {
                return res.status(200).json({
                    success: false,
                    message: '入参校验失败: 缺少id',
                });
            }

            const result = createPosFileFromConfig(id, name || id);

            res.status(200).json(result);
        } catch (err) {
            res.status(500).json({
                success: false,
                message: `模板(${id})位置文件生成出错`,
                error: err.message
            });
        }
    })

    // curl http://localhost:8888/page-server/template/list
    app.get(`${API_PREFIX}/template/list`, (req, res) => {
        try {
            const tmpls = fs
                .readdirSync(TMPL_SITE_ROOT)
                .map(file => {
                    const filePath = path.join(TMPL_SITE_ROOT, file);
                    const stats = fs.lstatSync(filePath);
                    return {
                        name: file,
                        path: filePath,
                        stats,
                    };
                })
                .filter(({ name, stats }) => {
                    return stats.isDirectory() && /^[0-9a-z]+$/.test(name)
                })
                // 按修改时间倒序
                .sort((a, b) => {
                    return b.stats.mtime - a.stats.mtime;
                })
                .map(({ name: id, stats }) => {
                    const { siteTmplConfigPath } = pathResolve({ tmplId: id });
                    const config = readJsonFile(siteTmplConfigPath);
                    return {
                        ...omit(config, 'data'),
                        createTime: stats.birthtimeMs,
                        updateTime: stats.mtimeMs,
                    };
                });

            res.status(200).json({
                success: true,
                message: '查询模板列表成功',
                data: tmpls,
            });
        } catch (err) {
            res.status(500).json({
                success: false,
                message: '查询模板列表出错',
                error: err.message
            });
        }
    })

    // curl http://localhost:8888/page-server/template/config\?id\=rsw5x
    app.get(`${API_PREFIX}/template/config`, (req, res) => {
        try {
            const id = req.query.id;
            if (!id) {
                return res.status(200).json({
                    success: false,
                    message: '入参校验失败: 缺少id',
                });
            }

            const { siteTmplConfigPath } = pathResolve({ tmplId: id });
            const config = readJsonFile(siteTmplConfigPath);

            res.status(200).json({
                success: true,
                message: '查询模板配置成功',
                data: config,
            });
        } catch (err) {
            res.status(500).json({
                success: false,
                message: '查询模板配置出错',
                error: err.message
            });
        }
    })
}

module.exports = {
    setUpTemplateServices,
};
