import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Table, Image, Flex, Button } from 'antd';
import type { TableProps } from 'antd';
import { useMount } from 'ahooks';
import dayjs from 'dayjs';
import { groupBy, mapValues } from 'lodash-es';
import { getPageLog, type PageLog } from '@/services/build-page';
import { DEFAULT_IMG } from '@build-page/utils/image';
import { getPageUrl, toAbsoluteUrl } from '@build-page/utils/url';
import { descSortStrings } from '@build-page/utils/string';
import { addDisplayName } from '@build-page/utils/common';

import styles from './PageLog.module.scss';

interface LogWithDateTime extends PageLog {
  date: string;
  time: string;
}

type FlattedLog = Omit<LogWithDateTime, 'changes'> &
  LogWithDateTime['changes'][number];

type LogRecord = FlattedLog & {
  // 用于日期聚合
  isFirstTime: boolean;
  dateChangesLength: number;

  // 用于时间聚合
  isFirstModuleKey: boolean;
  timeChangesLength: number;

  // 用于模块聚合
  isFirstChange: boolean;
  moduleKeyChangesLength: number;
};

const appendDateTime = (log: PageLog): LogWithDateTime => {
  const timeObj = dayjs(log.timestamp);
  return {
    ...log,
    date: timeObj.format('YYYY-MM-DD ddd'),
    time: timeObj.format('HH:mm:ss'),
  };
};

const flatLogs = (logs: LogWithDateTime[]): FlattedLog[] => {
  return logs
    .map((item) => {
      const { changes, ...rest } = item;
      return changes.map(
        (change) =>
          ({
            ...rest,
            ...change,
          }) as FlattedLog,
      );
    })
    .flat();
};

const getModuleKeyGroups = (logs: FlattedLog[]) => {
  return groupBy(logs, 'moduleKey');
};

const getTimeGroups = (timeList: LogWithDateTime[]) => {
  const timeGroups = groupBy(timeList, 'time');
  return mapValues(timeGroups, (logs) => {
    const flattedLogs = flatLogs(logs);
    return getModuleKeyGroups(flattedLogs);
  });
};

const formatLogs = (logs: PageLog[]): LogRecord[] => {
  const dateTimeList = logs.map(appendDateTime);
  const dateGroups = mapValues(groupBy(dateTimeList, 'date'), getTimeGroups);
  // console.log('dateGroups:', dateGroups);

  const dateList = descSortStrings(Object.keys(dateGroups));

  const logsWithSpanInfo = dateList.reduce((acc, date) => {
    let dateRecords: LogRecord[] = [];
    let dateChangesLength = 0;

    const timeGroups = dateGroups[date];
    const timeList = descSortStrings(Object.keys(timeGroups));

    timeList.forEach((time) => {
      let timeRecords: LogRecord[] = [];
      let timeChangesLength = 0;

      const moduleKeyGroups = timeGroups[time];
      Object.keys(moduleKeyGroups).forEach((moduleKey) => {
        const moduleKeyRecords = moduleKeyGroups[moduleKey] as LogRecord[];
        const moduleKeyChangesLength = moduleKeyRecords.length;

        dateChangesLength += moduleKeyChangesLength;
        timeChangesLength += moduleKeyChangesLength;

        if (moduleKeyRecords.length) {
          moduleKeyRecords[0].isFirstChange = true;
          moduleKeyRecords[0].moduleKeyChangesLength = moduleKeyChangesLength;
        }

        timeRecords = timeRecords.concat(moduleKeyRecords);
      });

      if (timeRecords.length) {
        timeRecords[0].isFirstModuleKey = true;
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
};

const formatType = (record: LogRecord) => {
  const { moduleKey, prop } = record;
  if (!moduleKey) {
    return '-';
  }
  if (moduleKey.startsWith('img-')) {
    if (prop === 'src') {
      return '图片';
    }
    return '图片';
  }
  if (moduleKey.startsWith('txt-')) {
    return '文本';
  }
  return '-';
};

const renderContent = (
  pageId: string,
  value: string | number,
  record: LogRecord,
) => {
  const { moduleKey } = record;
  if (moduleKey.startsWith('img-')) {
    const pageUrl = getPageUrl(pageId, { isProd: true });

    const url = toAbsoluteUrl(String(value), pageUrl);
    return (
      <Image
        alt={`image(${moduleKey})`}
        src={url}
        fallback={DEFAULT_IMG}
        width={80}
        height={80}
      />
    );
  }
  return value || '(空)';
};

const PageLog = () => {
  const [searchParams] = useSearchParams();
  const pageId = searchParams.get('pageId') || '';
  const [logs, setLogs] = useState<LogRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchList = async () => {
    setLoading(true);
    try {
      const { success, data } = await getPageLog(pageId);
      if (!success) {
        return;
      }
      setLogs(formatLogs(data?.logs || []));
    } catch (error) {
      console.log('PageLog fetchList error:', error);
    } finally {
      setLoading(false);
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
        if (record.isFirstModuleKey) {
          return { rowSpan: record.timeChangesLength };
        }
        return { rowSpan: 0 };
      },
    },
    {
      title: '模块ID',
      align: 'center',
      dataIndex: 'moduleKey',
      key: 'moduleKey',
      width: 100,
      onCell: (record) => {
        if (record.isFirstChange) {
          return { rowSpan: record.moduleKeyChangesLength };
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
          type='primary'
          size='small'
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
        rowKey={(record) =>
          `${record.timestamp}-${record.moduleKey}-${record.prop}`
        }
      />
    </div>
  );
};

addDisplayName(PageLog, 'PageLog');

export default PageLog;
