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
  Alert,
  Divider,
  List,
  Table,
} from 'antd';
import { useBoolean, useMount } from 'ahooks';
import {
  getPageList,
  deletePage,
  bindDomain,
  type BindDomainInfo,
  checkDomain,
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

const domainCheckSteps = [
  <span>
    1. 打开域名购买平台的域名解析页面:
    <a
      href='https://dnsnext.console.aliyun.com/authoritative'
      target='_blank'
      style={{ marginLeft: 12 }}
    >
      阿里云
    </a>
    <Divider type='vertical' />
    <a href='https://console.cloud.tencent.com/cns' target='_blank'>
      腾讯云
    </a>
  </span>,
  <span>
    2. 找到对应域名，进入解析记录列表，添加两条记录:
    <Table
      columns={[
        {
          title: '主机记录(@和星号)',
          dataIndex: 'host',
          key: 'host',
          align: 'center',
        },
        {
          title: '记录类型',
          dataIndex: 'type',
          key: 'type',
          align: 'center',
        },
        {
          title: '记录值',
          dataIndex: 'value',
          key: 'value',
          align: 'center',
        },
      ]}
      dataSource={[
        { key: 'main', host: '@', type: 'CNAME', value: 'ksjz.store' },
        { key: 'subDomain', host: '*', type: 'CNAME', value: 'ksjz.store' },
      ]}
      pagination={false}
      size='small'
    />
  </span>,
  <span>3. 由于DNS有缓存，配置后仍不生效可以等待10分钟，确保解析生效</span>,
];

const domainCheckTitle = '绑定域名前，请先设置好域名的DNS解析';
const domainCheckTips = (
  <List
    size='small'
    bordered
    dataSource={domainCheckSteps}
    renderItem={(item) => <List.Item>{item}</List.Item>}
  />
);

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
    setTimeout(() => {
      form.resetFields();
    }, 200);
  };

  const handleBindDomain = async () => {
    try {
      const values = await form.validateFields();

      setBinding(true);
      const { success: checkReqSuccess, data: isValid } = await checkDomain(
        values.domain,
      );

      // 接口报错
      if (!checkReqSuccess) {
        return;
      }

      // 域名DNS检查不通过
      if (!isValid) {
        message.warning('域名DNS检查不通过');
        return;
      }

      const { success } = await bindDomain(values);

      if (success) {
        message.success('绑定域名成功');
        closeDomainModal();
      }
    } catch (error) {
      // 校验失败，error.errorFields 包含错误信息
      console.log('绑定表单校验失败:', error);
    } finally {
      setBinding(false);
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
        width={680}
        onOk={handleBindDomain}
        onCancel={closeDomainModal}
        okButtonProps={{
          loading: binding,
        }}
      >
        <div style={{ padding: '12px 24px' }}>
          <Flex vertical gap={24}>
            <Alert
              type='warning'
              showIcon
              message={domainCheckTitle}
              description={domainCheckTips}
            />

            <Form
              name='domain-form'
              style={{ maxWidth: 600 }}
              initialValues={{ pageId: '', domain: '' }}
              autoComplete='off'
              form={form}
              layout='inline'
            >
              <Form.Item
                label='页面ID'
                name='pageId'
                required
                style={{ marginLeft: 24 }}
              >
                <Input
                  variant='borderless'
                  disabled
                  styles={{
                    input: {
                      width: 100,
                      color: 'rgba(0, 0, 0, 0.88)',
                      fontWeight: 'bold',
                    },
                  }}
                />
              </Form.Item>

              <Form.Item
                label='域名'
                name='domain'
                rules={[{ required: true, message: '请输入域名' }]}
              >
                <Input allowClear styles={{ input: { width: 240 } }} />
              </Form.Item>
            </Form>
          </Flex>
        </div>
      </Modal>
    </div>
  );
}

addDisplayName(MyPage, 'MyPage');

export default MyPage;
