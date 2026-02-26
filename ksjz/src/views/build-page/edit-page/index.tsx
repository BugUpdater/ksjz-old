import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { message, Spin, Splitter } from 'antd';
import { cloneDeep, isEqual, pick } from 'lodash-es';

import EditPanel from './EditPanel';
import styles from './index.module.scss';
import {
  getPageId,
  getRenderDataFromConfig,
  isPageModule,
} from '@build-page/utils/common';
import { getPageUrl } from '@build-page/utils/url';
import {
  getTimerManager,
  type TimerManager,
} from '@build-page/utils/animation';
import PostMessageBridge, { type ActionMessage } from '@/utils/messageHandler';
import type {
  ModuleConfig,
  RenderData,
  PageConfig,
  TmplConfig,
  ModuleModifys,
  PageModifys,
  PageType,
} from '@build-page/types';
import { getTemplateConfig, savePage } from '@/services/build-page';
import {
  EditPageContext,
  type IEditPageContext,
} from '@build-page/edit-page/EditPageContext';

const pageId = getPageId();
const pageUrl = getPageUrl(pageId, true);

let messageBridge: PostMessageBridge;
let messageBridgeInited = false;

type VisibleChangeInfo<T extends Record<string, any> = object> = {
  isVisible: boolean;
  acrossSide: string;
} & {
  [P in keyof T]: T[P];
};

type ModuleVisibleChangeInfo = VisibleChangeInfo<{
  moduleKey: string;
}>;

type ElementVisibleChangeInfo = VisibleChangeInfo<{
  tmplElId: string;
}>;

