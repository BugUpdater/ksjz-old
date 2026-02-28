import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { type UploadFile, type GetProp, type UploadProps, Upload } from 'antd';
import clsx from 'clsx';
import { PlusOutlined } from '@ant-design/icons';
import { blobOrFileToBase64 } from '@build-page/utils/url';
import { uploadImage, uploadVideo } from '@/services/build-page';
import GLightbox from 'glightbox';
import 'glightbox/dist/css/glightbox.min.css';

import { localFileData } from './fileUploaderCache';
import styles from './FileUploader.module.scss';

type FileType = Parameters<GetProp<UploadProps, 'beforeUpload'>>[0];

const uploadButton = (
  <button className={styles.selectBtn} type='button'>
    <PlusOutlined />
    <div>选择</div>
  </button>
);

export interface FileUploaderHandle {
  /** Check if a URL is a local (not-yet-uploaded) file */
  isLocalFile: (url: string) => boolean;
  /** Upload the local file to server, calls onSuccess with server URL */
  uploadToServer: (
    base64Url: string,
    onSuccess: (serverUrl: string) => Promise<void>,
  ) => Promise<{ error: string } | void>;
}

interface FileUploaderProps {
  /** Initial file URL to display (if already set) */
  initialUrl?: string;
  /** Called when user selects a file, receives base64 url */
  onFileSelect: (base64Url: string) => Promise<void>;
  /** Called when user removes the file */
  onFileRemove?: () => Promise<void>;
  /** File type to upload, defaults to 'image' */
  type?: 'image' | 'video';
  /** Whether the uploader should take full width of its container */
  fullWidth?: boolean;
}

const FileUploader = forwardRef<FileUploaderHandle, FileUploaderProps>(
  (
    {
      initialUrl,
      onFileSelect,
      onFileRemove,
      type = 'image',
      fullWidth = false,
    },
    ref,
  ) => {
    const isVideo = type === 'video';
    const [fileList, setFileList] = useState<UploadFile[]>(
      initialUrl
        ? [
            {
              uid: '-1',
              name:
                initialUrl.split('/').pop() ||
                (isVideo ? 'video.mp4' : 'image.png'),
              status: 'done',
              url: initialUrl,
            },
          ]
        : [],
    );
    const localFileBase64Ref = useRef('');

    useImperativeHandle(ref, () => ({
      isLocalFile: (url) => localFileData.has(url),
      uploadToServer: async (base64Url, onSuccess) => {
        const fileData = localFileData.get(base64Url);
        if (!fileData) return;

        const { success, data } = isVideo
          ? await uploadVideo(fileData)
          : await uploadImage(fileData);
        const url = success && data && data.url;
        if (!url) return { error: isVideo ? '视频上传失败' : '图片上传失败' };

        console.log('uploadFile file url:', url);

        setFileList((fl) => {
          if (fl.length) fl[0].url = url;
          return fl;
        });

        await onSuccess(url);
        localFileData.delete(base64Url);
      },
    }));

    const handlePreview = async (file: UploadFile) => {
      const url = file.url || (file.preview as string);
      if (!url) return;

      const lightbox = GLightbox({
        elements: [{ href: url, type: isVideo ? 'video' : 'image' }] as any,
      });
      lightbox.open();
    };

    const handleChange: UploadProps['onChange'] = ({
      fileList: newFileList,
    }) => {
      if (newFileList.length) {
        const [file] = newFileList;
        // 设置本地预览url
        file.preview = localFileBase64Ref.current;
        file.url = localFileBase64Ref.current;
        localFileBase64Ref.current = '';
      }
      setFileList(newFileList);
    };

    const uploadProps: UploadProps = {
      listType: fullWidth ? 'picture' : 'picture-card',
      accept: isVideo ? 'video/*' : 'image/*',
      // Prevent antd from treating video data URLs as broken images
      isImageUrl: isVideo ? () => false : undefined,
      beforeUpload: async (file) => {
        setFileList([...fileList, file]);

        // 由于跨域问题，预览页面域名下的文件无法直接使用主站 URL.createObjectURL 生成的 blobUrl，需要转换成 base64Url
        const base64Url = await blobOrFileToBase64(file);

        // 存起来供预览用
        localFileBase64Ref.current = base64Url;
        // file 数据如果页面滚动后卡片卸载了会丢失，需要保存到 localFileData
        localFileData.set(base64Url, file as FileType);

        await onFileSelect(base64Url);
        return false;
      },
      onRemove: async (file) => {
        const index = fileList.indexOf(file);
        const newFileList = fileList.slice();
        newFileList.splice(index, 1);
        setFileList(newFileList);

        await onFileRemove?.();
      },
      onPreview: handlePreview,
      onChange: handleChange,
      fileList,
      maxCount: 1,
    };

    return (
      <Upload
        className={clsx(styles.imgUpload, fullWidth && styles.fullWidth)}
        {...uploadProps}
      >
        {fileList.length >= 1 ? null : uploadButton}
      </Upload>
    );
  },
);

FileUploader.displayName = 'FileUploader';

export default FileUploader;
