import { useNavigate } from 'react-router';
import { useMount } from 'ahooks';
import { isDev } from '@build-page/utils/common';
import SiteBackgroud from '@/views/home/SiteBackgroud';
import { Button } from 'antd';

import styles from './index.module.scss';

function Home() {
  const navigate = useNavigate();

  function jumpToBuildPage(): void {
    navigate('/build-page/');
  }

  useMount(jumpToBuildPage);

  return (
    <div>
      <SiteBackgroud />

      <div className={styles.homeContainer}>
        {isDev && (
          <Button size='large' onClick={jumpToBuildPage}>
            快速建站
          </Button>
        )}
      </div>
    </div>
  );
}

export default Home;
