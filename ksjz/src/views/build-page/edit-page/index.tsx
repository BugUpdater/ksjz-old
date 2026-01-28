import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Spin, Splitter } from 'antd';
import { useMount } from 'ahooks';
import { cloneDeep } from 'lodash-es';

import EditPanel from './EditPanel';
import styles from './index.module.scss';
import { getPageId } from '@build-page/utils/common';
import { getPageUrl } from '@build-page/utils/url';
import {
  getTimerManager,
  type TimerManager,
} from '@build-page/utils/animation';
import PostMessageBridge, { type ActionMessage } from '@/utils/messageHandler';
import type { ElementInfo, ModuleConfig } from '@build-page/edit-page/types';
import {
  getPageConfig,
  getTemplateConfig,
  type PageConfig,
  type TemplateConfig,
  type ElementModifys,
  type PageModifys,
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
  });
  messageBridge.on<ActionMessage>('KSJZ_ACTION', (data) => {
    console.log('get KSJZ_ACTION data:', data.actionType, data.payload, data);
    if (data.actionType === 'MODULE_VISIBLE_CHANGE') {
      const { payload } = data;
      payload && listenModuleVisible(payload);
    }
  });
};

const getPageModuleConfig = async (moduleKey: string) => {
  if (!messageBridgeInited) {
    console.warn('messageBridge 未初始化完成，无法获取模块配置');
    return {};
  }

  const rsp = await messageBridge.send<ActionMessage>({
    type: 'KSJZ_ACTION',
    actionType: 'GET_RENDER_DATA',
    payload: { moduleKey },
  });
  if (!rsp) {
    return {};
  }

  const { result: moduleConfig } = rsp;
  return moduleConfig || {};
};

