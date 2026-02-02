import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { message, Spin, Splitter } from 'antd';
import { useMount } from 'ahooks';
import { cloneDeep, pick } from 'lodash-es';

import EditPanel from './EditPanel';
import styles from './index.module.scss';
import { getPageId } from '@build-page/utils/common';
import { getPageUrl } from '@build-page/utils/url';
import {
  getTimerManager,
  type TimerManager,
} from '@build-page/utils/animation';
import PostMessageBridge, { type ActionMessage } from '@/utils/messageHandler';
import type {
  ElementInfo,
  ModuleConfig,
  RenderData,
} from '@build-page/edit-page/types';
import {
  getPageConfig,
  getTemplateConfig,
  type PageConfig,
  type TemplateConfig,
  type ElementModifys,
  type PageModifys,
  savePage,
} from '@/services/build-page';
import {
  EditPageContext,
  type IEditPageContext,
} from '@build-page/edit-page/EditPageContext';

const pageId = getPageId();
const pageUrl = getPageUrl(pageId, true);

// 元素可见性阈值 (露出40%即认为可见)
const appearThreshold = 0.4;
// 元素不可见性阈值 (完全隐藏即认为不可见)
const disappearThreshold = 0;

const handleIframeInit = (
  win: Window,
  doc: Document,
  visibleCb: (entry: IntersectionObserverEntry) => void,
) => {
  if (!win || !doc) {
    return;
  }

  const options: IntersectionObserverInit = {
    rootMargin: '0px',
    threshold: [appearThreshold, disappearThreshold],
  };

  const intersectionCallback: IntersectionObserverCallback = (entries) => {
    entries.forEach(visibleCb);
  };

  const observer = new IntersectionObserver(intersectionCallback, options);

  const els = doc.querySelectorAll<HTMLElement>('[data-tmpl-el-id]') || [];

  els.forEach((el) => {
    observer.observe(el);
  });

  return observer;
};

let messageBridge: PostMessageBridge;
let messageBridgeInited = false;

interface VisibleChangeInfo {
  moduleKey: string;
  isVisible: boolean;
  acrossSide: string;
}

const initMessageBridge = (
  win: Window,
  handleMessageBridgeReady: () => void,
  listenModuleVisible: (info: VisibleChangeInfo) => void,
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
    console.log('get KSJZ_ACTION data:', data.actionType, data.payload, data);
    if (data.actionType === 'MODULE_VISIBLE_CHANGE') {
      const { payload } = data;
      payload && listenModuleVisible(payload);
    }
    if (data.actionType === 'ELEMENT_VISIBLE_CHANGE') {
      // const { payload } = data;
      // console.log(
      //   'ELEMENT_VISIBLE_CHANGE payload:',
      //   payload.isVisible,
      //   payload.acrossSide,
      //   payload.info.id,
      //   payload.info.type,
      //   payload,
      // );
    }
  });
};

/**
 * 获取预览页面的模块配置
 */
const getPreviewPageConfig = async (moduleKey?: string) => {
  if (!messageBridgeInited) {
    console.warn('messageBridge 未初始化完成，无法获取模块配置');
    return {};
  }

  const rsp = await messageBridge.send<ActionMessage>({
    type: 'KSJZ_ACTION',
    actionType: 'GET_RENDER_DATA',
    payload: moduleKey ? { moduleKey } : undefined,
  });
  if (!rsp) {
    return {};
  }

  return rsp.result || {};
};

/**
 * 设置预览页面的模块配置
 */
const setPreviewPageConfig = async (
  moduleKey: string,
  moduleConfig: Record<string, any>,
) => {
  if (!messageBridgeInited) {
    console.warn('messageBridge 未初始化完成，无法设置模块配置');
    return;
  }

  await messageBridge.send<ActionMessage>({
    type: 'KSJZ_ACTION',
    actionType: 'SET_RENDER_DATA',
    payload: { moduleKey, moduleConfig },
  });
};

/**
 * 比较新旧页面配置，生成页面修改内容
 */
