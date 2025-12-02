import React, { useState } from 'react';
import { CopyOutlined, EyeOutlined, HeartOutlined, PlusOutlined } from '@ant-design/icons';
import { Card, Empty, message, Space, Spin, Tooltip } from 'antd';
import { useBoolean, useMount } from "ahooks";
import { getTemplateList, type Template } from "@/services/build-page";
import { getTemplateUrl } from "@build-page/utils/url"
import { makeStopPropagation } from "@build-page/utils/common"

import styles from './PageTemplate.module.scss'

const { Meta } = Card;

const TemplateCard: React.FC<Template> = ({ id }) => {
  const url = getTemplateUrl(id);
  const navigateToTemplate = makeStopPropagation(() => {
    window.open(url);
  });

  const handleCopy = makeStopPropagation(async () => {
    await navigator.clipboard.writeText(url);
    message.success('链接复制成功');
  });

  const handleCreatePage = makeStopPropagation(() => {
    message.info('开发中...');
  });

  const handleCollect = makeStopPropagation(() => {
    message.info('开发中...');
  });

  return (
    <Card
      hoverable
      style={{ width: 300 }}
      cover={
        <img
          draggable={false}
          alt="example"
          src="https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png"
        />
      }
      actions={[
        <Tooltip key="preview" title="预览">
          <EyeOutlined onClick={navigateToTemplate} />
        </Tooltip>,
        <Tooltip key="create" title="新建页面">
          {/* <PlusCircleOutlined onClick={handleCreatePage} /> */}
          <PlusOutlined onClick={handleCreatePage} />
        </Tooltip>,
        <Tooltip key="collect" title="收藏">
          <HeartOutlined onClick={handleCollect} />
        </Tooltip>,
      ]}
      onClick={navigateToTemplate}
    >
      <Meta
        title={`页面ID: ${id}`}
        description={
          <Space>
            <a className={styles.tmplLink} onClick={navigateToTemplate}>{url}</a>
            <CopyOutlined className={styles.copyBtn} onClick={handleCopy} />
          </Space>
        }
      />
    </Card>
  )
};

function PageTemplate() {
  const [templateList, setTemplateList] = useState<Template[]>([])
  const [loading, { setTrue: makeLoading, setFalse: cancelLoading }] = useBoolean(true)

  useMount(async () => {
    makeLoading();
    const { success, data } = await getTemplateList();
    success && setTemplateList(data || []);
    cancelLoading();
  })

  if (loading) {
    return <Spin size="large" />
  }

  if (!templateList.length) {
    return <Empty styles={{ image: { marginTop: 48 } }} />
  }

  return (
    <div>
      {templateList.map(tmpl => (
        <TemplateCard key={tmpl.id} {...tmpl} />
      ))}
    </div>
  )
}

export default PageTemplate
