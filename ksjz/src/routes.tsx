import { createBrowserRouter } from "react-router";

import App from './App.tsx'

// views
import AuthLayout from "./views/auth/AuthLayout.tsx";
import Login from "./views/auth/Login.tsx";
import Register from "./views/auth/Register.tsx";
import Home from "./views/home/index.tsx";
import About from "./views/about";
import BuildPage from "./views/build-page/index.tsx";
import EditPage from "./views/build-page/edit-page/index.tsx";

const router = createBrowserRouter([
  {
    path: "/",
    Component: App,
    children: [
      { index: true, Component: Home },
      { path: "about", Component: About },
      {
        path: "auth",
        Component: AuthLayout,
        children: [
          { path: "login", Component: Login },
          { path: "register", Component: Register },
        ],
      },
    ],
  },
  {
    path: "/build-page",
    children: [
      { index: true, Component: BuildPage },
      { path: "edit-page", Component: EditPage },
    ],
  },
]);

export { router };
