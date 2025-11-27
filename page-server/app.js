const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
// const { exec } = require('node:child_process');
const util = require('node:util');
const exec = util.promisify(require('node:child_process').exec);

const { UPLOAD_ROOT } = require('./utils');

const app = express();
const port = process.env.PORT || 8888;

// 文件上传服务测试 ================================
// # Single file
// curl -X POST -F "file=@/path/to/your/file.jpg" http://localhost:8888/file/upload
// # Multiple files
// curl -X POST -F "files=@file1.jpg" -F "files=@file2.pdf" http://localhost:8888/file/upload-multiple
// 文件上传服务测试 ================================

// Create uploads directory if it doesn't exist
if (!fs.existsSync(UPLOAD_ROOT)) {
  fs.mkdirSync(UPLOAD_ROOT, { recursive: true });
}

const createUserUploadDir = (userId) => {
  const uploadDir = path.join(UPLOAD_ROOT, userId);
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
  return uploadDir
}

// Configure multer storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    // todo: get userId from token
    const userId = 'tobqp';
    console.log('userId:', userId);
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

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Single file upload endpoint
app.post('/file/upload', upload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: '没有已上传的文件'
      });
    }

    res.status(200).json({
      success: true,
      message: '文件上传成功',
      file: {
        filename: req.file.filename,
        originalname: req.file.originalname,
        mimetype: req.file.mimetype,
        size: req.file.size,
        path: req.file.path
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
app.post('/file/upload-multiple', upload.array('files', 10), (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: '没有已上传的文件'
      });
    }

    const filesInfo = req.files.map(file => ({
      filename: file.filename,
      originalname: file.originalname,
      mimetype: file.mimetype,
      size: file.size,
      path: file.path
    }));

    res.status(200).json({
      success: true,
      message: `${req.files.length} 个文件成功上传`,
      files: filesInfo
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

  res.status(500).json({
    success: false,
    message: err.message || '服务器内部错误'
  });
});

const getGitDir = (status) => {
  return path.join(__dirname, '..', 'hack-dl-files', status, 'dl-files');
};

app.get('/hackDlFilesLatestCommit', async (req, res) => {
  res.setHeader('Content-Type', 'application/json');

  try {
    const { stdout, stderr } = await exec(
      `git ls-remote https://github.com/BugUpdater/dl-files.git HEAD | awk '{print $1}'`
    );
    console.log('git ls-remote stdout:', stdout);
    console.error('git ls-remote stderr:', stderr);

    const hash = stdout.trim();
    res.send({ success: true, hash });
  } catch (error) {
    console.error(`git ls-remote error: ${error}`);
    res.send({ success: false });
  }
});

app.get('/hackDlChangeToStatus', async (req, res) => {
  const { status } = req.query;
  const gitDir = getGitDir(status);
  res.setHeader('Content-Type', 'application/json');

  let success = false;
  try {
    const { stdout, stderr } = await exec('git push -f', { cwd: gitDir });
    success = true;
    console.log('git push stdout:', stdout);
    console.error('git push stderr:', stderr);
  } catch (error) {
    success = false;
    console.error(`git push error: ${error}`);
  }

  res.send({ targetStatus: status, gitDir, success });
});

app.listen(port, () => {
  console.log(`Example app listening on port ${port}`);
  console.log(`http://localhost:${port}`);
});
