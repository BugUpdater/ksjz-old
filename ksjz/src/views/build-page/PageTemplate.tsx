import React, { useState } from 'react';
import { EditOutlined, HeartOutlined, PlusOutlined } from '@ant-design/icons';
import { Empty, message, Modal, Spin } from 'antd';
import { useBoolean, useMount } from 'ahooks';
import { createPage, getTemplateList } from '@/services/build-page';
import { getTemplateUrl } from '@build-page/utils/url';
import {
  delay,
  addDisplayName,
  formatTimestamp,
} from '@build-page/utils/common';
import type { TmplBaseConfig } from '@build-page/types';
import PageCardUI, {
  type PageCardUIAction,
} from '@/views/build-page/components/PageCardUI';
import LinkWithCopy from '@/views/build-page/components/LinkWithCopy';
import { isAdmin } from '@/utils/dev';

import styles from './PageTemplate.module.scss';

const { confirm } = Modal;

interface TemplateCardProps {
  info: TmplBaseConfig;
  onRefresh(): void;
}

const TemplateCard: React.FC<TemplateCardProps> = ({ info, onRefresh }) => {
  const { id, name, createTime, updateTime } = info;
  const [createTips, setCreateTips] = useState('');

  const tmplUrl = getTemplateUrl(id);

  const navigateToTemplate = () => {
    window.open(tmplUrl);
  };

  const handleEditTmpl = () => {
    // window.open(`/build-page/edit-page?tmplId=${id}`);
  };

  const confirmCreatePage = async () => {
    setCreateTips('复制模板中...');
    const { success, data } = await createPage(id);
    if (success && data?.id) {
      // 添加 delay 以充分展示提示信息
      await delay(1000);
      setCreateTips('页面已准备完毕！稍后将打开编辑页面...');
      await delay(2000);

      window.open(`/build-page/edit-page?id=${data.id}`);
    }
    id;

    setCreateTips('');
  };

  const handleCreatePage = () => {
    confirm({
      title: `确认用该模板新建页面?`,
      content: `模板ID: ${id}`,
      okText: '确认',
      cancelText: '取消',
      onOk: () => {
        confirmCreatePage();
      },
    });
  };

  const handleCollect = () => {
    message.info('开发中...');
    // onRefresh?.();
    onRefresh;
  };

  return (
    <>
      <PageCardUI
        cover='https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png'
        title={`${name || id} (ID: ${id})`}
        contents={[
          { label: '模板链接', value: <LinkWithCopy link={tmplUrl} /> },
          { label: '创建时间', value: formatTimestamp(createTime) },
          { label: '更新时间', value: formatTimestamp(updateTime) },
        ]}
        actions={
          [
            {
              title: '新建页面',
              icon: <PlusOutlined />,
              onClick: handleCreatePage,
            },
            {
              title: '收藏',
              icon: <HeartOutlined />,
              onClick: handleCollect,
            },
            isAdmin && {
              title: '编辑',
              icon: <EditOutlined />,
              onClick: handleEditTmpl,
            },
          ].filter(Boolean) as PageCardUIAction[]
        }
        onClickCard={navigateToTemplate}
      />

      <Spin spinning={!!createTips} tip={createTips} size='large' fullscreen />
    </>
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
        <TemplateCard key={tmpl.id} info={tmpl} onRefresh={fetchList} />
      ))}
    </div>
  );
}

addDisplayName(PageTemplate, 'PageTemplate');

export default PageTemplate;
