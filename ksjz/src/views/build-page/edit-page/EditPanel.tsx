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
import { pick } from 'lodash-es';
import { isDev } from '@build-page/utils/common';
import { toAbsoluteUrl, isBlobUrl } from '@build-page/utils/url';
import { DEFAULT_IMG, getImageDimensions } from '@build-page/utils/image';
import { simplifyRatio } from '@build-page/utils/math';
import type { TimerManager } from '@build-page/utils/animation';
import {
  addHighlightRect,
  getMultiLineTextRects,
  removeAllHighlightRect,
} from '@build-page/utils/dom';
import { useEditPageContext } from '@build-page/edit-page/EditPageContext';

import type {
  ElementInfo,
  ModuleConfig,
  ModuleProps,
} from '@build-page/edit-page/types';
import {
  ArrowRightOutlined,
  ExclamationCircleOutlined,
  FileSyncOutlined,
  PlusOutlined,
  ToolTwoTone,
} from '@ant-design/icons';
import {
  uploadFile,
  savePage,
  type PageConfig,
  type TemplateConfig,
  type ElementModifys,
  type PageModifys,
} from '@/services/build-page';

import styles from './EditPanel.module.scss';
import VideoGlightbox from './modules/VideoGlightbox';

const { TextArea } = Input;

const getTmplTextNode = (el: HTMLElement, index: number) => {
  if (typeof index !== 'number' || index === -1) {
    return null;
  }

  const textNode = el.childNodes[index] as Text;
  return textNode;
};

const formatElementList = (
  visibleMap: Map<string, ElementInfo>,
  tmplConfig: TemplateConfig,
) => {
  const list = [...visibleMap.values()];

  const getTargetEl = (info: ElementInfo) => {
    const { id, el, type } = info;
    if (type === 'txt') {
      const { index } = tmplConfig.data[id] || {};
      return getTmplTextNode(el, index as number);
    }
    return el;
  };

  list.sort((info1, info2) => {
    const el1 = getTargetEl(info1);
    const el2 = getTargetEl(info2);
    if (!el1 || !el2) {
      return 0;
    }

    // Node.DOCUMENT_POSITION_FOLLOWING --> el2 在 el1 之后 --> 保持不变(return -1)，反之交换(return 1)
    return el1.compareDocumentPosition(el2) &
      4 /** Node.DOCUMENT_POSITION_FOLLOWING */
      ? -1
      : 1;
  });

  // 将正在操作中的元素尽量固定在刚操作时的位置上
  const orderedList = list.filter(
    (info) => typeof info.cardIndexWhenOperate !== 'number',
  );
  const operatingItems = list.filter(
    (info) => typeof info.cardIndexWhenOperate === 'number',
  );
  operatingItems.forEach((info) => {
    const insertIndex = Math.min(
      info.cardIndexWhenOperate as number,
      orderedList.length,
    );
    orderedList.splice(insertIndex, 0, info);
  });

  return orderedList;
};

/**
 * 本地图片数据缓存
 * @note <本地blob:链接, File>
 */
const localImageData = new Map<string, File>();

interface CardProps<T = HTMLElement> extends EditPanelProps {
  cardIndex: number;
  info: ElementInfo<T>;
  elTmplConfig: Record<string, any>;
  elPageConfig: Record<string, any>;
  updateConfig: (newConfig: Record<string, any>) => void;
}

type FileType = Parameters<GetProp<UploadProps, 'beforeUpload'>>[0];

