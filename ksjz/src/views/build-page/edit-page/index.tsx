import { Splitter } from 'antd';

import EditPanel from './EditPanel';
import styles from './index.module.scss'
import { getPageId } from "@build-page/utils/common"
import { getPageUrl } from '@build-page/utils/url';

const pageId = getPageId()
const pageUrl = process.env.NODE_ENV === 'production' ? getPageUrl(pageId) : '/test-edit-page/'

function EditPage() {
  return (
    <div className={styles.container}>
      <Splitter>
        <Splitter.Panel>
          <iframe className={styles.iframe} src={pageUrl} />
        </Splitter.Panel>

        <Splitter.Panel collapsible defaultSize={400} min={400} max={'80%'}>
          <EditPanel pageId={pageId} data="666" />
        </Splitter.Panel>
      </Splitter>
    </div>
  )
}

export default EditPage
