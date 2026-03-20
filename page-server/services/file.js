const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');

const {
    API_PREFIX,
    UPLOAD_ROOT,
    TEST_USER_ID,
    mkdirIfNotExist,
    mbToBytes,
    formatBytes,
    // convertToUtf8,
} = require('../utils');

// Define file size limits by type (in bytes)
const FILE_SIZE_LIMITS = {
    image: mbToBytes(5),      // 5MB for images
    video: mbToBytes(20),    // 20MB for videos
    document: mbToBytes(10),  // 10MB for documents
    default: mbToBytes(5)     // 5MB default
};

// File type configurations
const FILE_TYPES = {
    image: {
        extensions: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg'],
        mimetypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/bmp', 'image/svg+xml'],
        maxSize: FILE_SIZE_LIMITS.image
    },
    video: {
        extensions: ['mp4', 'avi', 'mov', 'wmv', 'flv', 'mkv', 'webm', 'm4v', 'rmvb'],
        mimetypes: ['video/mp4', 'video/x-msvideo', 'video/quicktime', 'video/x-ms-wmv',
            'video/x-flv', 'video/x-matroska', 'video/webm', 'video/x-m4v', 'application/vnd.rn-realmedia-vbr'],
        maxSize: FILE_SIZE_LIMITS.video
    },
    document: {
        extensions: ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt'],
        mimetypes: ['application/pdf', 'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/vnd.ms-excel',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'application/vnd.ms-powerpoint',
            'application/vnd.openxmlformats-officedocument.presentationml.presentation',
            'text/plain',
        ],
        maxSize: FILE_SIZE_LIMITS.document
    }
};

const INVALID_TYPE_TIPS = `无效的文件类型。 允许的类型: 图片 (${FILE_TYPES.image.extensions.join(', ')}), 视频 (${FILE_TYPES.video.extensions.join(', ')}), 文档 (${FILE_TYPES.document.extensions.join(', ')})`;
const INVALID_API_PARAMS_TYPE_TIPS = `无效的接口路径文件类型。 /file/upload/:type 中允许的type值: ${Object.keys(FILE_TYPES).join(', ')}`;

// Helper function to determine file type category
function getFileCategory(mimetype, filename) {
    const ext = path.extname(filename).toLowerCase().substring(1);

    for (const [category, config] of Object.entries(FILE_TYPES)) {
        // if (config.mimetypes.includes(mimetype) || config.extensions.includes(ext)) {
        if (config.mimetypes.includes(mimetype)) {
            return category;
        }
    }

    return null;
}

// Helper function to get max size for file
function getMaxSize(file) {
    const category = file.category || getFileCategory(file.mimetype, file.originalname);
    return category ? FILE_TYPES[category].maxSize : FILE_SIZE_LIMITS.default;
}

const getUploadDir = (req) => {
    // todo: 从 req 的 token 中 解析出 userId
    const pageId = new URL(req.headers.referer).searchParams.get('id');
    const userId = pageId === 'f7jbd' ? 'test' : TEST_USER_ID;
    const uploadDir = path.join(UPLOAD_ROOT, 'page', userId);
    mkdirIfNotExist(uploadDir);
    return uploadDir
}

const getPublicUrl = (serverPath) => {
    const publicPath = path.relative(UPLOAD_ROOT, serverPath);
    return `https://cdn.ksjz.store/${publicPath}`;
}

/**
 * @param {string} originalname
 */
const getUniqueName = (originalname) => {
    return `${Date.now()}-${originalname.replace(/\s/g, '_')}`;
}

/**
 * @param {string} uniqueName
 */
const getOriginalname = (uniqueName) => {
    return uniqueName.slice(uniqueName.indexOf('-') + 1);
}

// Configure multer storage
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = getUploadDir(req);
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueName = getUniqueName(file.originalname);
        cb(null, uniqueName);
    }
});

