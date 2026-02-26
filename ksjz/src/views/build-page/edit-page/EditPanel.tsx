import { useMemo, useRef, useState, type JSX } from 'react';
import { useMount, useUnmount } from 'ahooks';
import {
  Button,
  Card,
  Tabs,
  type TabsProps,
  Image,
  type UploadFile,
  type GetProp,
  type UploadProps,
  message,
  Upload,
  Space,
  Empty,
  Input,
  Flex,
  Tooltip,
} from 'antd';
import { isDev, isPageModule } from '@build-page/utils/common';
import { toAbsoluteUrl, isBlobUrl } from '@build-page/utils/url';
import { DEFAULT_IMG, getImageDimensions } from '@build-page/utils/image';
import { simplifyRatio } from '@build-page/utils/math';
import type { TimerManager } from '@build-page/utils/animation';
import { useEditPageContext } from '@build-page/edit-page/EditPageContext';

import type { ElementType, ModuleConfig, ModuleProps } from '@build-page/types';
import {
  ArrowRightOutlined,
  ExclamationCircleOutlined,
  FileSyncOutlined,
  PlusOutlined,
  ToolTwoTone,
} from '@ant-design/icons';
import { uploadFile } from '@/services/build-page';

import styles from './EditPanel.module.scss';
import VideoGlightbox from './modules/VideoGlightbox';

const { TextArea } = Input;

/**
 * 本地图片数据缓存
 * @note <本地blob:链接, File>
 */
const localImageData = new Map<string, File>();

interface CardProps extends EditPanelProps {
  id: string;
  elTmplConfig?: Record<string, any>;
  elPageConfig: Record<string, any>;
  updateConfig: (newConfig: Partial<ModuleConfig>) => Promise<void>;
  saveModify: () => Promise<void>;
  setElAttribute: (attr: string, value: any) => Promise<void>;
  setTextNodeValue: (index: number, text: string) => Promise<void>;
  setHighlightRect: (textNodeIndex?: number) => Promise<void>;
  removeHighlightRect: () => Promise<void>;
}

type FileType = Parameters<GetProp<UploadProps, 'beforeUpload'>>[0];

