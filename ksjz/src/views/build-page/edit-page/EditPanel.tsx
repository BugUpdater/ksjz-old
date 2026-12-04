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
import {
  isLocalDev,
  isPageModule,
  addDisplayName,
} from '@build-page/utils/common';
import { isBlobUrl, toAbsoluteUrl } from '@build-page/utils/url';
import { DEFAULT_IMG, getImageDimensions } from '@build-page/utils/image';
import { simplifyRatio } from '@build-page/utils/math';
import { MOBILE_IMG_SRC_ATTR } from '@build-page/utils/const';
import { useEditPageContext } from '@build-page/edit-page/EditPageContext';
import { createBlobUrlData } from '@/utils/messageHandler';
import type {
  ElementType,
  ModuleConfig,
  ModuleModifys,
  ModuleProps,
} from '@build-page/types';
import {
  ArrowRightOutlined,
  ExclamationCircleOutlined,
  FileSyncOutlined,
  QuestionCircleOutlined,
  ToolTwoTone,
} from '@ant-design/icons';
import FileUploader, {
  type FileUploaderHandle,
} from './components/FileUploader';
import { clearLocalFileData } from './components/fileUploaderCache';

import styles from './EditPanel.module.scss';
import VideoGlightbox from './modules/VideoGlightbox';

const { TextArea } = Input;

interface CardProps<
  C extends ModuleConfig = ModuleConfig,
> extends ModuleProps<C> {
  setElAttribute: (
    attr: string,
    value: any,
    blobUrlMimeType?: string,
  ) => Promise<void>;
  setTextNodeValue: (index: number, text: string) => Promise<void>;
}