// Custom file filter with type validation
const fileFilter = (req, file, cb) => {
    // 注释掉检测乱码并恢复utf8的 convertToUtf8 方法，因为检测乱码代码不可靠
    // 新方案直接通过 patches/multer@2.0.2.patch 解决 multer 未指定 utf8 bug，参考: https://github.com/expressjs/multer/issues/1104#issuecomment-1196303460
    // Decode filename for proper Chinese character handling
    // file.originalname = convertToUtf8(file.originalname);

    // Check if file type is allowed
    const category = getFileCategory(file.mimetype, file.originalname);

    if (category) {
        // Store category in file object for later use
        file.category = category;
        cb(null, true);
    } else {
        const error = new Error(INVALID_TYPE_TIPS);
        error.code = 'INVALID_FILE_TYPE';
        cb(error);
    }
};

// Configure multer upload with maximum possible size
// We'll check specific limits in the route handler
const upload = multer({
    storage: storage,
    limits: {
        fileSize: Math.max(...Object.values(FILE_SIZE_LIMITS)) // Use largest limit
    },
    fileFilter: fileFilter
});

// Custom middleware to check file size based on type
function checkFileSize(req, res, next) {
    if (!req.file && !req.files) {
        return next();
    }

    const files = req.files || [req.file];

    for (const file of files) {
        const maxSize = getMaxSize(file);

        if (file.size > maxSize) {
            // Delete the uploaded file
            fs.unlinkSync(file.path);

            return res.status(200).json({
                success: false,
                message: `文件 "${file.originalname}" 超过大小限制`,
                data: {
                    fileType: file.category,
                    maxSize: formatBytes(maxSize),
                    actualSize: formatBytes(file.size)
                }
            });
        }
    }

    next();
}

const getFileInfo = file => ({
    filename: file.filename,
    originalname: file.originalname,
    mimetype: file.mimetype,
    category: file.category,
    size: file.size,
    sizeFormatted: formatBytes(file.size),
    maxSizeAllowed: formatBytes(getMaxSize(file)),
    // file.path 是 服务器路径，避免暴露
    // path: file.path,
    url: getPublicUrl(file.path),
})

