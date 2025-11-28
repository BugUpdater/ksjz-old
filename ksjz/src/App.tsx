import { Outlet } from 'react-router'

import './App.css'
import SiteBackgroud from './SiteBackgroud.tsx'

function App() {
  return (
    <>
      <SiteBackgroud />
      <Outlet />
    </>
  )
}

export default App