const ImgCard = (props: CardProps) => {
  const {
    moduleKey,
    config,
    tmplConfig,
    modifys,
    updateConfig,
    saveModify,
    setElAttribute,
    setHighlightRect,
    removeHighlightRect,
  } = props;
  const { pageUrl } = useEditPageContext();

  const { src: tmplImgSrc = '', mobileSrc: tmplMobileSrc = '' } = tmplConfig || {
    src: '',
    mobileSrc: '',
  };
  const tmplImgUrl = toAbsoluteUrl(String(tmplImgSrc || ''), pageUrl);
  const tmplMobileImgUrl = toAbsoluteUrl(String(tmplMobileSrc || ''), pageUrl);

  const { src: pageImgSrc = '', mobileSrc: pageMobileSrc = '' } = config;
  const pageImgUrl = toAbsoluteUrl(String(pageImgSrc || ''), pageUrl);
  const pageMobileImgUrl = toAbsoluteUrl(String(pageMobileSrc || ''), pageUrl);

  const isCustomImg = pageImgUrl && pageImgUrl !== tmplImgUrl;

  const fileUploaderRef = useRef<FileUploaderHandle>(null);
  const mobileFileUploaderRef = useRef<FileUploaderHandle>(null);
  const [saving, setSaving] = useState(false);

  // 宽高尺寸
  const [{ width: tmplWidth, height: tmplHeight }, setTmplDimensions] =
    useState({ width: 0, height: 0 });
  const [{ width: imgWidth, height: imgHeight }, setImgDimensions] = useState({
    width: 0,
    height: 0,
  });
  const [
    { width: mobileImgWidth, height: mobileImgHeight },
    setMobileImgDimensions,
  ] = useState({ width: 0, height: 0 });

  // 宽高比例
  const tmplRatio = simplifyRatio(tmplWidth, tmplHeight);
  const imgRatio = simplifyRatio(imgWidth, imgHeight);
  const mobileImgRatio = simplifyRatio(mobileImgWidth, mobileImgHeight);

  const setImageUrl = async (
    url: string,
    mimeType?: string,
    baseConfig: ModuleConfig = config,
  ) => {
    await setElAttribute('src', url, mimeType);

    const srcConfig =
      isBlobUrl(url) && mimeType
        ? createBlobUrlData('src', url, mimeType)
        : { src: url };
    return updateConfig(srcConfig, baseConfig);
  };

  const setMobileImageUrl = async (
    url: string,
    mimeType?: string,
    baseConfig: ModuleConfig = config,
  ) => {
    await setElAttribute(MOBILE_IMG_SRC_ATTR, url, mimeType);

    const srcConfig =
      isBlobUrl(url) && mimeType
        ? createBlobUrlData('mobileSrc', url, mimeType)
        : { mobileSrc: url };
    return updateConfig(srcConfig, baseConfig);
  };

  useMount(async () => {
    if (isCustomImg) {
      const dimensions = await getImageDimensions(pageImgUrl);
      setImgDimensions(dimensions);
    }

    if (pageMobileImgUrl) {
      const dimensions = await getImageDimensions(pageMobileImgUrl);
      setMobileImgDimensions(dimensions);
    }
  });

  const handleSave = async () => {
    setSaving(true);

    let modifyToSave = modifys;
    let configToSave = config;

    // 上传图片 (PC 端 / 移动端)
    const uploads = [
      { key: 'src', ref: fileUploaderRef },
      { key: 'mobileSrc', ref: mobileFileUploaderRef },
    ] as const;

    for (const { key, ref } of uploads) {
      const modify = modifyToSave[key];
      if (modify?.type !== 'set') {
        continue;
      }

      const imgUrl = modify.value || '';
      if (!ref.current?.isLocalFile(imgUrl)) {
        continue;
      }

      const result = await ref.current.uploadToServer(
        imgUrl,
        async (serverUrl) => {
          [modifyToSave, configToSave] =
            key === 'src'
              ? await setImageUrl(serverUrl, undefined, configToSave)
              : await setMobileImageUrl(serverUrl, undefined, configToSave);
        },
      );
      if (result?.error) {
        message.warning(result.error);
        setSaving(false);
        return;
      }
    }

    await saveModify(modifyToSave, configToSave);
    setSaving(false);
  };

  const handleTmplImgLoad: React.ReactEventHandler<HTMLImageElement> = (e) => {
    const imgEl = e.target as HTMLImageElement;
    setTmplDimensions({
      width: imgEl.naturalWidth || 0,
      height: imgEl.naturalHeight || 0,
    });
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
      data-tmpl-el-id={moduleKey}
      size='small'
      title={tmplImgUrl ? '图片' : '定制图片'}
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
                  alt={`image(${moduleKey})`}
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

        <div className={styles.customImgGroup}>
          <div className={styles.customImgItem}>
            <div className={styles.uploaderLabel}>PC 端</div>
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

          <div className={styles.customImgItem}>
            <div className={styles.uploaderLabel}>
              移动端
              <Tooltip title='未配置时，移动端与 PC 端使用同一张图片'>
                <QuestionCircleOutlined className={styles.uploaderTip} />
              </Tooltip>
            </div>
            <FileUploader
              ref={mobileFileUploaderRef}
              initialUrl={pageMobileImgUrl || undefined}
              onFileSelect={async (blobUrl, file) => {
                const dimensions = await getImageDimensions(blobUrl);
                setMobileImgDimensions(dimensions);
                await setMobileImageUrl(blobUrl, file.type);
              }}
              onFileRemove={async () => {
                setMobileImgDimensions({ width: 0, height: 0 });
                await setElAttribute(MOBILE_IMG_SRC_ATTR, tmplMobileImgUrl || '');
                await updateConfig({ mobileSrc: tmplMobileSrc || undefined });
              }}
            />

            {renderDesc(mobileImgWidth, mobileImgHeight, mobileImgRatio)}

            {!pageMobileImgUrl && (
              <div className={styles.desc}>未配置，使用 PC 端图片</div>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
};

const TxtCard = (props: CardProps) => {
  const {
    moduleKey,
    config,
    tmplConfig,
    modifys,
    updateConfig,
    saveModify,
    setTextNodeValue,
    setHighlightRect,
    removeHighlightRect,
  } = props;
  const { text: tmplText = '' } = tmplConfig || { text: '' };
  const {
    index: textNodeIndex,
    text: pageText,
    leftSpace = '',
    rightSpace = '',
  } = config;

  const [saving, setSaving] = useState(false);

  const updateTextNode = (text: string) => {
    return setTextNodeValue(
      textNodeIndex as number,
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

    let modifyToSave = modifys;
    let configToSave = config;

    // 保存时再检查首尾空白符号 (输入过程中保留，以便输入中间带空格的字符串)
    const trimValue = pageText.trim();
    if (trimValue !== pageText) {
      await updateTextNode(trimValue);
      [modifyToSave, configToSave] = await updateConfig({ text: trimValue });
    }

    await saveModify(modifyToSave, configToSave);
    setSaving(false);
  };

  return (
    <Card
      className={styles.card}
      data-tmpl-el-id={moduleKey}
      size='small'
      title={tmplText ? '文本' : '定制文本'}
      extra={
        <Space>
          <Button
            type='primary'
            size='small'
            disabled={!modifys}
            loading={saving}
            onClick={handleSave}
          >
            保存
          </Button>
        </Space>
      }
      onMouseEnter={() => setHighlightRect(textNodeIndex as number)}
      onMouseLeave={() => removeHighlightRect()}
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
    link: (props: CardProps) => <div>link element: {props.moduleKey}</div>,
  };

const VisiblePanel = (props: EditPanelProps) => {
  const { visibleModules } = props;
  const {
    tmplConfig,
    renderData,
    pageModifys,
    handleRenderDataChange,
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
        const config = renderData[moduleKey] || {};
        const modifys = pageModifys[moduleKey];

        const updateConfig = async <T extends ModuleConfig = ModuleConfig>(
          newConfig: Partial<T>,
          baseConfig: T = config as T,
        ) => {
          const newModuleConfig = {
            ...baseConfig,
            ...newConfig,
          } as T;
          const pageModifys = await handleRenderDataChange({
            ...renderData,
            [moduleKey]: newModuleConfig,
          });
          return [pageModifys[moduleKey], newModuleConfig] as const;
        };

        const saveModify = async <T extends ModuleConfig = ModuleConfig>(
          modifyToSave: ModuleModifys = modifys,
          configToSave: T = config as T,
        ) => {
          if (!modifyToSave || !Object.keys(modifyToSave).length) {
            return;
          }
          return handleSavePage(
            { [moduleKey]: modifyToSave },
            {
              ...renderData,
              [moduleKey]: configToSave,
            },
          );
        };

        const setHighlightRect = (textNodeIndex?: number) =>
          setPreviewPageHighlightRect(moduleKey, textNodeIndex);

        const props: ModuleProps = {
          moduleKey: moduleKey,
          config,
          tmplConfig: tmplConfig.data[moduleKey],
          modifys,
          updateConfig,
          saveModify,
          setHighlightRect: setHighlightRect,
          removeHighlightRect: removePreviewPageHighlightRect,
        };

        if (isPageModule(moduleKey)) {
          const [type] = moduleKey.split('__');
          const ModuleCompoent = moduleCompoentMap[type];

          if (!config || !ModuleCompoent) {
            return null;
          }

          return <ModuleCompoent key={moduleKey} {...props} />;
        }

        // 元素类型
        const tmplElId = moduleKey;

        const [type] = tmplElId.split('-');
        const CardComponent = cardCompoentMap[type as ElementType];

        if (!CardComponent) {
          return null;
        }

        const setElAttribute = (
          attr: string,
          value: any,
          blobUrlMimeType?: string,
        ) => setPreviewPageElAttribute(tmplElId, attr, value, blobUrlMimeType);
        const setTextNodeValue = (index: number, text: string) =>
          setPreviewPageTextNodeValue(tmplElId, index, text);

        return (
          <CardComponent
            key={tmplElId}
            {...props}
            setElAttribute={setElAttribute}
            setTextNodeValue={setTextNodeValue}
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
    getPreviewPageRenderData,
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
    console.log('PreviewPage renderData:', await getPreviewPageRenderData());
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

      {isLocalDev && (
        <Button onClick={test} className={styles.testBtn}>
          visibleModules.length: {visibleModules.length}
        </Button>
      )}
    </div>
  );
}

addDisplayName(EditPanel, 'EditPanel');

export default EditPanel;
