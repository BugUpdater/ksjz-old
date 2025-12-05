/**
 * @import { ModifierCallback } from '../JSDocTypes.js'
 */

const express = require('express');
const fs = require("fs");
const path = require('path');
const { omit } = require('lodash');

const { API_PREFIX, pathResolve, getRandomString, readJsonFile, TMPL_SITE_ROOT, modifyDomToHTML } = require('../utils');

function parseTemplate(id, name) {
    const { originalTmplDir, tmplDir, tmplConfigPath, siteTmplDir } = pathResolve({ tmplId: id });

    if (!fs.existsSync(originalTmplDir)) {
        return {
            success: false,
            message: `未找到模板(${id})`,
            data: null,
        }
    }

    // Copy original template files to working template directory
    fs.cpSync(originalTmplDir, tmplDir, { recursive: true });

    const tmplConfig = {
        id,
        name,
        // 同个模板多次解析时，parseId 不同，用于校验用户的页面配置是否匹配当前解析后的模板
        // (每次解析模板data-tmpl-el-id都会变化，导致同样的页面配置失败)
        parseId: getRandomString(),
        data: {},
    };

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
            // 元素节点 Node.ELEMENT_NODE === 1
            if (node.nodeType === 1) {
                if (node.nodeName.toLowerCase() === 'img') {
                    const imgEl = /** @type {HTMLImageElement} */ (node);
                    const elementId = `img-${getRandomString()}`;
                    imgEl.dataset.tmplElId = elementId;
                }
            } else if (node.nodeType === 3) {
                // 文本节点 Node.TEXT_NODE === 3
                if (typeof node.nodeValue === 'string' && node.nodeValue.trim().length > 0) {
                    // node.parentElement.dataset.type = 'txt'
                }
            }
        };

        const updatedContent = modifyDomToHTML(content, modifier);

        fs.writeFileSync(htmlFilePath, updatedContent, "utf-8");

        console.log(`Parsed ${htmlFilePath}`);
    });

    fs.writeFileSync(tmplConfigPath, JSON.stringify(tmplConfig, null, 2), "utf-8");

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

// const result = parseTemplate('rsw5x', 'MyBiz');
// console.log('----> result:', result);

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

    // curl http://localhost:8888/page-server/template/list
    app.get(`${API_PREFIX}/template/list`, (req, res) => {
        try {
            const tmpls = fs
                .readdirSync(TMPL_SITE_ROOT)
                .filter(file => {
                    const filePath = path.join(TMPL_SITE_ROOT, file);
                    const isDir = fs.lstatSync(filePath).isDirectory()
                    const isBackup = /_bk_\d+$/.test(file)
                    return isDir && !isBackup
                })
                .map(id => {
                    const { siteTmplConfigPath } = pathResolve({ tmplId: id });
                    const config = readJsonFile(siteTmplConfigPath);
                    return omit(config, 'data');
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
