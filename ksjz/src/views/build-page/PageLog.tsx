import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Table, Image } from 'antd';
import type { TableProps } from 'antd';
import { useMount } from "ahooks";
import dayjs from 'dayjs';
import { omit } from "lodash-es";
import { getPageLog, type PageLog } from "@/services/build-page";
import { DEFAULT_IMG } from '@build-page/utils/image';
import { getPageUrl, toAbsoluteUrl } from '@build-page/utils/url';

// import styles from './PageLog.module.scss'

type LogRecord = Omit<PageLog, 'changes'> & PageLog['changes'][number] & {
  changeLength: number;
  isFirstChange: boolean;
}

const flatLogs = (logs: PageLog[]): LogRecord[] => {
  return logs.reduce((acc, log) => {
    const commonFields = omit(log, 'changes');

    const { changes } = log;
    const changeLength = changes.length;

    changes.forEach((change, index) => {
      acc.push({
        ...commonFields,
        ...change,
        changeLength,
        isFirstChange: index === 0,
      });
    });
    return acc;
  }, [] as LogRecord[]);
}

const formatType = (record: LogRecord) => {
  const { elId, prop } = record;
  if (elId.startsWith('img-')) {
    if (prop === 'src') {
      return '图片';
    }
    return '图片';
  }
  if (elId.startsWith('txt-')) {
    return '文本';
  }
  return '-';
}

const renderContent = (pageId: string, value: string | number, record: LogRecord) => {
  const { elId } = record;
  if (elId.startsWith('img-')) {
    const pageUrl = getPageUrl(pageId)

    const url = toAbsoluteUrl(String(value), pageUrl)
    return (
      <Image
        alt={`image(${elId})`}
        src={url}
        fallback={DEFAULT_IMG}
        width={80}
        height={80}
      />
    );
  }
  return value || '(空)';
}

const PageLog = () => {
  const [searchParams] = useSearchParams();
  const pageId = searchParams.get('pageId') || '';
  const [logs, setLogs] = useState<LogRecord[]>([]);

  useMount(async () => {
    const { success, data } = await getPageLog(pageId)
    if (!success) {
      return
    }
    setLogs(flatLogs(data?.logs || []))
  });

  const columns: TableProps<LogRecord>['columns'] = [
    {
      title: '时间',
      dataIndex: 'timestamp',
      key: 'timestamp',
      render: (text) => dayjs(text).format('YYYY-MM-DD HH:mm:ss'),
    },
    {
      title: '类型',
      key: 'type',
      render: (_, record) => formatType(record),
    },
    {
      title: '修改前',
      dataIndex: 'before',
      key: 'before',
      render: (text, record) => renderContent(pageId, text, record),
    },
    {
      title: '修改后',
      dataIndex: 'after',
      key: 'after',
      render: (text, record) => renderContent(pageId, text, record),
    },
  ];

  return (
    <div>
      pageId [{pageId}] -- 修改历史:
      <Table<LogRecord> columns={columns} dataSource={logs} />
    </div>
  )
}

export default PageLog
