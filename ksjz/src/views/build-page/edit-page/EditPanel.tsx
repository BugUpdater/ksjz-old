import { useMemo, useRef, useState, type JSX } from 'react';
import { useMount, useUnmount } from 'ahooks';
import {
  Button,
  Card,
  Tabs,
  type TabsProps,
  Image,
  message,
  Space,
  Empty,
  Input,
  Flex,
  Tooltip,
} from 'antd';
import { isDev, isPageModule, addDisplayName } from '@build-page/utils/common';
import { isBlobUrl, toAbsoluteUrl } from '@build-page/utils/url';
import { DEFAULT_IMG, getImageDimensions } from '@build-page/utils/image';
import { simplifyRatio } from '@build-page/utils/math';
import { useEditPageContext } from '@build-page/edit-page/EditPageContext';
import { createBlobUrlData } from '@/utils/messageHandler';
import type { ElementType, ModuleConfig, ModuleProps } from '@build-page/types';
import {
  ArrowRightOutlined,
  ExclamationCircleOutlined,
  FileSyncOutlined,
  ToolTwoTone,
} from '@ant-design/icons';
import FileUploader, {
  type FileUploaderHandle,
} from './components/FileUploader';
import { clearLocalFileData } from './components/fileUploaderCache';

import styles from './EditPanel.module.scss';
import VideoGlightbox from './modules/VideoGlightbox';

const { TextArea } = Input;

interface CardProps extends EditPanelProps {
  id: string;
  elTmplConfig?: Record<PropertyKey, any>;
  elPageConfig: Record<PropertyKey, any>;
  updateConfig: (newConfig: Partial<ModuleConfig>) => Promise<void>;
  saveModify: () => Promise<void>;
  setElAttribute: (
    attr: string,
    value: any,
    blobUrlMimeType?: string,
  ) => Promise<void>;
  setTextNodeValue: (index: number, text: string) => Promise<void>;
  setHighlightRect: (textNodeIndex?: number) => Promise<void>;
  removeHighlightRect: () => Promise<void>;
}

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

  const fileUploaderRef = useRef<FileUploaderHandle>(null);
  const [saving, setSaving] = useState(false);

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

  const setImageUrl = async (url: string, mimeType?: string) => {
    await setElAttribute('src', url, mimeType);

    const srcConfig =
      isBlobUrl(url) && mimeType
        ? createBlobUrlData('src', url, mimeType)
        : { src: url };
    await updateConfig(srcConfig);
  };

  useMount(async () => {
    if (isCustomImg) {
      const dimensions = await getImageDimensions(pageImgUrl);
      setImgDimensions(dimensions);
    }
  });

  const handleSave = async () => {
    setSaving(true);

    const { src: srcModify } = pageModifys[id];

    // 上传图片
    if (srcModify && srcModify.type === 'set') {
      const imgUrl = srcModify.value || '';
      if (fileUploaderRef.current?.isLocalFile(imgUrl)) {
        const result = await fileUploaderRef.current.uploadToServer(
          imgUrl,
          setImageUrl,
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

  const handleTmplImgLoad: React.ReactEventHandler<HTMLImageElement> = (e) => {
    const imgEl = e.target as HTMLImageElement;
    setTmplDimensions({
      width: imgEl.naturalWidth || 0,
      height: imgEl.naturalHeight || 0,
    });
  };

  const handleMouseEnter: React.MouseEventHandler<
    HTMLDivElement
  > = async () => {
    console.log('mouse in id:', id);
    await setHighlightRect();
  };

  const handleMouseLeave: React.MouseEventHandler<
    HTMLDivElement
  > = async () => {
    await removeHighlightRect();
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
          <FileUploader
            ref={fileUploaderRef}
            initialUrl={isCustomImg ? pageImgUrl : undefined}
            onFileSelect={async (blobUrl, file) => {
              const dimensions = await getImageDimensions(blobUrl);
              setImgDimensions(dimensions);
              await setImageUrl(blobUrl, file.type);
            }}
            onFileRemove={async () => {
              setImgDimensions({ width: 0, height: 0 });
              if (tmplImgSrc) {
                await setImageUrl(tmplImgSrc);
              }
            }}
          />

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
    return setTextNodeValue(
      index as number,
      `${leftSpace}${text}${rightSpace}`,
    );
  };

  const handleTextChange = async (
    e: React.ChangeEvent<HTMLTextAreaElement>,
  ) => {
    const text = e.target.value || '';
    await updateTextNode(text);
    await updateConfig({ text });
  };

  const handleRestore = async () => {
    if (!tmplText) {
      return;
    }
    await updateTextNode(tmplText);
    await updateConfig({ text: tmplText });
  };

  const handleSave = async () => {
    setSaving(true);

    // 保存时再检查首尾空白符号 (输入过程中保留，以便输入中间带空格的字符串)
    const trimValue = pageText.trim();
    if (trimValue !== pageText) {
      await updateTextNode(trimValue);
      await updateConfig({ text: trimValue });
    }

    await saveModify();
    setSaving(false);
  };

  const handleMouseEnter: React.MouseEventHandler<
    HTMLDivElement
  > = async () => {
    console.log('mouse in id:', id);
    await setHighlightRect(index as number);
  };

  const handleMouseLeave: React.MouseEventHandler<
    HTMLDivElement
  > = async () => {
    await removeHighlightRect();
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
        const setElAttribute = (
          attr: string,
          value: any,
          blobUrlMimeType?: string,
        ) => setPreviewPageElAttribute(tmplElId, attr, value, blobUrlMimeType);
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
  visibleModules: string[];
}

function EditPanel(props: EditPanelProps) {
  const { visibleModules } = props;
  const {
    pageId,
    tmplConfig,
    pageConfig,
    pageModifys,
    renderData,
    pausePreviewPageAnimation,
    getPreviewPageModuleConfig,
  } = useEditPageContext();

  const [fixedList, setFixedList] = useState<string[]>([]);

  useMount(() => {
    setTimeout(() => {
      setFixedList([]);
      console.log('置顶元素/钉住元素/固定元素 fixedList:', fixedList);
    }, 1000);
  });

  useUnmount(() => {
    clearLocalFileData();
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

  async function test() {
    console.log('visibleModules:', visibleModules);
    console.log('tmplConfig:', tmplConfig);
    console.log('pageConfig:', pageConfig);
    console.log('pageModifys:', pageModifys);
    console.log('renderData:', renderData);
    console.log('PreviewPage renderData:', await getPreviewPageModuleConfig());
  }

  return (
    <div className={styles.editPanel}>
      <Flex className={styles.header} align='center' justify='space-between'>
        <Flex>
          <ToolTwoTone />
          <div data-page-id={pageId} className={styles.title}>
            编辑面板
          </div>
        </Flex>

        <Button type='primary' size='small' onClick={pausePreviewPageAnimation}>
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

addDisplayName(EditPanel, 'EditPanel');

export default EditPanel;