const generatePageModifys = (
  savedPageConfig: PageConfig,
  pageConfig: PageConfig,
  tmplConfig: TemplateConfig,
  elId?: string,
) => {
  const modifys: PageModifys = {};

  Object.entries(pageConfig.data).forEach(([currentElId, currentElConfig]) => {
    if (elId && elId !== currentElId) {
      return;
    }

    const savedElConfig = savedPageConfig.data[currentElId] || {};
    const elModifys: ElementModifys = {};

    // 检查修改和删除的属性
    Object.entries(currentElConfig).forEach(([prop, value]) => {
      const savedValue = savedElConfig[prop];
      const setRemoveModify = () => {
        elModifys[prop] = {
          type: 'remove',
          value: savedValue,
        };
      };

      const isChanged = typeof value !== 'undefined' && value !== savedValue;

      if (isChanged) {
        const tmplValue = tmplConfig.data[currentElId]?.[prop];
        if (value === tmplValue) {
          // 设置了和模板一样的值，直接使用模板配置，也归为移除自定义页面配置
          setRemoveModify();
        } else {
          elModifys[prop] = {
            type: 'set',
            value,
          };
        }
      }

      const isRemoved =
        typeof value === 'undefined' && typeof savedValue !== 'undefined';

      if (isRemoved) {
        setRemoveModify();
      }
    });

    Object.entries(savedElConfig).forEach(([prop, savedValue]) => {
      if (!(prop in currentElConfig)) {
        elModifys[prop] = {
          type: 'remove',
          value: savedValue,
        };
      }
    });

    if (Object.keys(elModifys).length) {
      modifys[currentElId] = elModifys;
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
  data: {},
  modified: false,
});

function EditPage() {
  const pageIframe = useRef<HTMLIFrameElement>(null);
  const timerManagerRef = useRef<TimerManager>(null);

  const [tmplConfig, setTmplConfig] = useState<TemplateConfig>({
    id: '',
    name: '',
    parseId: '',
    data: {},
  });
  // 已保存的页面配置，用于对比修改
  const savedPageConfig = useRef<PageConfig>(getDefaultPageConfig());
  // 本地实时修改的页面配置
  const [pageConfig, setPageConfig] = useState<PageConfig>(
    getDefaultPageConfig(),
  );
  const [configInited, setConfigInited] = useState(false);

  const [pageModifys, setPageModifys] = useState<PageModifys>({});
  // 存放跨渲染最新的 pageModifys
  const pageModifysRef = useRef(pageModifys);

  const updatePageModifys = (modifys: PageModifys) => {
    pageModifysRef.current = modifys;
    setPageModifys(modifys);
  };

  const iframeWin = useRef<Window>(null);
  const iframeDoc = useRef<Document>(null);
  const [iframeInited, setIframeInited] = useState(false);
  const [visibleMap, setVisibleElements] = useState<Map<string, ElementInfo>>(
    new Map(),
  );

  // 已保存的渲染数据，用于对比修改
  const savedRenderData = useRef<RenderData>({});
  // 本地实时修改的渲染数据
  const [renderData, setRenderData] = useState<RenderData | null>(null);
  const [visibleModules, setVisibleModules] = useState<string[]>([]);

  const handleMessageBridgeReady = async () => {
    if (renderData) {
      return;
    }

    const data = await getPreviewPageConfig();
    savedRenderData.current = data;
    setRenderData(cloneDeep(data));
  };

  const listenModuleVisible = async (info: VisibleChangeInfo) => {
    const { moduleKey, isVisible, acrossSide } = info;
    if (!moduleKey) {
      return;
    }

    const index = visibleModules.indexOf(moduleKey);
    const isExist = index !== -1;

    const newVisibleModules = [...visibleModules];
    if (isVisible && !isExist) {
      // 变为可见
      if (acrossSide === 'top') {
        newVisibleModules.unshift(moduleKey);
      } else {
        newVisibleModules.push(moduleKey);
      }
    } else if (!isVisible && isExist) {
      // 变为不可见
      newVisibleModules.splice(index, 1);
    }
    setVisibleModules(newVisibleModules);
  };

  const deleteVisibleElement = (tmplElId: string) => {
    visibleMap.delete(tmplElId);
    setVisibleElements(new Map(visibleMap));
  };

  const listenElementVisible = (entry: IntersectionObserverEntry) => {
    const { isIntersecting, target, intersectionRatio } = entry;
    const el = target as HTMLElement;
    const { tmplElId: mergedId = '' } = el.dataset;

    if (!mergedId) {
      return;
    }

    mergedId.split(',').forEach((tmplElId) => {
      if (!tmplElId) {
        return;
      }

      const [type] = tmplElId.split('-');

      // into
      if (isIntersecting && intersectionRatio >= appearThreshold) {
        // 待移除元素再次进入可见区域，取消待移除标记
        if (visibleMap.has(tmplElId)) {
          visibleMap.get(tmplElId)!.waitDeleteAfterOperate = false;
          // 不要 setVisibleElements(new Map(visibleMap)) 触发重新渲染后组件的visibleMap不是同一个引用，导致操作中状态丢失
          return;
        }

        visibleMap.set(tmplElId, {
          id: tmplElId,
          el,
          type: type as ElementInfo['type'],
        });
        setVisibleElements(new Map(visibleMap));
        return;
      }

      // out
      if (
        (!isIntersecting || intersectionRatio <= disappearThreshold) &&
        visibleMap.has(tmplElId)
      ) {
        // --> 注释掉，这种方式不好判断什么时候移除元素，采用hover卡片判断是否操作中状态来处理
        // 被css隐藏的不处理，处理 Swiper 这种场景
        // const { width, height } = entry.rootBounds || {}
        // const isHiddenByCSS = width === 0 || height === 0
        // if (isHiddenByCSS) {
        //   return
        // }

        // 操作中不移除，添加待移除标记
        if (visibleMap.get(tmplElId)!.operating) {
          console.log(
            '元素正在操作中，暂不移除 visibleMap 元素:',
            tmplElId,
            el,
          );
          visibleMap.get(tmplElId)!.waitDeleteAfterOperate = true;
          // 不要 setVisibleElements(new Map(visibleMap)) 触发重新渲染后组件的visibleMap不是同一个引用，导致操作中状态丢失
          return;
        }

        deleteVisibleElement(tmplElId);
      }
    });
  };

  // 之前因为操作中没有移除，操作完成后再移除
  const handleOperateComplete = (tmplElId: string) => {
    const info = visibleMap.get(tmplElId);
    if (info && info.waitDeleteAfterOperate) {
      console.log('操作完成，移除 visibleMap 元素:', tmplElId, info.el);
      deleteVisibleElement(tmplElId);
    }
  };

  // 实测发现有 operating 为 false 且 waitDeleteAfterOperate 为 true 的元素没有成功移除
  // 原因不明，增加定时器定时检查
  useEffect(() => {
    const timer = setInterval(() => {
      const deadElements = [...visibleMap.values()].filter(
        (info) => !info.operating && info.waitDeleteAfterOperate,
      );
      deadElements.forEach((info) => {
        deleteVisibleElement(info.id);
      });
    }, 500);

    return () => {
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    let observer: IntersectionObserver | null = null;

    const iframeEl = pageIframe.current;
    if (iframeEl) {
      const { contentWindow: win } = iframeEl;
      iframeWin.current = win;

      // 跨域时，后面的load事件不会触发，拿到 win对象就初始化 PostMessageBridge
      win &&
        initMessageBridge(win, handleMessageBridgeReady, listenModuleVisible);

      win?.addEventListener('load', () => {
        // doc 在上面跟 win一起获取，会得到 about: blank 的初始文档，要放load这里
        const { contentDocument: doc } = iframeEl;
        iframeDoc.current = doc;

        observer = handleIframeInit(win, doc!, listenElementVisible) || null;

        setIframeInited(true);
      });
    }

    return () => {
      if (observer) {
        observer.disconnect();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchConfig = async () => {
    const { success, data: pageConfig } = await getPageConfig(pageId);
    if (!success) {
      return;
    }

    // 页面配置
    savedPageConfig.current = pageConfig;
    setPageConfig(cloneDeep(pageConfig));
    updatePageModifys({});

    // 模板配置
    const { success: tmplSuccess, data: tmplConfig } = await getTemplateConfig(
      pageConfig.tmplId,
    );
    tmplSuccess && setTmplConfig(tmplConfig);

    !configInited && setConfigInited(true);
  };

  useMount(fetchConfig);

  const handleModuleConfigChange = async (
    moduleKey: string,
    moduleConfig: ModuleConfig,
  ) => {
    const newRenderData = {
      ...renderData,
      [moduleKey]: moduleConfig || {},
    };
    setRenderData(newRenderData);

    await setPreviewPageConfig(moduleKey, moduleConfig);
  };

  // 监听单个元素配置修改
  const handleElPageConfigChange = (
    elId: string,
    elPageConfig: Record<string, any>,
  ) => {
    const newPageConfig = {
      ...pageConfig,
      data: {
        ...pageConfig.data,
        [elId]: elPageConfig || {},
      },
    };
    setPageConfig(newPageConfig);

    const newModifys = generatePageModifys(
      savedPageConfig.current,
      newPageConfig,
      tmplConfig,
      elId,
    );
    updatePageModifys(newModifys);
  };

  // 保存页面，传入 elId 仅保存对应元素的配置
  const handleSavePage = async (elId?: string) => {
    // 用 pageModifysRef.current 以获取最新 pageModifys
    // (比如 上传图片后用图片url setPageModifys，如果马上保存，这里直接拿 pageModifys 仍然是 blob:链接)
    const modifysToSave = elId
      ? pick(pageModifysRef.current, elId)
      : pageModifysRef.current;

    if (!Object.keys(modifysToSave).length) {
      return;
    }

    try {
      const { success } = await savePage(pageId, modifysToSave);
      if (success) {
        // 不直接触发刷新请求最新置，防止并发操作时被其它来源的修改弄乱当前配置和对应修改
        if (elId) {
          savedPageConfig.current.data[elId] = pageConfig.data[elId];
          delete pageModifysRef.current[elId];
          updatePageModifys({ ...pageModifysRef.current });
        } else {
          savedPageConfig.current.data = pageConfig.data;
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
    renderData: renderData!,
    handleModuleConfigChange,
    handleElPageConfigChange,
    handleSavePage,
  };

  return (
    <div className={styles.container}>
      <Splitter>
        <Splitter.Panel>
          <iframe ref={pageIframe} className={styles.iframe} src={pageUrl} />
        </Splitter.Panel>

        <Splitter.Panel collapsible defaultSize={500} min={500} max={'80%'}>
          {iframeInited && configInited && renderData ? (
            <EditPageContext value={contextValue}>
              <EditPanel
                pageId={pageId}
                pageUrl={pageUrl}
                tmplConfig={tmplConfig}
                pageConfig={pageConfig}
                pageModifys={pageModifys}
                iframeWin={iframeWin}
                iframeDoc={iframeDoc}
                visibleMap={visibleMap}
                timerManagerRef={timerManagerRef}
                visibleModules={visibleModules}
                onOperateComplete={handleOperateComplete}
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
