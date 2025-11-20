import { Splitter } from 'antd';

import EditPanel from './EditPanel';
import styles from './index.module.scss'

const pageUrl = /^page-([^.]+)/.exec(window.location.hostname)?.[1] ?? 'http://localhost:5173/test-edit-page/'

function EditPage() {
  return (
    <div className={styles.container}>
      <Splitter>
        <Splitter.Panel>
          <iframe className={styles.iframe} src={pageUrl} />
        </Splitter.Panel>

        <Splitter.Panel collapsible defaultSize={400} min={400} max={'80%'}>
          <EditPanel data="666" />
        </Splitter.Panel>
      </Splitter>
    </div>
  )
}

export default EditPage
