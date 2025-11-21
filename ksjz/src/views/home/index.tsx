import { Link } from "react-router"
import { isDev, devEditPagePath } from "@build-page/utils/common"

// import './Home.css'

function Home() {
  return (
    <div>
      <h1>Home</h1>

      {isDev && <Link to={devEditPagePath}>edit-page</Link>}
    </div>
  )
}

export default Home
