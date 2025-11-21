import { useLayoutEffect, useRef, useState } from 'react';
import { Button, Splitter } from 'antd';

import EditPanel from './EditPanel';
import styles from './index.module.scss'
import { getPageId, isDev } from "@build-page/utils/common"
import { getPageUrl } from '@build-page/utils/url';

const pageId = getPageId()
const pageUrl = process.env.NODE_ENV === 'production' ? getPageUrl(pageId) : '/test-edit-page/'

const markTagIds = new Set()

const handleIframeInit = (win: Window, doc: Document, visibleCb: (entry: IntersectionObserverEntry) => void) => {
  console.log('win:', win)
  const options = {
    rootMargin: "0px",
    threshold: 0.8,
  };

  const intersectionCallback: IntersectionObserverCallback = (entries) => {
    entries.forEach(visibleCb);
  };

  const observer = new IntersectionObserver(intersectionCallback, options);

  const els = doc.querySelectorAll<HTMLElement>('[data-tmpl-el-id]') || []
  console.log('els.length:', els.length)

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

interface ElementInfo {
  id: string;
  el: HTMLElement;
  boundingClientRect: DOMRectReadOnly
}

function EditPage() {
  const pageIframe = useRef<HTMLIFrameElement>(null)
  const iframeWin = useRef<Window>(null)
  const iframeDoc = useRef<Document>(null)
  const [visibleMap, setVisibleElements] = useState<Map<string, ElementInfo>>(new Map())
  const visibleElements = [...visibleMap.values()].sort(
    (info1, info2) => info1.boundingClientRect.top - info2.boundingClientRect.top
  )

  const listenElementVisible = (entry: IntersectionObserverEntry) => {
    const { isIntersecting, target: _target, boundingClientRect } = entry
    const target = _target as HTMLElement
    const { tmplElId = '' } = target.dataset

    if (isIntersecting) {
      // into
      visibleMap.set(tmplElId, {
        id: tmplElId,
        el: target,
        boundingClientRect,
      })
      setVisibleElements(new Map(visibleMap))
    } else {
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

        observer = handleIframeInit(win, doc!, listenElementVisible)
      })
    }

    return () => {
      if (observer) {
        observer.disconnect()
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function test() {
    console.log('visibleMap:', visibleMap)
  }

  console.log('pageUrl:', pageUrl)

  return (
    <div className={styles.container}>
      <Splitter>
        <Splitter.Panel>
          <iframe ref={pageIframe} className={styles.iframe} src={pageUrl} />
        </Splitter.Panel>

        <Splitter.Panel collapsible defaultSize={400} min={400} max={'80%'}>
          {isDev && (
            <Button onClick={test}>
              visibleMap.size: {visibleMap.size}
            </Button>
          )}

          {visibleElements.map(info => (
            <div key={info.id}>
              <img width={200} src={new URL(info.el.getAttribute('src') || '', pageUrl.startsWith('http') ? pageUrl : new URL(pageUrl, location.href).toString()).toString()} />
            </div>
          ))}

          <EditPanel pageId={pageId} data="666" />
        </Splitter.Panel>
      </Splitter>
    </div>
  )
}

export default EditPage
