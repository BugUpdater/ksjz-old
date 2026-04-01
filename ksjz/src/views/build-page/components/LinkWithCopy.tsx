import type { PropsWithChildren } from 'react';
import { CopyOutlined } from '@ant-design/icons';
import { Space, Button, message, Tooltip } from 'antd';
import { copyToClipboard } from '@build-page/utils/common';

import styles from './LinkWithCopy.module.scss';

export interface LinkWithCopyProps {
  link: string;
}

const LinkWithCopy: React.FC<PropsWithChildren<LinkWithCopyProps>> = ({
  link,
  children,
}) => (
  <Space>
    <Button
      type='link'
      size='small'
      style={{ padding: 0 }}
      onClick={() => {
        window.open(link);
      }}
    >
      {children || link}
    </Button>

    <Tooltip title='复制'>
      <Button
        className={styles.copyBtn}
        type='text'
        size='small'
        icon={<CopyOutlined />}
        onClick={async () => {
          await copyToClipboard(
            children && typeof children === 'string' ? children : link,
          );
          message.success('复制成功');
        }}
      />
    </Tooltip>
  </Space>
);

export default LinkWithCopy;
