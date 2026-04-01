import React, { useState } from 'react';
import { useNavigate } from 'react-router';
import {
  DeleteOutlined,
  EditOutlined,
  ExclamationCircleFilled,
  ExclamationCircleOutlined,
  HistoryOutlined,
  JavaScriptOutlined,
  NodeIndexOutlined,
} from '@ant-design/icons';
import {
  Empty,
  Flex,
  message,
  Modal,
  Spin,
  Form,
  Input,
  Alert,
  Divider,
  List,
  Table,
  Space,
  Button,
  Tooltip,
} from 'antd';
import { useBoolean, useMount } from 'ahooks';
import {
  getPageList,
  deletePage,
  bindDomain,
  unbindDomain,
  type BindDomainInfo,
  checkDomain,
  getDomainRelatedPage,
} from '@/services/build-page';
import { getPageUrl } from '@build-page/utils/url';
import { addDisplayName, formatTimestamp } from '@build-page/utils/common';
import type { PageBaseConfig } from '@build-page/types';
import PageCardUI, {
  type PageCardUIAction,
} from '@/views/build-page/components/PageCardUI';
import LinkWithCopy from '@/views/build-page/components/LinkWithCopy';

import styles from './MyPage.module.scss';

const { confirm } = Modal;

/** 是否显示自定义脚本 */
const showCustomScript = !!localStorage.getItem('debug_show_custom_script');
// localStorage.setItem('debug_show_custom_script', '1');

interface PageCardProps {
  info: PageBaseConfig;
  onRefresh(): void;
  onClickBindDomain(page: PageBaseConfig): void;
}