const ImgCard = (props: CardProps) => {
  const {
    elTmplConfig,
    elPageConfig,
    id,
    updateConfig,
    saveModify,
    setElAttribute,
    setHighlightRect,
    removeHighlightRect,
  } = props;
  const { pageUrl, pageModifys } = useEditPageContext();

  const { src: tmplImgSrc = '' } = elTmplConfig || {};
  const tmplImgUrl = toAbsoluteUrl(String(tmplImgSrc), pageUrl);

  const { src: pageImgSrc = '' } = elPageConfig;
  const pageImgUrl = toAbsoluteUrl(String(pageImgSrc), pageUrl);

  const isCustomImg = pageImgUrl && pageImgUrl !== tmplImgUrl;

  const [fileList, setFileList] = useState<UploadFile[]>(
    isCustomImg
      ? [
          {
            uid: '-1',
            name: 'image.png',
            status: 'done',
            url: pageImgUrl,
          },
        ]
      : [],
  );
  const [saving, setSaving] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState('');
  const localUrlRef = useRef('');

  // 宽高尺寸
  const [{ width: tmplWidth, height: tmplHeight }, setTmplDimensions] =
    useState({ width: 0, height: 0 });
  const [{ width: imgWidth, height: imgHeight }, setImgDimensions] = useState({
    width: 0,
    height: 0,
  });

  // 宽高比例
  const tmplRatio = simplifyRatio(tmplWidth, tmplHeight);
  const imgRatio = simplifyRatio(imgWidth, imgHeight);

  useMount(async () => {
    if (isCustomImg) {
      const dimensions = await getImageDimensions(pageImgUrl);
      setImgDimensions(dimensions);
    }
  });

  const uploadImage = async (blobUrl: string) => {
    if (!blobUrl) {
      return;
    }

    const fileData = localImageData.get(blobUrl);
    if (!fileData) {
      return;
    }

    const { success, data } = await uploadFile(fileData);
    const url = success && data && data.url;
    if (!url) {
      return { error: '图片上传失败' };
    }

    // 清掉本地缓存
    localImageData.delete(blobUrl);
    URL.revokeObjectURL(blobUrl);

    console.log('uploadFile file url:', url);

    setFileList((fileList) => {
      if (fileList.length) {
        fileList[0].url = url;
      }
      return fileList;
    });

    setElAttribute('src', url);
    await updateConfig({ src: url });
  };

  const handleSave = async () => {
    setSaving(true);

    const { src: srcModify } = pageModifys[id];

    // 上传图片
    if (srcModify && srcModify.type === 'set') {
      const imgUrl = srcModify.value || '';
      if (isBlobUrl(imgUrl)) {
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
      file.preview = localUrlRef.current;
      file.url = localUrlRef.current;
    }
    setFileList(newFileList);
  };

  const uploadProps: UploadProps = {
    listType: 'picture-card',
    beforeUpload: async (file) => {
      setFileList([...fileList, file]);

      const localUrl = URL.createObjectURL(file as FileType);
      localUrlRef.current = localUrl;
      // file 数据如果页面滚动后卡片卸载了会丢失，需要保存到 localImageData
      localImageData.set(localUrl, file as FileType);

      const dimensions = await getImageDimensions(localUrl);
      setImgDimensions(dimensions);

      setElAttribute('src', localUrl);
      updateConfig({ src: localUrl });

      return false;
    },
    onRemove: (file) => {
      const index = fileList.indexOf(file);
      const newFileList = fileList.slice();
      newFileList.splice(index, 1);
      setFileList(newFileList);

      if (file.url && isBlobUrl(file.url)) {
        localImageData.delete(file.url);
        URL.revokeObjectURL(file.url);
      }
      setImgDimensions({ width: 0, height: 0 });

      if (tmplImgSrc) {
        setElAttribute('src', tmplImgSrc);
        updateConfig({ src: tmplImgSrc });
      }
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

  const handleTmplImgLoad: React.ReactEventHandler<HTMLImageElement> = (e) => {
    const imgEl = e.target as HTMLImageElement;
    setTmplDimensions({
      width: imgEl.naturalWidth || 0,
      height: imgEl.naturalHeight || 0,
    });
  };

  const handleMouseEnter: React.MouseEventHandler<HTMLDivElement> = () => {
    console.log('mouse in id:', id);
    setHighlightRect();
  };

  const handleMouseLeave: React.MouseEventHandler<HTMLDivElement> = () => {
    removeHighlightRect();
  };

  const renderDesc = (
    width: number,
    height: number,
    ratio: readonly [number, number],
  ) => {
    if (width === 0 || height === 0) {
      return null;
    }
    return (
      <>
        <div className={styles.desc}>
          尺寸 {width} x {height}
        </div>
        <div className={styles.desc}>比例 {ratio.join(' : ')}</div>
      </>
    );
  };

  return (
    <Card
      className={styles.card}
      data-tmpl-el-id={id}
      size='small'
      title={tmplImgUrl ? '图片' : '定制图片'}
      extra={
        <Button
          type='primary'
          size='small'
          disabled={!pageModifys[id]}
          loading={saving}
          onClick={handleSave}
        >
          保存
        </Button>
      }
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {tmplImgUrl && (
        <Space className={styles.hint}>
          <ExclamationCircleOutlined />
          <span className={styles.hintText}>
            选择图片时，尽量与模板图片
            <span className={styles.bold}>尺寸</span>或
            <span className={styles.bold}>比例</span>
            保持一致，以达到最佳效果
          </span>
        </Space>
      )}

      <div className={styles.imgCardContent}>
        {tmplImgUrl && (
          <>
            <div className={styles.tmplImgInfo}>
              <div className={styles.imgContainer}>
                <Image
                  className={styles.tmplImg}
                  alt={`image(${id})`}
                  src={tmplImgUrl}
                  fallback={DEFAULT_IMG}
                  onLoad={handleTmplImgLoad}
                />
              </div>

              {renderDesc(tmplWidth, tmplHeight, tmplRatio)}
            </div>

            <ArrowRightOutlined />
          </>
        )}

        <div className={styles.pageImgInfo}>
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

          {renderDesc(imgWidth, imgHeight, imgRatio)}
        </div>
      </div>
    </Card>
  );
};

const TxtCard = (props: CardProps) => {
  const {
    elTmplConfig,
    elPageConfig,
    id,
    updateConfig,
    saveModify,
    setTextNodeValue,
    setHighlightRect,
    removeHighlightRect,
  } = props;
  const { pageModifys } = useEditPageContext();

  const { text: tmplText = '' } = elTmplConfig || {};
  const {
    index,
    text: pageText,
    leftSpace = '',
    rightSpace = '',
  } = elPageConfig;

  const [saving, setSaving] = useState(false);

  const updateTextNode = (text: string) => {
    setTextNodeValue(index as number, `${leftSpace}${text}${rightSpace}`);
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const text = e.target.value || '';
    updateTextNode(text);
    updateConfig({ text });
  };

  const handleRestore = () => {
    if (!tmplText) {
      return;
    }
    updateTextNode(tmplText);
    updateConfig({ text: tmplText });
  };

  const handleSave = async () => {
    setSaving(true);

    // 保存时再检查首尾空白符号 (输入过程中保留，以便输入中间带空格的字符串)
    const trimValue = pageText.trim();
    if (trimValue !== pageText) {
      updateTextNode(trimValue);
      updateConfig({ text: trimValue });
    }

    await saveModify();
    setSaving(false);
  };

  const handleMouseEnter: React.MouseEventHandler<HTMLDivElement> = () => {
    console.log('mouse in id:', id);
    setHighlightRect(index as number);
  };

  const handleMouseLeave: React.MouseEventHandler<HTMLDivElement> = () => {
    removeHighlightRect();
  };

  return (
    <Card
      className={styles.card}
      data-tmpl-el-id={id}
      size='small'
      title={tmplText ? '文本' : '定制文本'}
      extra={
        <Space>
          <Button
            type='primary'
            size='small'
            disabled={!pageModifys[id]}
            loading={saving}
            onClick={handleSave}
          >
            保存
          </Button>
        </Space>
      }
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <Flex gap='small'>
        <Flex style={{ height: 32 }} align='center'>
          <Tooltip title='恢复模板文本'>
            <Button
              type='link'
              size='small'
              disabled={!tmplText || pageText === tmplText}
              icon={<FileSyncOutlined />}
              onClick={handleRestore}
            />
          </Tooltip>
        </Flex>

        <TextArea
          className='hover-clear-input'
          value={pageText}
          allowClear
          autoSize={{ maxRows: 10 }}
          variant='filled'
          placeholder='请输入'
          onChange={handleTextChange}
        />
      </Flex>
    </Card>
  );
};

const moduleCompoentMap: Record<
  string,
  (props: ModuleProps) => React.ReactNode
> = {
  'video-glightbox': VideoGlightbox,
};

const cardCompoentMap: Record<ElementType, (props: CardProps) => JSX.Element> =
  {
    // 图片
    img: ImgCard,
    // 文本
    txt: TxtCard,
    // 链接
    link: (props: CardProps) => <div>link element: {props.id}</div>,
  };

const VisiblePanel = (props: EditPanelProps) => {
  const { visibleModules } = props;
  const {
    tmplConfig,
    renderData,
    handleModuleConfigChange,
    handleSavePage,

    setPreviewPageElAttribute,
    setPreviewPageTextNodeValue,
    setPreviewPageHighlightRect,
    removePreviewPageHighlightRect,
  } = useEditPageContext();

  if (!visibleModules.length) {
    return <Empty styles={{ image: { marginTop: 64 } }} />;
  }

  return (
    <div>
      {visibleModules.map((moduleKey) => {
        if (isPageModule(moduleKey)) {
          const config = renderData[moduleKey];
          const [type] = moduleKey.split('__');
          const ModuleCompoent = moduleCompoentMap[type];

          if (!config || !ModuleCompoent) {
            return null;
          }

          const updateConfig = (newConfig: Partial<ModuleConfig>) => {
            return handleModuleConfigChange(moduleKey, {
              ...config,
              ...newConfig,
            });
          };

          const saveModify = () => handleSavePage(moduleKey);
          const setHighlightRect = () => setPreviewPageHighlightRect(moduleKey);
          const removeHighlightRect = () => removePreviewPageHighlightRect();

          return (
            <ModuleCompoent
              key={moduleKey}
              config={config}
              updateConfig={updateConfig}
              saveModify={saveModify}
              setHighlightRect={setHighlightRect}
              removeHighlightRect={removeHighlightRect}
            />
          );
        }

        // 元素类型
        const tmplElId = moduleKey;

        const elTmplConfig = tmplConfig.data[tmplElId];
        const elPageConfig = renderData[tmplElId] || {};
        const [type] = tmplElId.split('-');
        const CardComponent = cardCompoentMap[type as ElementType];

        if (!CardComponent) {
          return null;
        }

        const updateConfig = (newConfig: Partial<ModuleConfig>) => {
          return handleModuleConfigChange(tmplElId, {
            ...elPageConfig,
            ...newConfig,
          });
        };

        const saveModify = () => handleSavePage(tmplElId);
        const setElAttribute = (attr: string, value: any) =>
          setPreviewPageElAttribute(tmplElId, attr, value);
        const setTextNodeValue = (index: number, text: string) =>
          setPreviewPageTextNodeValue(tmplElId, index, text);
        const setHighlightRect = (textNodeIndex?: number) =>
          setPreviewPageHighlightRect(tmplElId, textNodeIndex);
        const removeHighlightRect = () => removePreviewPageHighlightRect();

        return (
          <CardComponent
            key={tmplElId}
            {...props}
            id={tmplElId}
            elTmplConfig={elTmplConfig}
            elPageConfig={elPageConfig}
            updateConfig={updateConfig}
            saveModify={saveModify}
            setElAttribute={setElAttribute}
            setTextNodeValue={setTextNodeValue}
            setHighlightRect={setHighlightRect}
            removeHighlightRect={removeHighlightRect}
          />
        );
      })}
    </div>
  );
};

interface EditPanelProps {
  iframeWin: React.RefObject<Window | null>;
  iframeDoc: React.RefObject<Document | null>;
  timerManagerRef: React.RefObject<TimerManager | null>;
  visibleModules: string[];
}

function EditPanel(props: EditPanelProps) {
  const { timerManagerRef, visibleModules } = props;
  const { pageId, tmplConfig, pageConfig, pageModifys } = useEditPageContext();

  const [fixedList, setFixedList] = useState<string[]>([]);
  const [disabledStopAnimate, setDisabledStopAnimate] = useState(false);

  useMount(() => {
    setTimeout(() => {
      setFixedList([]);
      console.log('置顶元素/钉住元素/固定元素 fixedList:', fixedList);
    }, 1000);
  });

  // revokeObjectURL
  useUnmount(() => {
    for (const [key] of localImageData) {
      URL.revokeObjectURL(key);
    }
    localImageData.clear();
  });

  const items = useMemo(() => {
    const tabs: TabsProps['items'] = [
      {
        key: 'visible',
        label: '当前屏幕元素',
        children: <VisiblePanel {...props} />,
      },
      {
        key: 'top',
        label: '置顶元素',
        children: <p>置顶元素(开发中...)</p>,
      },
      {
        key: 'all',
        label: '所有元素',
        children: <p>所有元素(开发中...)</p>,
      },
    ];

    return tabs;
  }, [props]);

  function test() {
    console.log('visibleModules:', visibleModules);
    console.log('tmplConfig:', tmplConfig);
    console.log('pageConfig:', pageConfig);
    console.log('pageModifys:', pageModifys);
    console.log('localImageData:', localImageData);
  }

  const handleStopPageAnimate: React.MouseEventHandler<HTMLElement> = () => {
    if (disabledStopAnimate) {
      return;
    }

    const timerManager = timerManagerRef.current;
    if (timerManager) {
      // 关闭动画后可能加入新动画，因此需要重复关闭，不判断 isPaused
      // const { isPaused } = timerManager.getStatus();
      // if (isPaused) {
      //   return;
      // }

      timerManager.pauseAll();
      // todo: 暂时不禁用
      Math.random() < 0 && setDisabledStopAnimate(true);
    }
  };

  return (
    <div className={styles.editPanel}>
      <Flex className={styles.header} align='center' justify='space-between'>
        <Flex>
          <ToolTwoTone />
          <div data-page-id={pageId} className={styles.title}>
            编辑面板
          </div>
        </Flex>

        <Button
          type='primary'
          size='small'
          disabled={disabledStopAnimate}
          onClick={handleStopPageAnimate}
        >
          关闭页面动画
        </Button>
      </Flex>

      <Tabs items={items} defaultActiveKey={'visible'} />

      {isDev && (
        <Button onClick={test} className={styles.testBtn}>
          visibleModules.length: {visibleModules.length}
        </Button>
      )}
    </div>
  );
}

export default EditPanel;
