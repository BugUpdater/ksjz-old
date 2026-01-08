import { useRef, useState } from 'react';
import { Button, message } from 'antd';
import { useMount } from "ahooks";
import { getPageScript, savePageScript } from "@/services/build-page";
import { useMonacoEditor } from "@build-page/utils/editor";

import styles from './CustomScript.module.scss'
import { useSearchParams } from 'react-router';

const CustomScript = () => {
  const [searchParams] = useSearchParams();
  const pageId = searchParams.get('pageId') || '';
  const containerRef = useRef<HTMLDivElement>(null);
  const [savedScript, setSavedScript] = useState('');
  const [content, setContent] = useMonacoEditor(containerRef);
  const [saving, setSaving] = useState(false);

  useMount(async () => {
    const { success, data } = await getPageScript(pageId)
    if (!success) {
      return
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
  }

  return (
    <div>
      pageId [{pageId}] -- 自定义脚本(JavaScript):
      <Button
        type="primary"
        size="small"
        disabled={content === savedScript}
        loading={saving}
        onClick={handleSave}
      >
        保存
      </Button>
      <div className={styles.editor} ref={containerRef} />
    </div>
  )
}

export default CustomScript
