const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');

const { API_PREFIX, UPLOAD_ROOT, TEST_USER_ID } = require('../utils');

// 文件上传服务测试 ================================
// # Single file
// curl -X POST -F "file=@/path/to/your/file.jpg" http://localhost:8888/page-server/file/upload
// # Multiple files
// curl -X POST -F "files=@file1.jpg" -F "files=@file2.pdf" http://localhost:8888/page-server/file/upload-multiple
// 文件上传服务测试 ================================

// Create uploads directory if it doesn't exist
if (!fs.existsSync(UPLOAD_ROOT)) {
    fs.mkdirSync(UPLOAD_ROOT, { recursive: true });
}

const createUserUploadDir = (userId) => {
    const uploadDir = path.join(UPLOAD_ROOT, 'page', userId);
    if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
    }
    return uploadDir
}

const getPublicUrl = (serverPath) => {
    const publicPath = path.relative(UPLOAD_ROOT, serverPath)
    return `http://cdn.ksjz.store/${publicPath}`
}

// Configure multer storage
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const userId = TEST_USER_ID;
        const uploadDir = createUserUploadDir(userId)
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        // Generate unique filename: timestamp-originalname
        const uniqueName = `${Date.now()}-${file.originalname}`;
        cb(null, uniqueName);
    }
});

// File filter to validate file types
const fileFilter = (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|pdf|doc|docx/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (extname && mimetype) {
        cb(null, true);
    } else {
        cb(new Error('无效的文件类型'));
    }
};

// Configure multer upload
const upload = multer({
    storage: storage,
    limits: {
        fileSize: 5 * 1024 * 1024 // 5MB limit
    },
    fileFilter: fileFilter
});

/**
 * set up file services
 * @param {express.Express} app
 */
function setUpFileServices(app) {
    // Single file upload endpoint
    app.post(`${API_PREFIX}/file/upload`, upload.single('file'), (req, res) => {
        try {
            if (!req.file) {
                return res.status(400).json({
                    success: false,
                    message: '没有文件数据'
                });
            }

            res.status(200).json({
                success: true,
                message: '文件上传成功',
                data: {
                    filename: req.file.filename,
                    originalname: req.file.originalname,
                    mimetype: req.file.mimetype,
                    size: req.file.size,
                    // req.file.path 是 服务器路径，避免暴露
                    // path: req.file.path,
                    url: getPublicUrl(req.file.path),
                }
            });
        } catch (err) {
            res.status(500).json({
                success: false,
                message: '文件上传出错',
                error: err.message
            });
        }
    });

    // Multiple files upload endpoint
    app.post(`${API_PREFIX}/file/upload-multiple`, upload.array('files', 10), (req, res) => {
        try {
            if (!req.files || req.files.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: '没有文件数据'
                });
            }

            const filesInfo = req.files.map(file => ({
                filename: file.filename,
                originalname: file.originalname,
                mimetype: file.mimetype,
                size: file.size,
                // file.path 是 服务器路径，避免暴露
                // path: file.path,
                url: getPublicUrl(file.path),
            }));

            res.status(200).json({
                success: true,
                message: `${req.files.length} 个文件成功上传`,
                data: filesInfo
            });
        } catch (err) {
            res.status(500).json({
                success: false,
                message: '文件上传出错',
                error: err.message
            });
        }
    });

    // Error handling middleware
    app.use((err, req, res, next) => {
        if (err instanceof multer.MulterError) {
            if (err.code === 'LIMIT_FILE_SIZE') {
                return res.status(400).json({
                    success: false,
                    message: '文件大小超过 5MB 限制'
                });
            }
            return res.status(400).json({
                success: false,
                message: err.message
            });
        }
    });
}

module.exports = {
    setUpFileServices,
};