const initMessageBridge = (
  win: Window,
  handleMessageBridgeReady: () => void,
  listenModuleVisibleRef: React.RefObject<
    ((info: ModuleVisibleChangeInfo) => void) | null
  >,
  listenElementVisibleRef: React.RefObject<
    ((info: ElementVisibleChangeInfo) => void) | null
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

    if (data.actionType === 'ELEMENT_VISIBLE_CHANGE') {
      const { payload } = data;
      payload && listenElementVisibleRef.current?.(payload);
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
 * 设置预览页面的模块配置
 */
const setPreviewPageModuleConfig = async (
  moduleKey: string,
  moduleConfig: Record<string, any>,
) => {
  if (!messageBridgeInited) {
    console.warn('messageBridge 未初始化完成');
    return;
  }

  await messageBridge.send<ActionMessage>({
    type: 'KSJZ_ACTION',
    actionType: 'SET_RENDER_DATA',
    payload: { moduleKey, moduleConfig },
  });
};

/**
 * 设置预览页面的元素属性
 */
const setPreviewPageElAttribute = async (
  tmplElId: string,
  attr: string,
  value: any,
) => {
  if (!messageBridgeInited) {
    console.warn('messageBridge 未初始化完成');
    return;
  }

  await messageBridge.send<ActionMessage>({
    type: 'KSJZ_ACTION',
    actionType: 'SET_ELEMENT_ATTRIBUTE',
    payload: { tmplElId, attr, value },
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
  tmplElId: string,
  textNodeIndex?: number,
) => {
  if (!messageBridgeInited) {
    console.warn('messageBridge 未初始化完成');
    return;
  }

  await messageBridge.send<ActionMessage>({
    type: 'KSJZ_ACTION',
    actionType: 'ADD_HIGHLIGHT_RECT',
    payload: { tmplElId, textNodeIndex },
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
 * 比较新旧页面配置，生成页面修改内容
 */
const generatePageModifys = (
  savedRenderData: RenderData,
  renderData: RenderData,
  moduleKey?: string,
) => {
  const modifys: PageModifys = {};

  Object.entries(renderData).forEach(
    ([currentModuleKey, currentModuleConfig]) => {
      if (moduleKey && moduleKey !== currentModuleKey) {
        return;
      }

      const savedModuleConfig = savedRenderData[currentModuleKey] || {};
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
        modifys[currentModuleKey] = moduleModifys;
      }
    },
  );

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
  modified: false,
});

function EditPage() {
  const pageIframe = useRef<HTMLIFrameElement>(null);
  const timerManagerRef = useRef<TimerManager>(null);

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

  const iframeWin = useRef<Window>(null);
  const iframeDoc = useRef<Document>(null);

  const [visibleModules, setVisibleModules] = useState<string[]>([]);
  const [visibleElements, setVisibleElements] = useState<string[]>([]);

  const listenModuleVisibleRef =
    useRef<(info: ModuleVisibleChangeInfo) => void>(null);
  const listenElementVisibleRef =
    useRef<(info: ElementVisibleChangeInfo) => void>(null);

  // 已保存的渲染数据，用于对比修改
  const savedRenderData = useRef<RenderData>({});
  // 本地实时修改的渲染数据
  const [renderData, setRenderData] = useState<RenderData>(null!);

  // savedRenderData 和 renderData 比较出的修改内容
  const [pageModifys, setPageModifys] = useState<PageModifys>({});
  // 存放跨渲染最新的 pageModifys
  const pageModifysRef = useRef(pageModifys);

  const updatePageModifys = (modifys: PageModifys) => {
    pageModifysRef.current = modifys;
    setPageModifys(modifys);
  };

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

  const getListenVisibleCallback = (targetType: 'module' | 'element') => {
    const list = targetType === 'module' ? visibleModules : visibleElements;
    const setList =
      targetType === 'module' ? setVisibleModules : setVisibleElements;

    return (info: ModuleVisibleChangeInfo | ElementVisibleChangeInfo) => {
      const key =
        targetType === 'module'
          ? (info as ModuleVisibleChangeInfo).moduleKey
          : (info as ElementVisibleChangeInfo).tmplElId;
      if (!key) {
        return;
      }

      const index = list.indexOf(key);
      const isExist = index !== -1;

      const newList = [...list];

      const { isVisible, acrossSide } = info;
      if (isVisible && !isExist) {
        // 变为可见
        if (acrossSide === 'top') {
          newList.unshift(key);
        } else {
          newList.push(key);
        }
      } else if (!isVisible && isExist) {
        // 变为不可见
        newList.splice(index, 1);
      }
      setList(newList);
    };
  };

  listenModuleVisibleRef.current = getListenVisibleCallback('module');
  listenElementVisibleRef.current = getListenVisibleCallback('element');

  useEffect(() => {
    const iframeEl = pageIframe.current;
    if (iframeEl) {
      iframeEl.onload = function () {
        if (iframeWin.current) {
          const timerManager = getTimerManager(iframeWin.current);
          timerManagerRef.current = timerManager;
          console.log('timerManager installed!', timerManager);
          timerManager.pauseAll();
        }
      };
    }
  }, []);

  useLayoutEffect(() => {
    const iframeEl = pageIframe.current;
    if (iframeEl) {
      const { contentWindow: win } = iframeEl;
      iframeWin.current = win;

      // 跨域时，后面的load事件不会触发，拿到 win对象就初始化 PostMessageBridge
      win &&
        initMessageBridge(
          win,
          handleMessageBridgeReady,
          listenModuleVisibleRef,
          listenElementVisibleRef,
        );

      win?.addEventListener('load', () => {
        // doc 在上面跟 win一起获取，会得到 about: blank 的初始文档，要放load这里
        const { contentDocument: doc } = iframeEl;
        iframeDoc.current = doc;
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleModuleConfigChange = async (
    moduleKey: string,
    moduleConfig: ModuleConfig,
  ) => {
    const newRenderData = {
      ...renderData,
      [moduleKey]: moduleConfig || {},
    };
    setRenderData(newRenderData);

    if (isPageModule(moduleKey)) {
      await setPreviewPageModuleConfig(moduleKey, moduleConfig);
    }

    const newModifys = generatePageModifys(
      savedRenderData.current,
      newRenderData,
      moduleKey,
    );
    updatePageModifys(newModifys);
  };

  // 保存页面，传入 moduleKey 仅保存对应模块的配置
  const handleSavePage = async (moduleKey?: string) => {
    // 用 pageModifysRef.current 以获取最新 pageModifys
    // (比如 上传图片后用图片url setPageModifys，如果马上保存，这里直接拿 pageModifys 仍然是 blob:链接)
    const modifysToSave = moduleKey
      ? pick(pageModifysRef.current, moduleKey)
      : pageModifysRef.current;

    if (!Object.keys(modifysToSave).length) {
      return;
    }

    try {
      const { success } = await savePage(pageId, modifysToSave);
      if (success) {
        // 不直接触发刷新请求最新置，防止并发操作时被其它来源的修改弄乱当前配置和对应修改
        if (moduleKey) {
          savedRenderData.current[moduleKey] = renderData[moduleKey];
          delete pageModifysRef.current[moduleKey];
          updatePageModifys({ ...pageModifysRef.current });
        } else {
          savedRenderData.current = renderData;
          updatePageModifys({});
        }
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
    handleModuleConfigChange,
    handleSavePage,
    setPreviewPageElAttribute,
    setPreviewPageTextNodeValue,
    setPreviewPageHighlightRect,
    removePreviewPageHighlightRect,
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
              <EditPanel
                iframeWin={iframeWin}
                iframeDoc={iframeDoc}
                timerManagerRef={timerManagerRef}
                visibleModules={visibleModules}
                visibleElements={visibleElements}
              />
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
