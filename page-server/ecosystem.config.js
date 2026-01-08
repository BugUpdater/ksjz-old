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
    },
  ],
};
