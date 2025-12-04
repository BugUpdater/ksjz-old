import { useEffect, useRef, useState } from "react";
import { useMount, useUnmount } from "ahooks";
import { Button, Card, Tabs, type TabsProps, Image, type UploadFile, type GetProp, type UploadProps, message, Upload, Space, Empty, Spin } from "antd";
import { isDev } from "@build-page/utils/common"
import { toAbsoluteUrl, isBlobUrl } from '@build-page/utils/url';
import { DEFAULT_IMG, getImageDimensions } from '@build-page/utils/image';
import { simplifyRatio } from '@build-page/utils/math';

import type { ElementInfo } from "./types";
import { ArrowRightOutlined, ExclamationCircleOutlined, PlusOutlined, ToolTwoTone } from "@ant-design/icons";
import styles from './EditPanel.module.scss'
import { uploadFile, savePage, type PageConfig, type TemplateConfig, type ElementModifys, type PageModifys } from "@/services/build-page";

const formatElementList = (visibleMap: Map<string, ElementInfo>) => {
  const list = [...visibleMap.values()]
  return list.sort(
    ({ el: el1, elTopWhenOperate: opTop1, enterTime: en1 }, { el: el2, elTopWhenOperate: opTop2, enterTime: en2 }) => {
      // 优先按照操作时的元素位置排序，防止元素位置跳动
      const top1 = opTop1 !== undefined ? opTop1 : el1.getBoundingClientRect().top
      const top2 = opTop2 !== undefined ? opTop2 : el2.getBoundingClientRect().top
      if (top1 !== top2) {
        return top1 - top2
      }

      return en1 - en2
    }
  )
}

/**
 * 本地图片数据缓存
 * @note <本地blob:链接, File>
 */
const localImageData = new Map<string, File>();

interface ImgCardProps extends EditPanelProps {
  info: ElementInfo<HTMLImageElement>;
}

type FileType = Parameters<GetProp<UploadProps, 'beforeUpload'>>[0];

const ImgCard = (props: ImgCardProps) => {
  const { pageId, pageUrl, tmplConfig, pageConfig, pageModifys, info, visibleMap } = props;
  const { id, el } = info;

  // 存放跨渲染最新的 pageModifys
  const pageModifysRef = useRef(pageModifys)
  useEffect(() => {
    pageModifysRef.current = pageModifys
  }, [pageModifys])

  const { src: tmplImgSrc = '' } = (tmplConfig.data[id] || {});
  const tmplImgUrl = toAbsoluteUrl(String(tmplImgSrc), pageUrl);
  const { src: pageImgSrc = '' } = (pageConfig.data[id] || {});
  const pageImgUrl = pageImgSrc ? toAbsoluteUrl(String(pageImgSrc), pageUrl) : '';

  const [fileList, setFileList] = useState<UploadFile[]>(pageImgUrl ? [{
    uid: '-1',
    name: 'image.png',
    status: 'done',
    url: pageImgUrl,
  }] : []);
  const [saving, setSaving] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState('');
  const localUrlRef = useRef('')

  // 宽高尺寸
  const [{ width: tmplWidth, height: tmplHeight }, setTmplDimensions] = useState({ width: 0, height: 0 });
  const [{ width: imgWidth, height: imgHeight }, setImgDimensions] = useState({ width: 0, height: 0 });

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
    const [file] = fileList
    if (!(file && file.url && isBlobUrl(file.url))) {
      return;
    }

    const fileData = localImageData.get(file.url)
    if (!fileData) {
      return;
    }

    const { success, data } = await uploadFile(fileData)
    const url = success && data && data.url;
    if (!url) {
      return { error: '图片上传失败' }
    }

    console.log('uploadFile file url:', url);

    setFileList(fileList => {
      fileList[0].url = url;
      return fileList;
    });

    el.setAttribute('src', url);
    const modifysRef = props.onModify?.(id, {
      src: {
        type: 'set',
        value: url,
      }
    });
    modifysRef && (pageModifysRef.current = modifysRef.current);
  }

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
    const { success } = await savePage(pageId, pageModifysRef.current)
    success && message.success('保存成功');
    setSaving(false);
  }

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
      const modifysRef = props.onModify?.(id, {
        src: {
          type: 'set',
          value: localUrl,
        }
      })
      modifysRef && (pageModifysRef.current = modifysRef.current);

      return false;
    },
    onRemove: (file) => {
      const index = fileList.indexOf(file);
      const newFileList = fileList.slice();
      newFileList.splice(index, 1);
      setFileList(newFileList);

      if (file.url && isBlobUrl(file.url)) {
        localImageData.delete(file.url);
        URL.revokeObjectURL(file.url)
      }
      setImgDimensions({ width: 0, height: 0 });

      el.setAttribute('src', String(tmplImgSrc));
      const modifysRef = props.onModify?.(id, {
        src: {
          type: 'remove',
        }
      });
      modifysRef && (pageModifysRef.current = modifysRef.current);
    },
    onPreview: handlePreview,
    onChange: handleChange,
    fileList,
    maxCount: 1,
  };

  const uploadButton = (
    <button style={{ border: 0, background: 'none' }} type="button">
      <PlusOutlined />
      <div style={{ marginTop: 8 }}>上传</div>
    </button>
  );

  const handleTmplImgLoad: React.ReactEventHandler<HTMLImageElement> = (e) => {
    const imgEl = e.target as HTMLImageElement;
    setTmplDimensions({ width: imgEl.naturalWidth || 0, height: imgEl.naturalHeight || 0 });
  }

  const deleteOperatingTimer = useRef<NodeJS.Timeout | null>(null);

  const handleMouseEnter: React.MouseEventHandler<HTMLDivElement> = () => {
    console.log('ImgCard mouse in id:', id)
    if (deleteOperatingTimer.current) {
      clearTimeout(deleteOperatingTimer.current);
      deleteOperatingTimer.current = null;
    }

    // 标记操作中，锁定元素，防止元素被移除
    visibleMap.get(id)!.operating = true;
    visibleMap.get(id)!.elTopWhenOperate = el.getBoundingClientRect().top;
  }

  const handleMouseLeave: React.MouseEventHandler<HTMLDivElement> = () => {
    // 3秒延迟取消操作中标记，通知父组件操作完成，由父组件决定是否移除元素(如果元素再次进入可见区域则不移除)
    deleteOperatingTimer.current && clearTimeout(deleteOperatingTimer.current);
    deleteOperatingTimer.current = setTimeout(() => {
      console.log('ImgCard mouse out id:', id)
      visibleMap.get(id)!.operating = false;
      visibleMap.get(id)!.elTopWhenOperate = undefined;
      props.onOperateComplete?.(id);
    }, 3000);
  }

  const renderDesc = (width: number, height: number, ratio: readonly [number, number]) => {
    if (width === 0 || height === 0) {
      return null
    }
    return (
      <>
        <div
          className={styles.desc}
        >
          尺寸 {width} x {height}
        </div>
        <div
          className={styles.desc}
        >
          比例 {ratio.join(' : ')}
        </div>
      </>
    )
  }

  return (
    <Card
      className={styles.card}
      data-tmpl-el-id={id}
      size="small"
      title="图片"
      extra={(
        <Button
          type="primary"
          size="small"
          onClick={handleSave}
          disabled={!pageModifys[id]}
          loading={saving}
        >
          保存
        </Button>
      )}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <Space className={styles.hint}>
        <ExclamationCircleOutlined />
        <span className={styles.hintText}>
          选择图片时，尽量与模板图片
          <span className={styles.bold}>尺寸</span>
          或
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
  )
}

