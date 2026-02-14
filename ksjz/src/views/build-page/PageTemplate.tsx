import React, { useState } from 'react';
import {
  CopyOutlined,
  EyeOutlined,
  HeartOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import { Card, Empty, Flex, message, Modal, Space, Spin, Tooltip } from 'antd';
import { useBoolean, useMount } from 'ahooks';
import { createPage, getTemplateList } from '@/services/build-page';
import { getEditPageUrl, getTemplateUrl } from '@build-page/utils/url';
import {
  copyToClipboard,
  delay,
  makeStopPropagation,
  addDisplayName,
  formatTimestamp,
} from '@build-page/utils/common';
import type { TmplBaseConfig } from '@build-page/types';

import styles from './PageTemplate.module.scss';

const { Meta } = Card;
const { confirm } = Modal;

interface TemplateCardProps extends TmplBaseConfig {
  onRefresh(): void;
}

const TemplateCard: React.FC<TemplateCardProps> = ({
  id,
  name,
  createTime,
  updateTime,
  onRefresh,
}) => {
  const [createTips, setCreateTips] = useState('');

  const url = getTemplateUrl(id);

  const navigateToTemplate = makeStopPropagation(() => {
    window.open(url);
  });

  const handleCopy = makeStopPropagation(async () => {
    await copyToClipboard(url);
    message.success('链接复制成功');
  });

  const confirmCreatePage = async () => {
    setCreateTips('复制模板中...');
    const { success, data } = await createPage(id);
    if (success && data?.id) {
      // 添加 delay 以充分展示提示信息
      await delay(1000);
      setCreateTips('页面已准备完毕！稍后将打开编辑页面...');
      await delay(2000);

      const editUrl = getEditPageUrl(data.id);
      window.open(editUrl);
    }

    setCreateTips('');
  };

  const handleCreatePage = makeStopPropagation(() => {
    confirm({
      title: `确认用该模板新建页面?`,
      content: `模板ID: ${id}`,
      okText: '确认',
      cancelText: '取消',
      onOk: () => {
        confirmCreatePage();
      },
    });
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
          alt='example'
          src='https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png'
        />
      }
      actions={[
        <Tooltip key='view' title='查看'>
          <EyeOutlined onClick={navigateToTemplate} />
        </Tooltip>,
        <Tooltip key='create' title='新建页面'>
          <PlusOutlined onClick={handleCreatePage} />
        </Tooltip>,
        <Tooltip key='collect' title='收藏'>
          <HeartOutlined onClick={handleCollect} />
        </Tooltip>,
      ]}
      onClick={navigateToTemplate}
    >
      <Meta
        title={`${name || id} (ID: ${id})`}
        description={
          <Flex vertical>
            <Flex>
              <Space>
                <a className={styles.link} onClick={navigateToTemplate}>
                  {url}
                </a>
                <CopyOutlined className={styles.copyBtn} onClick={handleCopy} />
              </Space>
            </Flex>

            <Flex>创建时间: {formatTimestamp(createTime)}</Flex>
            <Flex>更新时间: {formatTimestamp(updateTime)}</Flex>
          </Flex>
        }
      />

      <Spin spinning={!!createTips} tip={createTips} size='large' fullscreen />
    </Card>
  );
};

function PageTemplate() {
  const [templateList, setTemplateList] = useState<TmplBaseConfig[]>([]);
  const [loading, { setTrue: makeLoading, setFalse: cancelLoading }] =
    useBoolean(true);

  const fetchList = async () => {
    makeLoading();
    const { success, data } = await getTemplateList();
    success && setTemplateList(data || []);
    cancelLoading();
  };

  useMount(fetchList);

  if (loading) {
    return <Spin size='large' delay={500} />;
  }

  if (!templateList.length) {
    return <Empty styles={{ image: { marginTop: 48 } }} />;
  }

  return (
    <div className={styles.listContainer}>
      {templateList.map((tmpl) => (
        <TemplateCard key={tmpl.id} {...tmpl} onRefresh={fetchList} />
      ))}
    </div>
  );
}

addDisplayName(PageTemplate, 'PageTemplate');

export default PageTemplate;