const ImgCard = (props: CardProps<HTMLImageElement>) => {
  const {
    pageId,
    pageUrl,
    elTmplConfig,
    elPageConfig,
    pageModifys,
    pageModifysRef,
    info,
    visibleMap,
    cardIndex,
    onRefresh,
  } = props;
  const { id, el } = info;

  const { src: tmplImgSrc = '' } = elTmplConfig;
  const tmplImgUrl = toAbsoluteUrl(String(tmplImgSrc), pageUrl);
  const { src: pageImgSrc = '' } = elPageConfig;
  const pageImgUrl = pageImgSrc
    ? toAbsoluteUrl(String(pageImgSrc), pageUrl)
    : '';

  const [fileList, setFileList] = useState<UploadFile[]>(
    pageImgUrl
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
    if (pageImgUrl) {
      const dimensions = await getImageDimensions(pageImgUrl);
      setImgDimensions(dimensions);
    }
  });

  const handleUpload = async () => {
    const [file] = fileList;
    if (!(file && file.url && isBlobUrl(file.url))) {
      return;
    }

    const fileData = localImageData.get(file.url);
    if (!fileData) {
      return;
    }

    const { success, data } = await uploadFile(fileData);
    const url = success && data && data.url;
    if (!url) {
      return { error: '图片上传失败' };
    }

    // 清掉本地缓存
    localImageData.delete(file.url);
    URL.revokeObjectURL(file.url);

    console.log('uploadFile file url:', url);

    setFileList((fileList) => {
      if (fileList.length) {
        fileList[0].url = url;
      }
      return fileList;
    });

    el.setAttribute('src', url);
    props.onModify?.(id, {
      src: {
        type: 'set',
        value: url,
      },
    });
  };

  const handleSave = async () => {
    setSaving(true);

    const { src: srcModify } = pageModifys[id];

    // 上传图片
    if (srcModify && srcModify.type === 'set') {
      const { error } = (await handleUpload()) || {};
      if (error) {
        message.warning(error);
        setSaving(false);
        return;
      }
    }

    // 上传图片后，更新 pageModifys 需要 setState，这里用 pageModifysRef.current 以获取最新 pageModifys
    const currentModifys = pick(pageModifysRef.current, id);
    const { success } = await savePage(pageId, currentModifys);
    if (success) {
      // 不直接操作 pageModifys 而是触发刷新重新请求最新置，间接更新 pageModifys
      // delete pageModifysRef.current[id]
      onRefresh?.();
      message.success('保存成功');
    }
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

      el.setAttribute('src', localUrl);
      props.onModify?.(id, {
        src: {
          type: 'set',
          value: localUrl,
        },
      });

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

      el.setAttribute('src', String(tmplImgSrc));
      props.onModify?.(id, {
        src: {
          type: 'remove',
        },
      });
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

  const deleteOperatingTimer = useRef<NodeJS.Timeout | null>(null);

  const handleMouseEnter: React.MouseEventHandler<HTMLDivElement> = () => {
    console.log('ImgCard mouse in id:', id);
    if (deleteOperatingTimer.current) {
      clearTimeout(deleteOperatingTimer.current);
      deleteOperatingTimer.current = null;
    }

    // 标记操作中，锁定元素，防止元素被移除
    visibleMap.get(id)!.operating = true;
    visibleMap.get(id)!.cardIndexWhenOperate = cardIndex;

    addHighlightRect(el.getBoundingClientRect());
  };

  const handleMouseLeave: React.MouseEventHandler<HTMLDivElement> = () => {
    // 3秒延迟取消操作中标记，通知父组件操作完成，由父组件决定是否移除元素(如果元素再次进入可见区域则不移除)
    deleteOperatingTimer.current && clearTimeout(deleteOperatingTimer.current);
    deleteOperatingTimer.current = setTimeout(() => {
      console.log('ImgCard mouse out id:', id);
      visibleMap.get(id)!.operating = false;
      visibleMap.get(id)!.cardIndexWhenOperate = undefined;
      props.onOperateComplete?.(id);
    }, 2000);

    removeAllHighlightRect();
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
      title='图片'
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
      <Space className={styles.hint}>
        <ExclamationCircleOutlined />
        <span className={styles.hintText}>
          选择图片时，尽量与模板图片
          <span className={styles.bold}>尺寸</span>或
          <span className={styles.bold}>比例</span>
          保持一致，以达到最佳效果
        </span>
      </Space>

      <div className={styles.imgCardContent}>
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
    pageId,
    elTmplConfig,
    elPageConfig,
    pageModifys,
    pageModifysRef,
    info,
    visibleMap,
    cardIndex,
    onRefresh,
  } = props;
  const { id, el } = info;

  const { index, text: tmplText = '' } = elTmplConfig;
  const { text: pageText } = elPageConfig;

  const [txtValue, setTxtValue] = useState(
    (typeof pageText === 'string' ? pageText : tmplText) as string,
  );
  const [saving, setSaving] = useState(false);

  const updateTextNode = (text: string) => {
    const textNode = getTmplTextNode(el, index as number);
    if (textNode && typeof textNode.nodeValue === 'string') {
      textNode.nodeValue = textNode.nodeValue.replace(
        textNode.nodeValue.trim(),
        text,
      );
    }
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const text = (e.target.value || '').trim();
    setTxtValue(text);
    updateTextNode(text);

    props.onModify?.(id, {
      text: {
        type: 'set',
        value: text,
      },
    });
  };

  const handleRestore = () => {
    const text = tmplText as string;
    setTxtValue(text);
    updateTextNode(text);

    props.onModify?.(id, {
      text: {
        type: 'remove',
      },
    });
  };

  const handleSave = async () => {
    setSaving(true);

    // 用 pageModifysRef.current 以获取最新 pageModifys
    const currentModifys = pick(pageModifysRef.current, id);
    const { success } = await savePage(pageId, currentModifys);
    if (success) {
      // 不直接操作 pageModifys 而是触发刷新重新请求最新置，间接更新 pageModifys
      // delete pageModifysRef.current[id]
      onRefresh?.();
      message.success('保存成功');
    }
    setSaving(false);
  };

  const deleteOperatingTimer = useRef<NodeJS.Timeout | null>(null);

  const handleMouseEnter: React.MouseEventHandler<HTMLDivElement> = () => {
    console.log('ImgCard mouse in id:', id);
    if (deleteOperatingTimer.current) {
      clearTimeout(deleteOperatingTimer.current);
      deleteOperatingTimer.current = null;
    }

    // 标记操作中，锁定元素，防止元素被移除
    visibleMap.get(id)!.operating = true;
    visibleMap.get(id)!.cardIndexWhenOperate = cardIndex;

    const textNode = getTmplTextNode(el, index as number);
    if (textNode) {
      const rects = getMultiLineTextRects(textNode);
      if (rects.length) {
        rects.forEach((rect) => addHighlightRect(rect));
      } else {
        // 空节点，取前后兄弟元素的中点作为位置(无兄弟元素以父元素兜底)，宽高按样式取最小宽度和最小高度
        const parentRect = textNode.parentElement!.getBoundingClientRect();
        const prevRect =
          textNode.previousElementSibling?.getBoundingClientRect();
        const nextRect = textNode.nextElementSibling?.getBoundingClientRect();
        const prevRight = prevRect ? prevRect.right : parentRect.left;
        const prevBottom = prevRect ? prevRect.bottom : parentRect.top;
        const nextLeft = nextRect ? nextRect.left : parentRect.right;
        const nextTop = nextRect ? nextRect.top : parentRect.bottom;

        addHighlightRect({
          left: (prevRight + nextLeft) / 2,
          top: (prevBottom + nextTop) / 2,
        } as DOMRect);
      }
    }
  };

  const handleMouseLeave: React.MouseEventHandler<HTMLDivElement> = () => {
    // 3秒延迟取消操作中标记，通知父组件操作完成，由父组件决定是否移除元素(如果元素再次进入可见区域则不移除)
    deleteOperatingTimer.current && clearTimeout(deleteOperatingTimer.current);
    deleteOperatingTimer.current = setTimeout(() => {
      console.log('ImgCard mouse out id:', id);
      visibleMap.get(id)!.operating = false;
      visibleMap.get(id)!.cardIndexWhenOperate = undefined;
      props.onOperateComplete?.(id);
    }, 2000);

    removeAllHighlightRect();
  };

  return (
    <Card
      className={styles.card}
      data-tmpl-el-id={id}
      size='small'
      title='文本'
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
              disabled={txtValue === tmplText}
              icon={<FileSyncOutlined />}
              onClick={handleRestore}
            />
          </Tooltip>
        </Flex>

        <TextArea
          className='hover-clear-input'
          value={txtValue}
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

const cardCompoentMap: Record<
  ElementInfo['type'],
  (props: CardProps<never>) => JSX.Element
> = {
  // 图片
  img: ImgCard,
  // 文本
  txt: TxtCard,
  // 链接
  link: (props: CardProps) => <div>link element: {props.info.id}</div>,
};

const VisiblePanel = (props: EditPanelProps) => {
  const { visibleMap, tmplConfig, pageConfig, visibleModules, moduleConfigs } =
    props;
  const { handleModuleConfigChange, handleElPageConfigChange } =
    useEditPageContext();

  const visibleElements = formatElementList(visibleMap, tmplConfig);

  if (!visibleElements.length && !visibleModules.length) {
    return <Empty styles={{ image: { marginTop: 64 } }} />;
  }

  return (
    <div>
      {visibleModules.map((moduleKey) => {
        const config = moduleConfigs.get(moduleKey);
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

        return (
          <ModuleCompoent
            key={moduleKey}
            config={config}
            updateConfig={updateConfig}
          />
        );
      })}

      {visibleElements.map((info, index) => {
        const { type, id } = info;
        const elTmplConfig = tmplConfig.data[id];
        const elPageConfig = pageConfig.data[id] || {};
        const CardComponent = cardCompoentMap[type];

        if (!elTmplConfig || !CardComponent) {
          return null;
        }

        const updateConfig = (newConfig: Record<string, any>) => {
          return handleElPageConfigChange(id, {
            ...elPageConfig,
            ...newConfig,
          });
        };

        return (
          <CardComponent
            key={id}
            {...props}
            cardIndex={index}
            info={info as Parameters<typeof CardComponent>[0]['info']}
            elTmplConfig={elTmplConfig}
            elPageConfig={elPageConfig}
            updateConfig={updateConfig}
          />
        );
      })}
    </div>
  );
};

interface EditPanelProps {
  pageId: string;
  pageUrl: string;
  tmplConfig: TemplateConfig;
  pageConfig: PageConfig;
  pageModifys: PageModifys;
  pageModifysRef: React.RefObject<PageModifys>;
  iframeWin: React.RefObject<Window | null>;
  iframeDoc: React.RefObject<Document | null>;
  visibleMap: Map<string, ElementInfo>;
  timerManagerRef: React.RefObject<TimerManager | null>;
  visibleModules: string[];
  moduleConfigs: Map<string, ModuleConfig>;
  onModify?: (id: string, modifys: ElementModifys) => void;
  onOperateComplete?: (tmplElId: string) => void;
  onRefresh?: () => Promise<void>;
}

function EditPanel(props: EditPanelProps) {
  const {
    pageId,
    tmplConfig,
    pageConfig,
    pageModifys,
    pageModifysRef,
    visibleMap,
    timerManagerRef,
  } = props;
  const [fixedList, setFixedList] = useState<ElementInfo[]>([]);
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
    console.log('visibleMap:', visibleMap);
    console.log('tmplConfig:', tmplConfig);
    console.log('pageConfig:', pageConfig);
    console.log('pageModifys:', pageModifys);
    console.log('pageModifysRef:', pageModifysRef);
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
          visibleMap.size: {visibleMap.size}
        </Button>
      )}
    </div>
  );
}

export default EditPanel;
