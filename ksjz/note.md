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

安装以上包后，css modules 也同时支持了:
(Vite项目中，CSS Modules是默认启用的，所以无需额外的配置)

```tsx
// App.tsx

// import './App.scss'
import styles from './App.module.scss'

function App() {
  return (
    <div className={styles.container}>
    text content
    </div>
  )
}

export default App
```


`sass-embedded` 包比 `sass` 包速度更快，参考: <https://github.com/vitejs/vite/issues/6734>

## 产物分析

Ref: <https://stackoverflow.com/questions/75746767/is-there-any-bundle-analyzer-for-vite>

```sh
npx vite-bundle-visualizer
```