const VisiblePanel = (props: EditPanelProps) => {
  const { visibleMap } = props;
  const visibleElements = formatElementList(visibleMap)

  if (!visibleElements.length) {
    return <Empty styles={{ image: { marginTop: 64 } }} />
  }

  return (
    <div>
      {visibleElements.map(info => {
        const { type, id } = info;

        // 图片节点
        if (type === 'img') {
          return (
            <ImgCard key={id} {...props} info={info as ElementInfo<HTMLImageElement>} />
          )
        }
        return null
      })}
    </div>
  )
}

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
  onModify?: (id: string, modifys: ElementModifys) => React.RefObject<PageModifys>;
  onOperateComplete?: (tmplElId: string) => void
}

function EditPanel(props: EditPanelProps) {
  const { pageId, tmplConfig, pageConfig, pageModifys, iframeWin, iframeDoc, visibleMap } = props;
  const [fixedList, setFixedList] = useState<ElementInfo[]>([])

  useMount(() => {
    setTimeout(() => {
      setFixedList([])
      console.log('置顶元素/钉住元素/固定元素 fixedList:', fixedList)
    }, 1000);
  })

  // revokeObjectURL
  useUnmount(() => {
    for (const [key] of localImageData) {
      URL.revokeObjectURL(key)
    }
    localImageData.clear()
  })

  const items: TabsProps['items'] = [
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

  function test() {
    console.log('visibleMap:', visibleMap)
    console.log('tmplConfig:', tmplConfig)
    console.log('pageConfig:', pageConfig)
    console.log('pageModifys:', pageModifys)
    console.log('localImageData:', localImageData)
  }

  if (!iframeWin.current || !iframeDoc.current) {
    return <Spin tip="页面解析中"><div style={{ padding: 200 }} /></Spin>
  }

  return (
    <div className={styles.editPanel}>
      <div className={styles.header}>
        <ToolTwoTone />
        <div data-page-id={pageId} className={styles.title}>编辑面板</div>
      </div>

      <Tabs
        items={items}
        defaultActiveKey={'visible'}
      />

      {isDev && (
        <Button onClick={test} className={styles.testBtn}>
          visibleMap.size: {visibleMap.size}
        </Button>
      )}
    </div>
  )
}

export default EditPanel
