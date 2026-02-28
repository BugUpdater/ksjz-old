import { useRef, useState } from 'react';
import { Button, Card, message } from 'antd';
import { addDisplayName } from '@build-page/utils/common';
import type { ModuleConfig, ModuleProps } from '@build-page/types';
import { useEditPageContext } from '@build-page/edit-page/EditPageContext';
import { toAbsoluteUrl } from '@build-page/utils/url';
import FileUploader, {
  type FileUploaderHandle,
} from '../components/FileUploader';

import styles from './VideoGlightbox.module.scss';

type VideoGlightboxConfig = ModuleConfig<{
  /**
   * 封面图片
   */
  cover: string;

  /**
   * 视频链接
   */
  video: string;
}>;

function VideoGlightbox(_props: ModuleProps) {
  const {
    config,
    updateConfig,
    saveModify,
    setHighlightRect,
    removeHighlightRect,
  } = _props as ModuleProps<VideoGlightboxConfig>;
  const { pageId, pageUrl, pageModifys } = useEditPageContext();

  const { moduleKey, cover, video } = config;

  const absoluteCover = toAbsoluteUrl(cover, pageUrl);
  const absoluteVideo = toAbsoluteUrl(video, pageUrl);

  const fileUploaderRef = useRef<FileUploaderHandle>(null);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);

    const { cover: coverModify } = pageModifys[moduleKey];

    // 上传图片
    if (coverModify && coverModify.type === 'set') {
      const imgUrl = coverModify.value || '';
      if (fileUploaderRef.current?.isLocalFile(imgUrl)) {
        const result = await fileUploaderRef.current.uploadToServer(
          imgUrl,
          async (url) => {
            await updateConfig({ cover: url });
          },
        );
        if (result?.error) {
          message.warning(result.error);
          setSaving(false);
          return;
        }
      }
    }

    await saveModify();
    setSaving(false);
  };

  return (
    <Card
      className={styles.card}
      data-module-key={moduleKey}
      size='small'
      title='视频'
      extra={
        <Button
          type='primary'
          size='small'
          disabled={!pageModifys[moduleKey]}
          loading={saving}
          onClick={handleSave}
        >
          保存
        </Button>
      }
      onMouseEnter={setHighlightRect}
      onMouseLeave={removeHighlightRect}
    >
      {pageId}--{moduleKey}--{video.startsWith('http') ? video : '本地视频'}--
      {cover.startsWith('http') ? cover : '本地封面'}
      <FileUploader
        ref={fileUploaderRef}
        fullWidth
        initialUrl={absoluteCover}
        onFileSelect={async (base64Url) => {
          await updateConfig({ cover: base64Url });
        }}
      />
      <FileUploader
        type='video'
        fullWidth
        initialUrl={absoluteVideo}
        onFileSelect={async (base64Url) => {
          await updateConfig({ video: base64Url });
        }}
      />
    </Card>
  );
}

addDisplayName(VideoGlightbox, 'VideoGlightbox');

export default VideoGlightbox;