/**
 * set up file services
 * @param {express.Express} app
*/
function setUpFileServices(app) {
    // Single file upload endpoint
    // curl -X POST -F "file=@photo.jpg" http://localhost:8880/page-server/file/upload
    app.post(`${API_PREFIX}/file/upload`, upload.single('file'), checkFileSize, (req, res) => {
        try {
            if (!req.file) {
                return res.status(200).json({
                    success: false,
                    message: '没有文件数据'
                });
            }

            res.status(200).json({
                success: true,
                message: '文件上传成功',
                data: getFileInfo(req.file)
            });
        } catch (err) {
            logRequestError(req, err);
            res.status(200).json({
                success: false,
                message: '文件上传出错',
                error: err.message
            });
        }
    });

    // Multiple files upload endpoint
    // curl -X POST -F "files=@file1.jpg" -F "files=@file2.pdf" http://localhost:8880/page-server/file/upload-multiple
    app.post(`${API_PREFIX}/file/upload-multiple`, upload.array('files', 10), checkFileSize, (req, res) => {
        try {
            if (!req.files || req.files.length === 0) {
                return res.status(200).json({
                    success: false,
                    message: '没有文件数据'
                });
            }

            res.status(200).json({
                success: true,
                message: `${req.files.length} 个文件成功上传`,
                files: req.files.map(getFileInfo)
            });
        } catch (err) {
            logRequestError(req, err);
            res.status(200).json({
                success: false,
                message: '文件上传出错',
                error: err.message
            });
        }
    });

    // Upload with specific type endpoint
    // curl -X POST -F "file=@video.mp4" http://localhost:8880/page-server/file/upload/video
    app.post(
        `${API_PREFIX}/file/upload/:type`,
        (req, res, next) => {
            const fileType = req.params.type;

            if (!FILE_TYPES[fileType]) {
                return res.status(200).json({
                    success: false,
                    message: INVALID_API_PARAMS_TYPE_TIPS
                });
            }

            next();
        },
        upload.single('file'), checkFileSize,
        (req, res) => {
            try {
                if (!req.file) {
                    return res.status(200).json({
                        success: false,
                        message: '没有文件数据'
                    });
                }

                const category = req.file.category;
                const requestedType = req.params.type;

                // Verify uploaded file matches requested type
                if (category !== requestedType) {
                    // Delete the file
                    fs.unlinkSync(req.file.path);

                    return res.status(200).json({
                        success: false,
                        message: `文件类型不匹配。预期 ${requestedType} 类型，得到 ${category} 类型`
                    });
                }

                res.status(200).json({
                    success: true,
                    message: `${requestedType} 文件上传成功`,
                    data: getFileInfo(req.file)
                });
            } catch (err) {
                logRequestError(req, err);
                res.status(200).json({
                    success: false,
                    message: '文件上传出错',
                    error: err.message
                });
            }
        });

    // Get file size limits info
    // curl http://localhost:8880/page-server/file/limits
    app.get(`${API_PREFIX}/file/limits`, (req, res) => {
        const limits = {};

        for (const [type, config] of Object.entries(FILE_TYPES)) {
            limits[type] = {
                maxSize: formatBytes(config.maxSize),
                maxSizeBytes: config.maxSize,
                allowedExtensions: config.extensions,
                allowedMimetypes: config.mimetypes
            };
        }

        res.json({
            success: true,
            data: limits
        });
    });

    // Get uploaded file
    app.get(`${API_PREFIX}/file/download/:filename`, (req, res) => {
        try {
            const filename = req.params.filename;
            const uploadDir = getUploadDir(req);
            const filepath = path.join(uploadDir, filename);

            if (!fs.existsSync(filepath)) {
                return res.status(200).json({
                    success: false,
                    message: '未找到文件'
                });
            }

            const originalname = getOriginalname(filename);
            res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(originalname)}`);

            res.sendFile(path.resolve(filepath));
        } catch (err) {
            logRequestError(req, err);
            res.status(200).json({
                success: false,
                message: '获取文件失败',
                error: err.message
            });
        }
    });

    // List all uploaded files
    app.get(`${API_PREFIX}/file/list`, (req, res) => {
        try {
            const uploadDir = getUploadDir(req);
            const files = fs.readdirSync(uploadDir).map(filename => {
                const filepath = path.join(uploadDir, filename);
                const stats = fs.statSync(filepath);
                const originalname = getOriginalname(filename);
                const ext = path.extname(originalname).toLowerCase().substring(1);

                // Determine category
                let category = 'unknown';
                for (const [type, config] of Object.entries(FILE_TYPES)) {
                    if (config.extensions.includes(ext)) {
                        category = type;
                        break;
                    }
                }

                return {
                    filename: filename,
                    originalname: originalname,
                    category: category,
                    size: stats.size,
                    sizeFormatted: formatBytes(stats.size),
                    uploadedAt: stats.birthtime
                };
            });

            res.status(200).json({
                success: true,
                count: files.length,
                files: files
            });
        } catch (err) {
            logRequestError(req, err);
            res.status(200).json({
                success: false,
                message: '查询文件列表失败',
                error: err.message
            });
        }
    });

    // Delete all files (use with caution!)
    // curl -X DELETE http://localhost:8880/page-server/file/all
    app.delete(`${API_PREFIX}/file/all`, (req, res) => {
        try {
            const uploadDir = getUploadDir(req);
            const files = fs.readdirSync(uploadDir);

            if (files.length === 0) {
                return res.status(200).json({
                    success: true,
                    message: '没有文件待删除',
                    deletedCount: 0
                });
            }

            let deletedCount = 0;
            const errors = [];

            files.forEach(filename => {
                const filepath = path.join(uploadDir, filename);
                try {
                    fs.unlinkSync(filepath);
                    deletedCount++;
                } catch (err) {
                    logRequestError(req, err);
                    errors.push({
                        filename: filename,
                        error: err.message
                    });
                }
            });

            res.status(200).json({
                success: true,
                message: `删除了 ${deletedCount} 个文件`,
                deletedCount: deletedCount,
                totalFiles: files.length,
                errors: errors.length > 0 ? errors : undefined
            });
        } catch (err) {
            logRequestError(req, err);
            res.status(200).json({
                success: false,
                message: '删除全部文件失败',
                error: err.message
            });
        }
    });

    // Delete a single file
    // curl -X DELETE http://localhost:8880/page-server/file/1702728123456-video.mp4
    app.delete(`${API_PREFIX}/file/:filename`, (req, res) => {
        try {
            const filename = req.params.filename;
            const uploadDir = getUploadDir(req);
            const filepath = path.join(uploadDir, filename);

            // Check if file exists
            if (!fs.existsSync(filepath)) {
                return res.status(200).json({
                    success: false,
                    message: '未找到文件'
                });
            }

            // Get file info before deletion
            const stats = fs.statSync(filepath);
            const originalname = getOriginalname(filename);

            // Delete the file
            fs.unlinkSync(filepath);

            res.status(200).json({
                success: true,
                message: '删除文件成功',
                deletedFile: {
                    filename,
                    originalname,
                    size: stats.size,
                    sizeFormatted: formatBytes(stats.size),
                }
            });
        } catch (err) {
            logRequestError(req, err);
            res.status(200).json({
                success: false,
                message: '删除文件失败',
                error: err.message
            });
        }
    });

    // Delete multiple files
    // curl -X DELETE http://localhost:8880/page-server/file \
    //      -H "Content-Type: application/json" \
    //      -d '{"filenames": ["file1.jpg", "file2.mp4", "file3.pdf"]}'
    app.delete(`${API_PREFIX}/file`, (req, res) => {
        try {
            const { filenames } = req.body;

            if (!filenames || !Array.isArray(filenames) || filenames.length === 0) {
                return res.status(200).json({
                    success: false,
                    message: '请提供文件删除列表参数: filenames'
                });
            }

            const results = {
                deleted: [],
                notFound: [],
                errors: []
            };

            const uploadDir = getUploadDir(req);
            filenames.forEach(filename => {
                const filepath = path.join(uploadDir, filename);

                try {
                    if (!fs.existsSync(filepath)) {
                        results.notFound.push(filename);
                        return;
                    }

                    const stats = fs.statSync(filepath);
                    fs.unlinkSync(filepath);

                    results.deleted.push({
                        filename: filename,
                        size: stats.size
                    });
                } catch (err) {
                    results.errors.push({
                        filename: filename,
                        error: err.message
                    });
                }
            });

            const statusCode = results.deleted.length > 0 ? 200 :
                results.notFound.length > 0 ? 200 : 200;

            res.status(statusCode).json({
                success: results.deleted.length > 0,
                message: `删除了 ${results.deleted.length} 个文件`,
                results: results
            });
        } catch (err) {
            logRequestError(req, err);
            res.status(200).json({
                success: false,
                message: '删除文件失败',
                error: err.message
            });
        }
    });

    // Error handling middleware
    app.use((err, req, res, next) => {
        // Log the error for debugging
        console.error('Error occurred:', err);

        // Handle Multer errors
        if (err instanceof multer.MulterError) {
            if (err.code === 'LIMIT_FILE_SIZE') {
                return res.status(200).json({
                    success: false,
                    message: '文件大小超过限制',
                    data: '请通过 /file/limits 接口查看每种类型的大小限制'
                });
            }

            if (err.code === 'LIMIT_FILE_COUNT') {
                return res.status(200).json({
                    success: false,
                    message: '太多文件上传',
                    data: err.message
                });
            }

            if (err.code === 'LIMIT_UNEXPECTED_FILE') {
                return res.status(200).json({
                    success: false,
                    message: '意外的字段名',
                    data: err.message
                });
            }

            return res.status(200).json({
                success: false,
                message: '文件上传出错',
                data: err.message
            });
        }

        // Handle custom file type error
        if (err.code === 'INVALID_FILE_TYPE') {
            return res.status(200).json({
                success: false,
                message: '无效文件类型',
                data: err.message
            });
        }

        next(err);
    });
}

module.exports = {
    setUpFileServices,
};
