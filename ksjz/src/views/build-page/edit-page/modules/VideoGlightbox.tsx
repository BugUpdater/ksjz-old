import { useRef, useState } from 'react';
import { Button, Card, Flex, message } from 'antd';
import { addDisplayName } from '@build-page/utils/common';
import { createBlobUrlData } from '@/utils/messageHandler';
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
    modifys,
    updateConfig,
    saveModify,
    setHighlightRect,
    removeHighlightRect,
  } = _props as ModuleProps<VideoGlightboxConfig>;
  const { pageUrl } = useEditPageContext();
  const { moduleKey, cover, video } = config;

  const absoluteCover = toAbsoluteUrl(cover, pageUrl);
  const absoluteVideo = toAbsoluteUrl(video, pageUrl);

  const imageUploaderRef = useRef<FileUploaderHandle>(null);
  const videoUploaderRef = useRef<FileUploaderHandle>(null);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);

    let modifyToSave = modifys;
    let configToSave = config;

    // 上传封面和视频文件（如果是本地文件的话）
    const uploads = [
      { key: 'cover', ref: imageUploaderRef },
      { key: 'video', ref: videoUploaderRef },
    ] as const;

    for (const { key, ref } of uploads) {
      const modify = modifys[key];
      if (modify?.type !== 'set') continue;

      const fileUrl = modify.value || '';
      if (!ref.current?.isLocalFile(fileUrl)) continue;

      const result = await ref.current.uploadToServer(fileUrl, async (url) => {
        // 注意，这里要传入 updateConfig 第二个参数
        [modifyToSave, configToSave] = await updateConfig(
          { [key]: url },
          configToSave,
        );
      });
      if (result?.error) {
        message.warning(result.error);
        setSaving(false);
        return;
      }
    }

    await saveModify(modifyToSave, configToSave);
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
          disabled={!modifys}
          loading={saving}
          onClick={handleSave}
        >
          保存
        </Button>
      }
      onMouseEnter={() => setHighlightRect()}
      onMouseLeave={() => removeHighlightRect()}
    >
      <Flex vertical gap={'small'}>
        <div>
          <div>视频封面:</div>
          <FileUploader
            ref={imageUploaderRef}
            fullWidth
            initialUrl={absoluteCover}
            onFileSelect={async (blobUrl, file) => {
              await updateConfig(
                createBlobUrlData('cover', blobUrl, file.type),
              );
            }}
          />
        </div>

        <div>
          <div>视频文件:</div>
          <FileUploader
            ref={videoUploaderRef}
            type='video'
            fullWidth
            initialUrl={absoluteVideo}
            onFileSelect={async (blobUrl, file) => {
              await updateConfig(
                createBlobUrlData('video', blobUrl, file.type),
              );
            }}
          />
        </div>
      </Flex>
    </Card>
  );
}

addDisplayName(VideoGlightbox, 'VideoGlightbox');

export default VideoGlightbox;
