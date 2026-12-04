import { useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Button, Flex, message } from 'antd';
import { useMount, useKeyPress } from 'ahooks';
import { getPageScript, savePageScript } from '@/services/build-page';
import { useMonacoEditor } from '@build-page/utils/editor';
import { addDisplayName } from '@build-page/utils/common';
import { getPageUrl } from '@build-page/utils/url';

import styles from './CustomScript.module.scss';

const CustomScript = () => {
  const [searchParams] = useSearchParams();
  const pageId = searchParams.get('pageId') || '';
  const containerRef = useRef<HTMLDivElement>(null);
  const [savedScript, setSavedScript] = useState('');
  const [content, setContent] = useMonacoEditor(containerRef);
  const [saving, setSaving] = useState(false);

  const isModified = content !== savedScript;

  useMount(async () => {
    const { success, data } = await getPageScript(pageId);
    if (!success) {
      return;
    }
    const script = data?.script || '';
    setSavedScript(script);
    setContent(script);
  });

  const handleSave = async () => {
    setSaving(true);
    const { success } = await savePageScript(pageId, content);
    if (success) {
      message.success('保存成功');
      setSavedScript(content);
    }
    setSaving(false);
  };

  useKeyPress('ctrl.s', async (event) => {
    event.preventDefault();

    if (!isModified) {
      return;
    }
    await handleSave();
  });

  return (
    <div>
      <Flex className={styles.header} align={'center'}>
        <div className={styles.title}>
          pageId [{pageId}] -- 自定义脚本(JavaScript)
        </div>
        <Button
          className={styles.saveBtn}
          type='primary'
          size='small'
          disabled={!isModified}
          loading={saving}
          onClick={handleSave}
        >
          保存
        </Button>
        <Button
          className={styles.openBtn}
          type='link'
          size='small'
          onClick={() => window.open(getPageUrl(pageId))}
        >
          打开页面
        </Button>
      </Flex>

      <div className={styles.editor} ref={containerRef} />
    </div>
  );
};

addDisplayName(CustomScript, 'CustomScript');

export default CustomScript;
