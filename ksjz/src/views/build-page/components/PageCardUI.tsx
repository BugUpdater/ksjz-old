import React from 'react';
import { Card, Flex, Tooltip, Button } from 'antd';
import { makeStopPropagation } from '@build-page/utils/common';

import styles from './PageCardUI.module.scss';

const { Meta } = Card;

export interface PageCardUIAction {
  title: string;
  icon: React.ReactNode;
  danger?: boolean;
  onClick: React.MouseEventHandler<HTMLButtonElement>;
}

export interface PageCardUIContent {
  label: string;
  value: React.ReactNode;
}

export interface PageCardUIProps {
  cover: string;
  title: string;
  contents: PageCardUIContent[];
  actions: PageCardUIAction[];
  onClickCard?: React.MouseEventHandler<HTMLDivElement>;
}

const PageCardUI: React.FC<PageCardUIProps> = ({
  cover,
  title,
  contents,
  actions,
  onClickCard,
}) => {
  return (
    <Card
      className={styles.card}
      hoverable
      cover={<img draggable={false} alt='page cover' src={cover} />}
      actions={actions.map(({ title, icon, danger = false, onClick }) => (
        <Tooltip key={title} title={title}>
          <Button
            className={styles.actionButton}
            type='text'
            danger={danger}
            icon={icon}
            block
            onClick={makeStopPropagation(onClick)}
          />
        </Tooltip>
      ))}
      onClick={onClickCard}
    >
      <Meta
        title={title}
        description={
          <Flex vertical>
            {contents.map(({ label, value }, index) => (
              <Flex key={String(label || index)}>
                <span className={styles.label}>{label ? `${label}:` : ''}</span>
                <span onClick={makeStopPropagation()}>{value}</span>
              </Flex>
            ))}
          </Flex>
        }
      />
    </Card>
  );
};

PageCardUI.displayName = 'PageCardUI';

export default PageCardUI;
