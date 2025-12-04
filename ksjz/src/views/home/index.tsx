import { Link, useNavigate } from "react-router"
import { useMount } from "ahooks"
import { isDev, devEditPagePath } from "@build-page/utils/common"
import SiteBackgroud from "@/views/home/SiteBackgroud"
import { Button } from "antd"

import styles from './index.module.scss'

function Home() {
  const navigate = useNavigate();

  function jumpToEditPage(): void {
    navigate(devEditPagePath)
  }

  useMount(() => {
    navigate('/build-page/')
  })

  return (
    <div>
      <SiteBackgroud />

      <div className={styles.homeContainer}>
        {isDev && (
          <Button size="large" onClick={jumpToEditPage}>快速建站</Button>
        )}

        {isDev && (
          <div>
            <Link to={devEditPagePath}>edit-page</Link>
          </div>
        )}
      </div>
    </div>
  )
}

export default Home
