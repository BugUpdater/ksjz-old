import { useState } from "react";
import { useMount } from "ahooks";
import { Button } from "antd";
import { isDev } from "@build-page/utils/common"
import { toAbsoluteUrl } from '@build-page/utils/url';

import type { ElementInfo } from "./types";
// import styles from './EditPanel.module.scss'

const getElTop = (id: string, doc: Document = window.document) => {
  return doc.querySelector(`[data-tmpl-el-id="${id}"]`)?.getBoundingClientRect().top || Infinity
}

const formatElementList = (visibleMap: Map<string, ElementInfo>, doc: Document | null) => {
  const list = [...visibleMap.values()]
  return list.sort(
    ({ id: id1 }, { id: id2 }) => {
      if (!doc) {
        return 0
      }
      return getElTop(id1, doc) - getElTop(id2, doc)
    }
  )
}

interface EditPanelProps {
  pageId: string;
  pageUrl: string;
  iframeWin: React.RefObject<Window | null>;
  iframeDoc: React.RefObject<Document | null>;
  visibleMap: Map<string, ElementInfo>;
}

function EditPanel(props: EditPanelProps) {
  const { pageId, pageUrl, iframeWin, iframeDoc, visibleMap } = props;
  const visibleElements = formatElementList(visibleMap, iframeDoc.current)

  const [fixedList, setFixedList] = useState<ElementInfo[]>([])

  useMount(() => {
    setTimeout(() => {
      setFixedList([])
      console.log('置顶元素/钉住元素/固定元素 fixedList:', fixedList)
    }, 1000);
  })

  function test() {
    console.log('visibleMap:', visibleMap)
  }

  if (!iframeWin.current || !iframeDoc.current) {
    return null
  }

  return (
    <div>
      <div>编辑面板</div>
      <div>pageId: {pageId}</div>
      {visibleElements.map(info => (
        <div key={info.id}>
          <img width={200} src={toAbsoluteUrl(info.el.getAttribute('src') || '', pageUrl)} />
        </div>
      ))}

      {isDev && (
        <Button onClick={test} style={{ position: 'fixed', bottom: 100, right: 50, zIndex: 1000 }}>
          visibleMap.size: {visibleMap.size}
        </Button>
      )}
    </div>
  )
}

export default EditPanel
