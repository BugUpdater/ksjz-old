module.exports = {
  apps: [
    {
      name: 'page-server',
      script: './app.js',
      // 实例数量
      instances: 'max',
      // 是否启动监听
      watch: true,
      env: { NODE_ENV: 'production', PORT: 8880 },
      time: true, // 开启时间戳
      log_date_format: "YYYY-MM-DD HH:mm:ss",
    },
  ],
};
