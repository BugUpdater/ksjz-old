# note

## 创建项目

```sh
pnpm create vite
# 选择 react-ts

# 或者:
npm create vite@latest my-vue-app -- --template react-ts
```

## sass 支持

直接创建并引入 `.scss` 文件会触发以下报错:

```sh
[plugin:vite:css] Preprocessor dependency "sass-embedded" not found. Did you install it? Try `pnpm add -D sass-embedded`.

# 根据提示安装 sass-embedded 后就能用了：
pnpm add -D sass-embedded
```

`sass-embedded` 包比 `sass` 包速度更快，参考: <https://github.com/vitejs/vite/issues/6734>
