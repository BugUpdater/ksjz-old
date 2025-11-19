import { Button } from 'antd';
import { useBoolean } from 'ahooks';

import styles from './App.module.scss'
import EditDrawer from './EditDrawer.tsx'

function App() {
  const [isDrawerOpen, { setTrue: showDrawer, setFalse: closeDrawer }] = useBoolean(true);

  return (
    <div className={styles.container}>
      <Button type="primary" onClick={showDrawer}>
        Open
      </Button>

      <EditDrawer
        open={isDrawerOpen}
        title="编辑面板"
        closable={{ 'aria-label': '关闭编辑面板按钮' }}
        data='666'
        width={600}
        onClose={closeDrawer}
      />
    </div>
  )
}

export default App
