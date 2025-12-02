const express = require('express');
const fs = require("fs");
const path = require('path');

const { API_PREFIX, TMPL_SITE_ROOT } = require('../utils');

/**
 * @param {express.Express} app
 */
function setUpTemplateServices(app) {
    app.get(`${API_PREFIX}/template/list`, (req, res) => {
        try {
            const tmpls = fs
                .readdirSync(TMPL_SITE_ROOT)
                .filter(file => {
                    const filePath = path.join(TMPL_SITE_ROOT, file);
                    return fs.lstatSync(filePath).isDirectory()
                })
                .map(id => ({
                    id,
                }));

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
}

module.exports = {
    setUpTemplateServices,
};
