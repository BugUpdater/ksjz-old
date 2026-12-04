import { useLayoutEffect, useRef, useState } from 'react';
import { message, Spin, Splitter } from 'antd';
import { cloneDeep, isEqual } from 'lodash-es';

import EditPanel from './EditPanel';
import styles from './index.module.scss';
import {
  getPageId,
  getRenderDataFromConfig,
  isPageModule,
} from '@build-page/utils/common';
import { getPageUrl, isBlobUrl } from '@build-page/utils/url';
import PostMessageBridge, {
  createBlobUrlData,
  type ActionMessage,
} from '@/utils/messageHandler';
// import { useNextTick } from '@/hooks/useNextTick';
import type {
  ModuleConfig,
  RenderData,
  PageConfig,
  TmplConfig,
  ModuleModifys,
  PageModifys,
  PageType,
  GetPreviewPageRenderData,
  SetPreviewPageRenderData,
} from '@build-page/types';
import { getTemplateConfig, savePage } from '@/services/build-page';
import {
  EditPageContext,
  type IEditPageContext,
} from '@build-page/edit-page/EditPageContext';

const pageId = getPageId();
const pageUrl = getPageUrl(pageId, { isEditMode: true });

let messageBridge: PostMessageBridge;
let messageBridgeInited = false;

interface VisibleChangeInfo {
  list: string[];
  isVisible: boolean;
  acrossSide: string;
  key: string;
}

const initMessageBridge = (
  win: Window,
  handleMessageBridgeReady: () => void,
  listenModuleVisibleRef: React.RefObject<
    ((info: VisibleChangeInfo) => void) | null
  >,
) => {
  if (!win || messageBridge) {
    return;
  }

  messageBridge = new PostMessageBridge(win, [
    new URL(pageUrl, location.href).origin,
  ]);
  messageBridge.on('KSJZ_READY', () => {
    messageBridgeInited = true;
    handleMessageBridgeReady();
  });
  messageBridge.on<ActionMessage>('KSJZ_ACTION', (data) => {
    if (data.actionType === 'MODULE_VISIBLE_CHANGE') {
      const { payload } = data;
      payload && listenModuleVisibleRef.current?.(payload);
      return;
    }
  });
};

/**
 * 获取预览页面的配置
 */
const getPreviewPageConfig = async () => {
  if (!messageBridgeInited) {
    console.warn('messageBridge 未初始化完成');
    return {};
  }

  const rsp = await messageBridge.send<ActionMessage>({
    type: 'KSJZ_ACTION',
    actionType: 'GET_PAGE_CONFIG',
  });
  return rsp?.result || {};
};

/**
 * 设置预览页面的渲染数据
 */
const setPreviewPageRenderData: SetPreviewPageRenderData = async (
  data: RenderData | string,
  moduleConfig?: ModuleConfig,
) => {
  if (!messageBridgeInited) {
    console.warn('messageBridge 未初始化完成');
    return;
  }

  await messageBridge.send<ActionMessage>({
    type: 'KSJZ_ACTION',
    actionType: 'SET_RENDER_DATA',
    payload:
      typeof data === 'string'
        ? { moduleKey: data, moduleConfig: moduleConfig! }
        : { renderData: data },
  });
};

/**
 * 获取预览页面的 渲染数据
 * @param moduleKey 可选，返回指定模块配置
 */
const getPreviewPageRenderData: GetPreviewPageRenderData = async (
  moduleKey?: string,
) => {
  if (!messageBridgeInited) {
    console.warn('messageBridge 未初始化完成');
    return;
  }

  const rsp = await messageBridge.send<ActionMessage>({
    type: 'KSJZ_ACTION',
    actionType: 'GET_RENDER_DATA',
    payload: { moduleKey },
  });
  return rsp?.result || {};
};

/**
 * 设置预览页面的元素属性
 */
const setPreviewPageElAttribute = async (
  tmplElId: string,
  attr: string,
  value: any,
  /** value 入参为 blobUrl 时，用这个字段传入 mimeType */
  blobUrlMimeType?: string,
) => {
  if (!messageBridgeInited) {
    console.warn('messageBridge 未初始化完成');
    return;
  }

  const valueData =
    isBlobUrl(value) && blobUrlMimeType
      ? createBlobUrlData('value', value, blobUrlMimeType)
      : { value };
  await messageBridge.send<ActionMessage>({
    type: 'KSJZ_ACTION',
    actionType: 'SET_ELEMENT_ATTRIBUTE',
    payload: {
      tmplElId,
      attr,
      ...valueData,
    },
  });
};

