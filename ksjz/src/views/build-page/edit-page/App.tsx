import viteLogo from '/vite.svg'

import styles from './App.module.scss'

function App() {
  return (
    <>
      <div className={styles.container}>
        <a href="https://vite.dev" target="_blank">
          <img src={viteLogo} className="logo" alt="Vite logo" />
        </a>
      </div>
      <h1 className={styles.test}>编辑页面</h1>
    </>
  )
}

export default App
