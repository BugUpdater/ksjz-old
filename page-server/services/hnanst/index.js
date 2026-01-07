/**
 * @file 河南奥尼斯特 https://cn.zzhonest.com/ 官网接口适配
 */

// /api/page-server/hnanst

const express = require('express');
const path = require('path');

const {
    API_PREFIX,
    readFile,
    readJsonFile,
} = require('../../utils');

const baseConfigPath = path.resolve(__dirname, 'baseConfig.json');
const icpPath = path.resolve(__dirname, 'icp.txt');

/**
 * set up file services
 * @param {express.Express} app
 */
function setUpHnanstServices(app) {
    app.get(`${API_PREFIX}/hnanst/thirdcode/scripts`, (req, res) => {
        res.status(200).json([]);
    });

    app.get(`${API_PREFIX}/hnanst/fwebapi/cms/baseConfig/get`, (req, res) => {
        res.status(200).json({
            status: 200,
            msg: "success",
            data: {
                status: "200",
                msg: "success",
                data: readJsonFile(baseConfigPath) || {}
            }
        });
    });

    app.post(`${API_PREFIX}/hnanst/ndesigner/api/gray`, (req, res) => {
        res.status(200).json({
            code: "404",
            msg: "file not found"
        });
    });

    app.get(`${API_PREFIX}/hnanst/nportal/fwebapi/cms/lowcode/festivalPendant/getSettings`, (req, res) => {
        res.status(200).json({
            msg: "成功",
            data: {
                settings: {
                    isOpen: true,
                    snow: {
                        isOpen: true,
                        effect: "2"
                    },
                    festival: "1",
                    showTime: [
                        1766505600000,
                        1767196799000
                    ],
                    lamp: {
                        "isOpen": true
                    },
                    location: "2",
                    window: {
                        isOpen: true,
                        custom: "",
                        effect: "3"
                    },
                    topBar: {
                        isOpen: true,
                        custom: "",
                        effect: "1"
                    },
                    couplet: {},
                    nowTime: 1767692817847
                },
                code: "200"
            },
            status: 200
        });
    });

    app.get(`${API_PREFIX}/hnanst/nportal/fwebapi/cms/staff/getStaff`, (req, res) => {
        res.status(200).json({
            status: 200,
            msg: "未查询到在线客服信息",
            data: {
                status: "1001001003",
                msg: "未查询到在线客服信息",
                data: null
            }
        });
    });

    app.get(`${API_PREFIX}/hnanst/trustedauthfile.json`, (req, res) => {
        res.status(200).json({});
    });

    app.get(`${API_PREFIX}/hnanst/icp`, (req, res) => {
        res.status(200).json({
            status: 200,
            msg: "success",
            success: true,
            data: readFile(icpPath) || ""
        });
    });

    app.get(`${API_PREFIX}/hnanst/nportal/fwebapi/cms/lowcode/crumbs/getCrumbs`, (req, res) => {
        res.status(200).json({ "msg": "success", "data": { "code": "200", "name": "食品乳化剂", "list": [] }, "status": "200" });
    });
}

module.exports = {
    setUpHnanstServices,
};
