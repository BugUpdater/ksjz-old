import { useLayoutEffect, useRef, useState } from 'react';
import { Splitter } from 'antd';

import EditPanel from './EditPanel';
import styles from './index.module.scss'
import { getPageId, isDev } from "@build-page/utils/common"
import { getPageUrl } from '@build-page/utils/url';
import type { ElementInfo } from './types';

const pageId = getPageId()
const pageUrl = process.env.NODE_ENV === 'production' ? getPageUrl(pageId) : '/test-edit-page/'

const markTagIds = new Set()

// 元素可见性阈值 (露出40%即认为可见)
const appearThreshold = 0.4
// 元素不可见性阈值 (完全隐藏即认为不可见)
const disappearThreshold = 0

const handleIframeInit = (win: Window, doc: Document, visibleCb: (entry: IntersectionObserverEntry) => void) => {
  if (!win || !doc) {
    return
  }

  const options: IntersectionObserverInit = {
    rootMargin: "0px",
    threshold: [appearThreshold, disappearThreshold],
  };

  const intersectionCallback: IntersectionObserverCallback = (entries) => {
    entries.forEach(visibleCb);
  };

  const observer = new IntersectionObserver(intersectionCallback, options);

  const els = doc.querySelectorAll<HTMLElement>('[data-tmpl-el-id]') || []

  els.forEach(el => {
    observer.observe(el)

    // test
    if (isDev) {
      const tmplElId = el.dataset.tmplElId || ''
      if (markTagIds.has(tmplElId)) {
        return
      }

      const tag = document.createElement('span')
      tag.innerText = tmplElId
      el.parentElement?.insertBefore(tag, el)

      markTagIds.add(tmplElId)
    }
  })

  return observer
}

function EditPage() {
  const pageIframe = useRef<HTMLIFrameElement>(null)
  const iframeWin = useRef<Window>(null)
  const iframeDoc = useRef<Document>(null)
  const [visibleMap, setVisibleElements] = useState<Map<string, ElementInfo>>(new Map())


  const listenElementVisible = (entry: IntersectionObserverEntry) => {
    const { isIntersecting, target: _target, intersectionRatio } = entry
    const target = _target as HTMLElement
    const { tmplElId = '' } = target.dataset
    const [type] = tmplElId.split('-')

    if (isIntersecting && intersectionRatio >= appearThreshold) {
      // into
      visibleMap.set(tmplElId, {
        id: tmplElId,
        el: target,
        type,
      })
      setVisibleElements(new Map(visibleMap))
    } else if ((!isIntersecting || intersectionRatio <= disappearThreshold) && visibleMap.get(tmplElId)) {
      // out
      visibleMap.delete(tmplElId)
      setVisibleElements(new Map(visibleMap))
    }
  }

  useLayoutEffect(() => {
    let observer: IntersectionObserver | null = null

    const iframeEl = pageIframe.current
    if (iframeEl) {
      const { contentWindow: win } = iframeEl
      iframeWin.current = win

      win?.addEventListener('load', () => {
        // doc 在上面跟 win一起获取，会得到 about: blank 的初始文档，要放load这里
        const { contentDocument: doc } = iframeEl
        iframeDoc.current = doc

        observer = handleIframeInit(win, doc!, listenElementVisible) || null
      })
    }

    return () => {
      if (observer) {
        observer.disconnect()
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={styles.container}>
      <Splitter>
        <Splitter.Panel>
          <iframe ref={pageIframe} className={styles.iframe} src={pageUrl} />
        </Splitter.Panel>

        <Splitter.Panel collapsible defaultSize={500} min={500} max={'80%'}>
          <EditPanel
            pageId={pageId}
            pageUrl={pageUrl}
            iframeWin={iframeWin}
            iframeDoc={iframeDoc}
            visibleMap={visibleMap}
          />
        </Splitter.Panel>
      </Splitter>
    </div>
  )
}

export default EditPage
