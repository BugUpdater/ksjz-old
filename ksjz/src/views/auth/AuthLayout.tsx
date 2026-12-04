import { Outlet } from "react-router";

// import './AuthLayout.css'

function AuthLayout() {
  return (
      <div>
        <h1>Auth Layout</h1>
        <Outlet />
      </div>
  )
}

export default AuthLayout
