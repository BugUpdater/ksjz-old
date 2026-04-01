import type { PropsWithChildren } from 'react';
import { CopyOutlined } from '@ant-design/icons';
import { Space, Button, message } from 'antd';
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

    <CopyOutlined
      className={styles.copyBtn}
      onClick={async () => {
        await copyToClipboard(
          children && typeof children === 'string' ? children : link,
        );
        message.success('链接复制成功');
      }}
    />
  </Space>
);

export default LinkWithCopy;
