import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Table, Image, Flex, Button } from 'antd';
import type { TableProps } from 'antd';
import { useMount } from "ahooks";
import dayjs from 'dayjs';
import { groupBy, mapValues } from "lodash-es";
import { getPageLog, type PageLog } from "@/services/build-page";
import { DEFAULT_IMG } from '@build-page/utils/image';
import { getPageUrl, toAbsoluteUrl } from '@build-page/utils/url';
import { descSortStrings } from '@build-page/utils/string';
import { addDisplayName } from '@build-page/utils/common';

import styles from './PageLog.module.scss'

interface LogWithDateTime extends PageLog {
  date: string
  time: string
}

type FlattedLog = Omit<LogWithDateTime, 'changes'> & LogWithDateTime['changes'][number]

type LogRecord = FlattedLog & {
  // 用于日期聚合
  isFirstTime: boolean;
  dateChangesLength: number;

  // 用于时间聚合
  isFirstElId: boolean;
  timeChangesLength: number;

  // 用于元素聚合
  isFirstChange: boolean;
  elIdChangesLength: number;
}

const appendDateTime = (log: PageLog
): LogWithDateTime => {
  const timeObj = dayjs(log.timestamp);
  return {
    ...log,
    date: timeObj.format('YYYY-MM-DD ddd'),
    time: timeObj.format('HH:mm:ss'),
  }
}

const flatLogs = (logs: LogWithDateTime[]): FlattedLog[] => {
  return logs
    .map(item => {
      const { changes, ...rest } = item;
      return changes.map(change => ({
        ...rest,
        ...change,
      }) as FlattedLog)
    })
    .flat();
}

const getElIdGroups = (logs: FlattedLog[]) => {
  return groupBy(logs, 'elId');
}

const getTimeGroups = (timeList: LogWithDateTime[]) => {
  const timeGroups = groupBy(timeList, 'time');
  return mapValues(
    timeGroups,
    logs => {
      const flattedLogs = flatLogs(logs);
      return getElIdGroups(flattedLogs);
    }
  )
}

const formatLogs = (logs: PageLog[]): LogRecord[] => {
  const dateTimeList = logs.map(appendDateTime);
  const dateGroups = mapValues(
    groupBy(dateTimeList, 'date'),
    getTimeGroups
  );
  // console.log('dateGroups:', dateGroups);

  const dateList = descSortStrings(Object.keys(dateGroups));

  const logsWithSpanInfo = dateList.reduce((acc, date) => {
    let dateRecords: LogRecord[] = [];
    let dateChangesLength = 0;

    const timeGroups = dateGroups[date];
    const timeList = descSortStrings(Object.keys(timeGroups));

    timeList.forEach(time => {
      let timeRecords: LogRecord[] = [];
      let timeChangesLength = 0;

      const elIdGroups = timeGroups[time];
      Object.keys(elIdGroups).forEach(elId => {
        const elIdRecords = elIdGroups[elId] as LogRecord[];
        const elIdChangesLength = elIdRecords.length;

        dateChangesLength += elIdChangesLength;
        timeChangesLength += elIdChangesLength;

        if (elIdRecords.length) {
          elIdRecords[0].isFirstChange = true;
          elIdRecords[0].elIdChangesLength = elIdChangesLength;
        }

        timeRecords = timeRecords.concat(elIdRecords);
      });

      if (timeRecords.length) {
        timeRecords[0].isFirstElId = true;
        timeRecords[0].timeChangesLength = timeChangesLength;
      }

      dateRecords = dateRecords.concat(timeRecords);
    });

    if (dateRecords.length) {
      dateRecords[0].isFirstTime = true;
      dateRecords[0].dateChangesLength = dateChangesLength;
    }

    return acc.concat(dateRecords);
  }, [] as LogRecord[]);

  // console.log('logsWithSpanInfo:', logsWithSpanInfo);

  return logsWithSpanInfo;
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
  const [loading, setLoading] = useState(true);

  const fetchList = async () => {
    setLoading(true);
    try {
      const { success, data } = await getPageLog(pageId)
      if (!success) {
        return
      }
      setLogs(formatLogs(data?.logs || []))
    } catch (error) {
      console.log('PageLog fetchList error:', error)
    } finally {
      setLoading(false)
    }
  };

  useMount(fetchList);

  const columns: TableProps<LogRecord>['columns'] = [
    {
      title: '日期',
      align: 'center',
      dataIndex: 'date',
      key: 'date',
      width: 150,
      onCell: (record) => {
        if (record.isFirstTime) {
          return { rowSpan: record.dateChangesLength };
        }
        return { rowSpan: 0 };
      },
    },
    {
      title: '时间',
      align: 'center',
      dataIndex: 'time',
      key: 'time',
      width: 100,
      onCell: (record) => {
        if (record.isFirstElId) {
          return { rowSpan: record.timeChangesLength };
        }
        return { rowSpan: 0 };
      },
    },
    {
      title: '元素ID',
      align: 'center',
      dataIndex: 'elId',
      key: 'elId',
      width: 100,
      onCell: (record) => {
        if (record.isFirstChange) {
          return { rowSpan: record.elIdChangesLength };
        }
        return { rowSpan: 0 };
      },
    },
    {
      title: '类型',
      align: 'center',
      key: 'type',
      width: 100,
      render: (_, record) => formatType(record),
    },
    {
      title: '修改前',
      align: 'center',
      dataIndex: 'before',
      key: 'before',
      width: 400,
      render: (text, record) => renderContent(pageId, text, record),
    },
    {
      title: '修改后',
      align: 'center',
      dataIndex: 'after',
      key: 'after',
      width: 400,
      render: (text, record) => renderContent(pageId, text, record),
    },
  ];

  return (
    <div>
      <Flex className={styles.header} align={'center'}>
        <div className={styles.title}>pageId [{pageId}] -- 修改历史</div>
        <Button
          className={styles.refreshBtn}
          type="primary"
          size="small"
          onClick={fetchList}
        >
          刷新
        </Button>
      </Flex>

      <Table<LogRecord>
        className={styles.table}
        columns={columns}
        dataSource={logs}
        loading={loading}
        pagination={false}
        bordered
        size={'middle'}
        rowKey={record => `${record.timestamp}-${record.elId}-${record.prop}`}
      />
    </div>
  )
}

addDisplayName(PageLog, 'PageLog')

export default PageLog