/**
 * 设置预览页面的文本节点值
 */
const setPreviewPageTextNodeValue = async (
  tmplElId: string,
  index: number,
  text: string,
) => {
  if (!messageBridgeInited) {
    console.warn('messageBridge 未初始化完成');
    return;
  }

  await messageBridge.send<ActionMessage>({
    type: 'KSJZ_ACTION',
    actionType: 'SET_TEXT_NODE_VALUE',
    payload: { tmplElId, index, text },
  });
};

/**
 * 设置预览页面的高亮框
 */
const setPreviewPageHighlightRect = async (
  key: string,
  textNodeIndex?: number,
) => {
  if (!messageBridgeInited) {
    console.warn('messageBridge 未初始化完成');
    return;
  }

  const keyField = isPageModule(key) ? 'moduleKey' : 'tmplElId';
  await messageBridge.send<ActionMessage>({
    type: 'KSJZ_ACTION',
    actionType: 'ADD_HIGHLIGHT_RECT',
    payload: { [keyField]: key, textNodeIndex },
  });
};

/**
 * 移除预览页面的高亮框
 */
const removePreviewPageHighlightRect = async () => {
  if (!messageBridgeInited) {
    console.warn('messageBridge 未初始化完成');
    return;
  }

  await messageBridge.send<ActionMessage>({
    type: 'KSJZ_ACTION',
    actionType: 'REMOVE_ALL_HIGHLIGHT_RECT',
  });
};

/**
 * 暂停预览页面的动画
 */
const pausePreviewPageAnimation = async () => {
  if (!messageBridgeInited) {
    console.warn('messageBridge 未初始化完成');
    return;
  }

  await messageBridge.send<ActionMessage>({
    type: 'KSJZ_ACTION',
    actionType: 'PAUSE_ALL_ANIMATION',
  });
};

/**
 * 比较新旧页面配置，生成页面修改内容
 */
const generatePageModifys = (
  savedRenderData: RenderData,
  renderData: RenderData,
) => {
  const modifys: PageModifys = {};

  Object.entries(renderData).forEach(([moduleKey, currentModuleConfig]) => {
    const savedModuleConfig = savedRenderData[moduleKey] || {};
    const moduleModifys: ModuleModifys = {};

    // 检查修改和删除的属性
    Object.entries(currentModuleConfig).forEach(([prop, value]) => {
      const savedValue = savedModuleConfig[prop];

      const isChanged =
        typeof value !== 'undefined' && !isEqual(value, savedValue);

      if (isChanged) {
        moduleModifys[prop] = {
          type: 'set',
          value,
        };
      }

      const isRemoved =
        typeof value === 'undefined' && typeof savedValue !== 'undefined';

      if (isRemoved) {
        moduleModifys[prop] = {
          type: 'remove',
          value: savedValue,
        };
      }
    });

    Object.entries(savedModuleConfig).forEach(([prop, savedValue]) => {
      if (!(prop in currentModuleConfig)) {
        moduleModifys[prop] = {
          type: 'remove',
          value: savedValue,
        };
      }
    });

    if (Object.keys(moduleModifys).length) {
      modifys[moduleKey] = moduleModifys;
    }
  });

  return modifys;
};

const getDefaultPageConfig = (): PageConfig => ({
  id: '',
  name: '',
  tmplId: '',
  tmplName: '',
  userId: '',
  createTime: 0,
  updateTime: 0,
  data: {},
  domains: [],
  modified: false,
});

