import React, { useState } from 'react';
import { useNavigate } from 'react-router';
import {
  CopyOutlined,
  DeleteOutlined,
  EditOutlined,
  ExclamationCircleFilled,
  EyeOutlined,
  HistoryOutlined,
  JavaScriptOutlined,
  NodeIndexOutlined,
} from '@ant-design/icons';
import {
  Card,
  Empty,
  Flex,
  message,
  Modal,
  Space,
  Spin,
  Tooltip,
  Form,
  Input,
} from 'antd';
import { useBoolean, useMount } from 'ahooks';
import {
  getPageList,
  deletePage,
  bindDomain,
  type BindDomainInfo,
} from '@/services/build-page';
import { getPageUrl, getDomainUrl } from '@build-page/utils/url';
import {
  makeStopPropagation,
  copyToClipboard,
  addDisplayName,
  formatTimestamp,
} from '@build-page/utils/common';
import type { PageBaseConfig } from '@build-page/types';

import styles from './MyPage.module.scss';

const { Meta } = Card;
const { confirm } = Modal;

/** 是否显示自定义脚本 */
const showCustomScript = !!localStorage.getItem('debug_show_custom_script');
// localStorage.setItem('debug_show_custom_script', '1');

interface PageCardProps extends PageBaseConfig {
  onRefresh(): void;
  onClickBindDomain(id: string, domain?: string): void;
}

const PageCard: React.FC<PageCardProps> = ({
  id,
  name,
  tmplId,
  tmplName,
  domain,
  createTime,
  updateTime,
  onRefresh,
  onClickBindDomain,
}) => {
  const url = domain ? getDomainUrl(domain) : getPageUrl(id);
  const navigate = useNavigate();

  const navigateToPage = makeStopPropagation(() => {
    window.open(url);
  });

  const handleCopy = makeStopPropagation(async () => {
    await copyToClipboard(url);
    message.success('链接复制成功');
  });

  const handleEditPage = makeStopPropagation(() => {
    window.open(`/build-page/edit-page?id=${id}`);
  });

  const confirmDelete = async () => {
    const { success } = await deletePage(id);
    if (success) {
      onRefresh?.();
      message.success('删除成功');
    }
  };

  const handleDelete = makeStopPropagation(() => {
    confirm({
      title: '确认删除页面?',
      icon: <ExclamationCircleFilled />,
      content: `页面ID: ${id}`,
      okText: '确认',
      okType: 'danger',
      cancelText: '取消',
      onOk: confirmDelete,
    });
  });

  const handleScript = makeStopPropagation(() => {
    navigate(`/build-page/customScript?pageId=${id}`);
  });

  const handleBindDomain = makeStopPropagation(() => {
    onClickBindDomain?.(id, domain);
  });

  const handleLog = makeStopPropagation(() => {
    navigate(`/build-page/logs?pageId=${id}`);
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
          <EyeOutlined onClick={navigateToPage} />
        </Tooltip>,
        <Tooltip key='edit' title='编辑'>
          <EditOutlined onClick={handleEditPage} />
        </Tooltip>,
        <Tooltip key='delete' title='删除'>
          <DeleteOutlined onClick={handleDelete} />
        </Tooltip>,
        <Tooltip key='log' title='修改历史'>
          <HistoryOutlined onClick={handleLog} />
        </Tooltip>,
        <Tooltip key='bind' title='绑定域名'>
          <NodeIndexOutlined onClick={handleBindDomain} />
        </Tooltip>,
        showCustomScript ? (
          <Tooltip key='script' title='自定义脚本'>
            <JavaScriptOutlined onClick={handleScript} />
          </Tooltip>
        ) : null,
      ].filter(Boolean)}
      onClick={navigateToPage}
    >
      <Meta
        title={`${name || id} (ID: ${id})`}
        description={
          <Flex vertical>
            <Flex>
              <Space>
                <a className={styles.link} onClick={navigateToPage}>
                  {url}
                </a>
                <CopyOutlined className={styles.copyBtn} onClick={handleCopy} />
              </Space>
            </Flex>

            <Flex>
              模板: {tmplName} (ID: {tmplId})
            </Flex>
            <Flex>创建时间: {formatTimestamp(createTime)}</Flex>
            <Flex>更新时间: {formatTimestamp(updateTime)}</Flex>
          </Flex>
        }
      />
    </Card>
  );
};

function MyPage() {
  const [pageList, setPageList] = useState<PageBaseConfig[]>([]);
  const [loading, { setTrue: makeLoading, setFalse: cancelLoading }] =
    useBoolean(true);

  // bind domain
  const [
    isDomainModalOpen,
    { setTrue: _openDomainModal, setFalse: _closeDomainModal },
  ] = useBoolean(false);
  const [binding, setBinding] = useState(false);
  const [form] = Form.useForm<BindDomainInfo>();

  const fetchList = async () => {
    makeLoading();
    const { success, data } = await getPageList();
    success && setPageList(data || []);
    cancelLoading();
  };

  const openDomainModal = (pageId: string, domain?: string) => {
    form.setFieldsValue({ pageId, domain: domain || '' });
    _openDomainModal();
  };

  const closeDomainModal = () => {
    _closeDomainModal();
    form.resetFields();
  };

  const handleBindDomain = async () => {
    try {
      const values = await form.validateFields();

      setBinding(true);
      const { success } = await bindDomain(values);

      if (success) {
        message.success('绑定域名成功');
        closeDomainModal();
      }

      setBinding(false);
    } catch (error) {
      // 校验失败，error.errorFields 包含错误信息
      console.log('绑定表单校验失败:', error);
    }
  };

  useMount(fetchList);

  if (loading) {
    return <Spin size='large' delay={500} />;
  }

  if (!pageList.length) {
    return <Empty styles={{ image: { marginTop: 48 } }} />;
  }

  return (
    <div className={styles.listContainer}>
      {pageList.map((page) => (
        <PageCard
          key={page.id}
          {...page}
          onRefresh={fetchList}
          onClickBindDomain={openDomainModal}
        />
      ))}

      <Modal
        title='绑定域名'
        open={isDomainModalOpen}
        onOk={handleBindDomain}
        onCancel={closeDomainModal}
        okButtonProps={{
          loading: binding,
        }}
      >
        <Form
          name='domain-form'
          labelCol={{ span: 6 }}
          wrapperCol={{ span: 14 }}
          style={{ maxWidth: 600 }}
          initialValues={{ pageId: '', domain: '' }}
          autoComplete='off'
          form={form}
        >
          <Form.Item label='页面ID' name='pageId'>
            <Input
              variant='borderless'
              disabled
              styles={{ input: { color: 'rgba(0, 0, 0, 0.88)' } }}
            />
          </Form.Item>

          <Form.Item
            label='域名'
            name='domain'
            rules={[{ required: true, message: '请输入域名' }]}
          >
            <Input />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

addDisplayName(MyPage, 'MyPage');

export default MyPage;