const setPageModuleConfig = async (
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

// setTimeout(async () => {
//   const config = await getPageModuleConfig('video-glightbox__features');
//   console.log('11111 config:', config);
//   const newConfig = {
//     ...config,
//     video: 'assets/img/portfolio/branding-1.jpg',
//   };
//   const rsp = await setPageModuleConfig('video-glightbox__features', newConfig);
//   console.log('22222 set config rsp:', rsp);
//   const resultConfig = await getPageModuleConfig('video-glightbox__features');
//   console.log('3333 resultConfig:', resultConfig);
// }, 5000);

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
  useEffect(() => {
    pageModifysRef.current = pageModifys;
  }, [pageModifys]);

  const iframeWin = useRef<Window>(null);
  const iframeDoc = useRef<Document>(null);
  const [iframeInited, setIframeInited] = useState(false);
  const [visibleMap, setVisibleElements] = useState<Map<string, ElementInfo>>(
    new Map(),
  );

  const [visibleModules, setVisibleModules] = useState<string[]>([]);
  const [moduleConfigs, setModuleConfigs] = useState<Map<string, ModuleConfig>>(
    new Map(),
  );

  const listenModuleVisible = async (info: VisibleChangeInfo) => {
    const { moduleKey, isVisible, acrossSide } = info;
    if (!moduleKey) {
      return;
    }

    const index = visibleModules.indexOf(moduleKey);
    const isExist = index !== -1;

    // 获取模块配置缓存起来
    if (isVisible && !moduleConfigs.has(moduleKey)) {
      const config = await getPageModuleConfig(moduleKey);
      moduleConfigs.set(moduleKey, config);
      setModuleConfigs(new Map(moduleConfigs));
    }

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

  const handleModuleConfigChange = async (
    moduleKey: string,
    moduleConfig: ModuleConfig,
  ) => {
    moduleConfigs.set(moduleKey, moduleConfig);
    setModuleConfigs(new Map(moduleConfigs));
    await setPageModuleConfig(moduleKey, moduleConfig);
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
      win && initMessageBridge(win, listenModuleVisible);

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

  /** 与已保存配置比较，格式化出最终修改内容 */
  const formatPageModifys = (value: PageModifys, id?: string) => {
    const pageModifys = cloneDeep(value);

    Object.entries(pageModifys).forEach(([elId, elModifys]) => {
      if (id && id !== elId) {
        return;
      }

      const savedConfig = savedPageConfig.current.data[elId] || {};

      Object.entries(elModifys).forEach(([prop, modify]) => {
        const { type } = modify;
        if (type === 'set') {
          // 修改后值与已保存值相同，移除该修改记录
          if (modify.value === savedConfig[prop]) {
            delete elModifys[prop];
          }
        } else if (type === 'remove') {
          // 删除的属性在已保存配置中不存在，移除该修改记录
          if (!(prop in savedConfig)) {
            delete elModifys[prop];
          } else {
            // 拿到实际移除的已生效url
            modify.value = savedConfig[prop];
          }
        }
      });

      if (Object.keys(elModifys).length) {
        pageModifys[elId] = elModifys;
      } else {
        delete pageModifys[elId];
      }
    });

    return pageModifys;
  };

  const fetchConfig = async () => {
    const { success, data: pageConfig } = await getPageConfig(pageId);
    if (!success) {
      return;
    }

    // 页面配置
    savedPageConfig.current = pageConfig;
    setPageConfig(cloneDeep(pageConfig));
    // 已有页面修改时，检查并更新修改
    if (Object.keys(pageModifysRef.current)) {
      const newModifys = formatPageModifys(pageModifysRef.current);
      pageModifysRef.current = newModifys;
      setPageModifys(newModifys);
    }

    // 模板配置
    const { success: tmplSuccess, data: tmplConfig } = await getTemplateConfig(
      pageConfig.tmplId,
    );
    tmplSuccess && setTmplConfig(tmplConfig);

    !configInited && setConfigInited(true);
  };

  useMount(fetchConfig);

  const handleModify = (id: string, modifys: ElementModifys) => {
    console.log('接收到修改请求 modifys:', id, modifys);

    // 更新页面配置
    setPageConfig((prev) => {
      const newConfig = { ...prev };
      const elConfig = newConfig.data[id] || {};

      Object.entries(modifys).forEach(([prop, modify]) => {
        const { type } = modify;
        if (type === 'set') {
          elConfig[prop] = modify.value;
        } else if (type === 'remove') {
          delete elConfig[prop];
        }
      });

      newConfig.data[id] = elConfig;

      return newConfig;
    });

    // 保存修改记录，对同个元素同个属性的修改会覆盖旧值(set 和 remove 操作互斥)
    const newModifys = formatPageModifys(
      {
        ...pageModifys,
        [id]: {
          ...(pageModifys[id] || {}),
          ...modifys,
        },
      },
      id,
    );

    pageModifysRef.current = newModifys;
    setPageModifys(newModifys);
  };

  const contextValue: IEditPageContext = {
    pageId,
    pageUrl,
    handleModuleConfigChange,
  };

  return (
    <div className={styles.container}>
      <Splitter>
        <Splitter.Panel>
          <iframe ref={pageIframe} className={styles.iframe} src={pageUrl} />
        </Splitter.Panel>

        <Splitter.Panel collapsible defaultSize={500} min={500} max={'80%'}>
          {iframeInited && configInited ? (
            <EditPageContext value={contextValue}>
              <EditPanel
                pageId={pageId}
                pageUrl={pageUrl}
                tmplConfig={tmplConfig}
                pageConfig={pageConfig}
                pageModifys={pageModifys}
                pageModifysRef={pageModifysRef}
                iframeWin={iframeWin}
                iframeDoc={iframeDoc}
                visibleMap={visibleMap}
                timerManagerRef={timerManagerRef}
                visibleModules={visibleModules}
                moduleConfigs={moduleConfigs}
                onModify={handleModify}
                onOperateComplete={handleOperateComplete}
                onRefresh={fetchConfig}
                onModuleConfigChange={handleModuleConfigChange}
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
