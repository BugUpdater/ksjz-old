const express = require('express');

const { setUpServices } = require('./services');

const app = express();
const port = process.env.PORT || 8880;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
// CORS middleware
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
  next();
});

// 统一注册服务入口
setUpServices(app);

// Error handling middleware
app.use((err, req, res, next) => {
  res.status(200).json({
    success: false,
    message: err.message || '服务器内部错误'
  });
});

app.listen(port, () => {
  console.log(`Example app listening on port ${port}`);
  console.log(`http://localhost:${port}`);
});