function EditPage() {
  const pageIframe = useRef<HTMLIFrameElement>(null);

  const [pageType, setPageType] = useState<PageType>('page');
  const [tmplConfig, setTmplConfig] = useState<TmplConfig>({
    id: '',
    name: '',
    createTime: 0,
    updateTime: 0,
    data: {},
  });
  const [pageConfig, setPageConfig] = useState<PageConfig>(
    getDefaultPageConfig(),
  );
  const [configInited, setConfigInited] = useState(false);

  const [visibleModules, setVisibleModules] = useState<string[]>([]);

  const listenModuleVisibleRef =
    useRef<(info: VisibleChangeInfo) => void>(null);

  listenModuleVisibleRef.current = (info: VisibleChangeInfo) =>
    setVisibleModules(info.list);

  // 已保存的渲染数据，用于对比修改
  const savedRenderData = useRef<RenderData>({});
  // 本地实时修改的渲染数据
  const [renderData, setRenderData] = useState<RenderData>(null!);

  // savedRenderData 和 renderData 比较出的修改内容
  const [pageModifys, setPageModifys] = useState<PageModifys>({});

  const handleMessageBridgeReady = async () => {
    if (renderData) {
      return;
    }

    const result = await getPreviewPageConfig();
    if (!result) {
      return;
    }

    const { pageType, tmplConfig, pageConfig } = result;

    const data = getRenderDataFromConfig(pageType, tmplConfig, pageConfig);
    savedRenderData.current = data;
    setRenderData(cloneDeep(data));

    setPageType(pageType);

    if (pageType === 'tmpl') {
      setTmplConfig(tmplConfig);
    } else {
      setPageConfig(pageConfig);

      const { success: tmplSuccess, data: tmplConfig } =
        await getTemplateConfig(pageConfig.tmplId);
      tmplSuccess && setTmplConfig(tmplConfig);
    }

    !configInited && setConfigInited(true);
  };

  useLayoutEffect(() => {
    const iframeEl = pageIframe.current;
    if (iframeEl) {
      const { contentWindow } = iframeEl;

      // 跨域时，iframe contentWindow 的 load事件不会触发，拿到 win对象就初始化 PostMessageBridge
      contentWindow &&
        initMessageBridge(
          contentWindow,
          handleMessageBridgeReady,
          listenModuleVisibleRef,
        );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRenderDataChange = async (renderData: RenderData) => {
    setRenderData(renderData);
    await setPreviewPageRenderData(renderData);

    const newPageModifys = generatePageModifys(
      savedRenderData.current,
      renderData,
    );
    setPageModifys(newPageModifys);
    return newPageModifys;
  };

  // const nextTick = useNextTick();

  // 保存页面
  // (手动传modifys和data入参用于在 状态更新前提前传入最新状态 等场景)
  // 比如 上传图片后用图片url setPageModifys，如果马上保存，这里直接拿 pageModifys 仍然是 blob:链接
  // -- await nextTick() 无效，后续有空再研究...
  const handleSavePage = async (
    modifys: PageModifys = pageModifys,
    data: RenderData = renderData,
  ) => {
    if (!modifys || !Object.keys(modifys).length) {
      return;
    }

    try {
      const { success } = await savePage(pageId, modifys);
      if (success) {
        // 已保存的模块，后续状态更新会假设保存期间对应模块无新增修改
        const savedModuleKeys = Object.keys(modifys);

        // 不直接触发刷新请求最新置，防止并发操作时被其它来源的修改弄乱当前配置和对应修改
        savedModuleKeys.forEach((key) => {
          savedRenderData.current[key] = data[key];
        });
        setPageModifys((pre) => {
          const newPageModifys = { ...pre };
          savedModuleKeys.forEach((key) => {
            delete newPageModifys[key];
          });
          return newPageModifys;
        });
        message.success('保存成功');
      }
    } catch (error) {
      console.error('handleSavePage error:', error);
    }
  };

  const contextValue: IEditPageContext = {
    pageId,
    pageUrl,
    pageType,
    tmplConfig,
    pageConfig,
    renderData: renderData!,
    pageModifys,
    handleRenderDataChange,
    handleSavePage,
    setPreviewPageElAttribute,
    setPreviewPageTextNodeValue,
    setPreviewPageHighlightRect,
    removePreviewPageHighlightRect,
    pausePreviewPageAnimation,
    getPreviewPageRenderData,
  };

  return (
    <div className={styles.container}>
      <Splitter>
        <Splitter.Panel>
          <iframe ref={pageIframe} className={styles.iframe} src={pageUrl} />
        </Splitter.Panel>

        <Splitter.Panel collapsible defaultSize={500} min={500} max={'80%'}>
          {configInited && renderData ? (
            <EditPageContext value={contextValue}>
              <EditPanel visibleModules={visibleModules} />
            </EditPageContext>
          ) : (
            <Spin tip='页面解析中'>
              <div style={{ padding: 200 }} />
            </Spin>
          )}
        </Splitter.Panel>
      </Splitter>
    </div>
  );
}

export default EditPage;
