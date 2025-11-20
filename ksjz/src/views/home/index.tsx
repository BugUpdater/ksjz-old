import { Link } from "react-router"
import { getPageId } from "@build-page/utils/common"

// import './Home.css'

// dev edit-page
const isDev = process.env.NODE_ENV === 'development'
const devPageId = getPageId(import.meta.env.VITE_LOCAL_TEST_PAGE)
const devEditPageUrl = `/build-page/edit-page?id=${devPageId}`

function Home() {
  return (
    <div>
      <h1>Home</h1>

      {isDev && <Link to={devEditPageUrl}>edit-page</Link>}
    </div>
  )
}

export default Home
