import { useRef, useState } from 'react';
import {
  Button,
  Card,
  Image,
  type UploadFile,
  type GetProp,
  type UploadProps,
  message,
  Upload,
} from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { addDisplayName } from '@build-page/utils/common';
import type { ModuleConfig, ModuleProps } from '@build-page/types';
import { DEFAULT_IMG } from '@build-page/utils/image';
import {
  uploadFile,
  // savePage,
} from '@/services/build-page';
import { useEditPageContext } from '@build-page/edit-page/EditPageContext';
import { toAbsoluteUrl, blobOrFileToBase64 } from '@build-page/utils/url';

import styles from './VideoGlightbox.module.scss';

type FileType = Parameters<GetProp<UploadProps, 'beforeUpload'>>[0];

/**
 * 本地图片数据缓存
 * @note <本地图片base64链接, File>
 */
const localImageData = new Map<string, File>();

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

  const { moduleKey, video, cover } = config;

  const absoluteCover = toAbsoluteUrl(cover, pageUrl);

  const [fileList, setFileList] = useState<UploadFile[]>(
    absoluteCover
      ? [
          {
            uid: '-1',
            name: 'image.png',
            status: 'done',
            url: absoluteCover,
          },
        ]
      : [],
  );
  const [saving, setSaving] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState('');
  const localImageBase64Ref = useRef('');

  const uploadImage = async (base64Url: string) => {
    if (!base64Url) {
      return;
    }

    const fileData = localImageData.get(base64Url);
    if (!fileData) {
      return;
    }

    const { success, data } = await uploadFile(fileData);
    const url = success && data && data.url;
    if (!url) {
      return { error: '图片上传失败' };
    }

    console.log('uploadFile file url:', url);

    setFileList((fileList) => {
      if (fileList.length) {
        fileList[0].url = url;
      }
      return fileList;
    });

    await updateConfig({ cover: url });

    // 清掉本地缓存
    localImageData.delete(base64Url);
  };

  const handleSave = async () => {
    setSaving(true);

    const { cover: coverModify } = pageModifys[moduleKey];

    // 上传图片
    if (coverModify && coverModify.type === 'set') {
      const imgUrl = coverModify.value || '';
      if (localImageData.has(imgUrl)) {
        const { error } = (await uploadImage(imgUrl)) || {};
        if (error) {
          message.warning(error);
          setSaving(false);
          return;
        }
      }
    }

    await saveModify();
    setSaving(false);
  };

  const handlePreview = async (file: UploadFile) => {
    // if (!file.url && !file.preview) {
    //   file.preview = URL.createObjectURL(file.originFileObj as FileType);
    // }
    setPreviewImage(file.url || (file.preview as string));
    setPreviewOpen(true);
  };

  const handleChange: UploadProps['onChange'] = ({ fileList: newFileList }) => {
    if (newFileList.length) {
      const [file] = newFileList;
      // 设置本地预览url
      file.preview = localImageBase64Ref.current;
      file.url = localImageBase64Ref.current;
      localImageBase64Ref.current = '';
    }
    setFileList(newFileList);
  };

  const uploadProps: UploadProps = {
    listType: 'picture-card',
    beforeUpload: async (file) => {
      setFileList([...fileList, file]);

      // 由于跨域问题，预览页面域名下 的图片无法直接使用 主站 URL.createObjectURL 生成的 blobUrl，需要转换成 base64Url
      const base64Url = await blobOrFileToBase64(file);

      // 存起来供预览用
      localImageBase64Ref.current = base64Url;
      // file 数据如果页面滚动后卡片卸载了会丢失，需要保存到 localImageData
      localImageData.set(base64Url, file as FileType);

      await updateConfig({ cover: base64Url });

      return false;
    },
    onRemove: (file) => {
      const index = fileList.indexOf(file);
      const newFileList = fileList.slice();
      newFileList.splice(index, 1);
      setFileList(newFileList);
    },
    onPreview: handlePreview,
    onChange: handleChange,
    fileList,
    maxCount: 1,
  };

  const uploadButton = (
    <button style={{ border: 0, background: 'none' }} type='button'>
      <PlusOutlined />
      <div style={{ marginTop: 8 }}>选择</div>
    </button>
  );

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
      {pageId}--{moduleKey}--{video}--{cover}
      <Upload className={styles.imgUpload} {...uploadProps}>
        {fileList.length >= 1 ? null : uploadButton}
      </Upload>
      {previewImage && (
        <Image
          wrapperStyle={{ display: 'none' }}
          preview={{
            visible: previewOpen,
            onVisibleChange: (visible) => setPreviewOpen(visible),
            afterOpenChange: (visible) => !visible && setPreviewImage(''),
          }}
          src={previewImage}
          fallback={DEFAULT_IMG}
        />
      )}
    </Card>
  );
}

addDisplayName(VideoGlightbox, 'VideoGlightbox');

export default VideoGlightbox;
