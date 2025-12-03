import React, { useState } from 'react';
import { CopyOutlined, EyeOutlined, HeartOutlined, PlusOutlined } from '@ant-design/icons';
import { Card, Empty, message, Space, Spin, Tooltip } from 'antd';
import { useBoolean, useMount } from "ahooks";
import { getTemplateList, type Template } from "@/services/build-page";
import { getTemplateUrl } from "@build-page/utils/url"
import { makeStopPropagation } from "@build-page/utils/common"

import styles from './PageTemplate.module.scss'

const { Meta } = Card;

interface TemplateCardProps extends Template {
  onRefresh(): void;
}

const TemplateCard: React.FC<TemplateCardProps> = ({ id, onRefresh }) => {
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
    // onRefresh?.();
    onRefresh;
  });

  return (
    <Card
      className={styles.card}
      hoverable
      cover={
        <img
          draggable={false}
          alt="example"
          src="https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png"
        />
      }
      actions={[
        <Tooltip key="view" title="查看">
          <EyeOutlined onClick={navigateToTemplate} />
        </Tooltip>,
        <Tooltip key="create" title="新建页面">
          <PlusOutlined onClick={handleCreatePage} />
        </Tooltip>,
        <Tooltip key="collect" title="收藏">
          <HeartOutlined onClick={handleCollect} />
        </Tooltip>,
      ]}
      onClick={navigateToTemplate}
    >
      <Meta
        title={`模板ID: ${id}`}
        description={
          <Space>
            <a className={styles.link} onClick={navigateToTemplate}>{url}</a>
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

  const fetchList = async () => {
    makeLoading();
    const { success, data } = await getTemplateList();
    success && setTemplateList(data || []);
    cancelLoading();
  }

  useMount(fetchList)

  if (loading) {
    return <Spin size="large" />
  }

  if (!templateList.length) {
    return <Empty styles={{ image: { marginTop: 48 } }} />
  }

  return (
    <div className={styles.listContainer}>
      {templateList.map(tmpl => (
        <TemplateCard key={tmpl.id} {...tmpl} onRefresh={fetchList} />
      ))}
    </div>
  )
}

export default PageTemplate
