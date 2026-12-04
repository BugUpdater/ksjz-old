module.exports = {
  apps: [
    {
      name: 'page-server',
      script: './app.js',
      // 实例数量（单实例，节省内存；如需零停机可改回 'max'）
      instances: 1,
      // 关闭 watch：生产环境由部署脚本显式 reload，避免文件变动触发意外重启
      watch: false,
      env: { NODE_ENV: 'production', PORT: 8880 },
      time: true, // 开启时间戳
      log_date_format: "YYYY-MM-DD HH:mm:ss",
    },
  ],
};