const PageCard: React.FC<PageCardProps> = ({
  info,
  onRefresh,
  onClickBindDomain,
}) => {
  const { id, name, tmplId, tmplName, domains, createTime, updateTime } = info;

  const pageUrl = getPageUrl(id);
  const navigate = useNavigate();

  const navigateToPage = () => {
    // 优先使用最新绑定的域名访问
    if (domains.length) {
      window.open(`https://${domains[0]}`);
      return;
    }
    window.open(pageUrl);
  };

  const handleEditPage = () => {
    window.open(`/build-page/edit-page?id=${id}`);
  };

  const confirmDelete = async () => {
    const { success } = await deletePage(id);
    if (success) {
      onRefresh?.();
      message.success('删除成功');
    }
  };

  const handleDelete = () => {
    confirm({
      title: '确认删除页面?',
      icon: <ExclamationCircleFilled />,
      content: `页面ID: ${id}`,
      okText: '确认',
      okType: 'danger',
      cancelText: '取消',
      onOk: confirmDelete,
    });
  };

  const handleScript = () => {
    navigate(`/build-page/customScript?pageId=${id}`);
  };

  const handleBindDomain = () => {
    onClickBindDomain?.(info);
  };

  const handleLog = () => {
    navigate(`/build-page/logs?pageId=${id}`);
  };

  return (
    <PageCardUI
      cover='https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png'
      title={`${name || id} (ID: ${id})`}
      contents={[
        { label: '页面链接', value: <LinkWithCopy link={pageUrl} /> },
        ...domains.map((domain, index) => ({
          label: index === 0 ? '域名链接' : '',
          value: <LinkWithCopy link={`https://${domain}`} />,
        })),
        { label: '模板信息', value: `${tmplName} (ID: ${tmplId})` },
        { label: '创建时间', value: formatTimestamp(createTime) },
        { label: '更新时间', value: formatTimestamp(updateTime) },
      ]}
      actions={
        [
          { title: '编辑', icon: <EditOutlined />, onClick: handleEditPage },
          { title: '修改历史', icon: <HistoryOutlined />, onClick: handleLog },
          {
            title: '绑定域名',
            icon: <NodeIndexOutlined />,
            onClick: handleBindDomain,
          },
          showCustomScript && {
            title: '自定义脚本',
            icon: <JavaScriptOutlined />,
            onClick: handleScript,
          },
          {
            title: '删除',
            icon: <DeleteOutlined />,
            danger: true,
            onClick: handleDelete,
          },
        ].filter(Boolean) as PageCardUIAction[]
      }
      onClickCard={navigateToPage}
    />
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
  const [hasModified, setHasModified] = useState(false);
  const [binding, setBinding] = useState(false);
  const [form] = Form.useForm<BindDomainInfo>();
  const [modal, contextHolder] = Modal.useModal();
  const [pageToBind, setPageToBind] = useState<PageBaseConfig | null>(null);

  const relatedConfirm = (page: PageBaseConfig) => {
    return new Promise<boolean>((resolve) => {
      modal.confirm({
        title: '域名已关联提示',
        icon: <ExclamationCircleOutlined />,
        content: `该域名已关联到其他页面(页面ID: ${page.id})，是否确认修改绑定关系，关联到当前页面？`,
        okText: '继续绑定',
        cancelText: '取消',
        onOk: () => resolve(true),
        onCancel: () => resolve(false),
      });
      page;
    });
  };

  const fetchList = async () => {
    makeLoading();
    const { success, data } = await getPageList();
    success && setPageList(data || []);
    cancelLoading();
  };

  const openDomainModal = (page: PageBaseConfig) => {
    form.setFieldsValue({ pageId: page.id });
    setPageToBind(page);
    _openDomainModal();
    setHasModified(false);
  };

  const closeDomainModal = (refresh = false) => {
    _closeDomainModal();
    (refresh || hasModified) && fetchList();
    setTimeout(() => {
      form.resetFields();
    }, 200);
  };

  const handleBindDomain = async () => {
    try {
      const values = await form.validateFields();

      setBinding(true);

      // ============================ 域名DNS检查 ============================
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

      // ============================ 域名关联页面检查 ============================
      const { success: relatedReqSuccess, data: page } =
        await getDomainRelatedPage(values.domain);

      // 接口报错
      if (!relatedReqSuccess) {
        return;
      }

      if (page && page.id !== values.pageId) {
        const confirmed = await relatedConfirm(page);
        if (!confirmed) {
          message.warning(
            `绑定域名已取消 (保持原有绑定关系 --> 页面ID: ${page.id})`,
            5,
          );
          return;
        }
      }

      const { success } = await bindDomain(values);

      if (success) {
        message.success('绑定域名成功');
        closeDomainModal(true);
      }
    } catch (error) {
      // 校验失败，error.errorFields 包含错误信息
      console.log('绑定表单校验失败:', error);
    } finally {
      setBinding(false);
    }
  };

  const handleUnbindDomain = (domain: string) => {
    confirm({
      title: '确认解绑域名?',
      icon: <ExclamationCircleFilled />,
      content: `解绑域名: ${domain}`,
      okText: '确认',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        const { success } = await unbindDomain(domain);

        if (success) {
          message.success('解绑域名成功');
          setPageToBind((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              domains: prev.domains.filter((d) => d !== domain),
            };
          });
          setHasModified(true);
        }
      },
    });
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
          info={page}
          onRefresh={fetchList}
          onClickBindDomain={openDomainModal}
        />
      ))}

      <Modal
        title='绑定域名'
        open={isDomainModalOpen}
        width={680}
        onOk={handleBindDomain}
        onCancel={() => closeDomainModal()}
        okButtonProps={{
          loading: binding,
        }}
        maskClosable={false}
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
                extra={
                  !!pageToBind?.domains?.length && (
                    <div className={styles.boundDomains}>
                      <div>已绑定域名:</div>
                      <div className={styles.boundDomainsList}>
                        {pageToBind.domains.map((domain) => (
                          <Space key={domain}>
                            <LinkWithCopy link={`https://${domain}`}>
                              {domain}
                            </LinkWithCopy>

                            <Tooltip title='解绑'>
                              <Button
                                className={styles.actionButton}
                                type='text'
                                size='small'
                                danger
                                icon={<DeleteOutlined />}
                                onClick={() => handleUnbindDomain(domain)}
                              />
                            </Tooltip>
                          </Space>
                        ))}
                      </div>
                    </div>
                  )
                }
              >
                <Input allowClear styles={{ input: { width: 240 } }} />
              </Form.Item>
            </Form>
          </Flex>
        </div>

        {contextHolder}
      </Modal>
    </div>
  );
}

addDisplayName(MyPage, 'MyPage');

export default MyPage;
