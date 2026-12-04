
const express = require('express');

const {
    API_PREFIX,
    logRequestError,
    readCustomScript,
    saveCustomScript,
    deleteCustomScript,
} = require('../utils');

const { checkPageExist, renderPage } = require('./page');
const { checkTmplExist, renderTmpl } = require('./template');

/**
 * @param {express.Express} app
 */
function setUpScriptServices(app) {
    // curl -X POST http://localhost:8880/page-server/script/save -H "Content-Type: application/json" -d '{"id": "f7jbd", "script": "console.log('\''Custom script executed'\'');"}'
    app.post(`${API_PREFIX}/script/save`, async (req, res) => {
        try {
            const { id, script, pageType = 'page' } = req.body;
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

            const existError = pageType === 'tmpl' ? checkTmplExist(id) : checkPageExist(id);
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

            // 重新生成页面或模板
            if (pageType === 'tmpl') {
                await renderTmpl(id, {});
            } else {
                await renderPage(id);
            }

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

    // curl http://localhost:8880/page-server/script/query\?id\=f7jbd
    app.get(`${API_PREFIX}/script/query`, (req, res) => {
        try {
            const { id, pageType = 'page' } = req.query;
            if (!id) {
                return res.status(200).json({
                    success: false,
                    message: '入参校验失败: 缺少id',
                });
            }

            const existError = pageType === 'tmpl' ? checkTmplExist(id) : checkPageExist(id);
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
}

module.exports = {
    setUpScriptServices,
};
