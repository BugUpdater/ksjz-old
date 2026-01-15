import { createBrowserRouter } from "react-router";
import { Spin } from "antd";

import App from './App.tsx'

// views
import AuthLayout from "./views/auth/AuthLayout.tsx";
import Login from "./views/auth/Login.tsx";
import Register from "./views/auth/Register.tsx";
import Home from "./views/home/index.tsx";
import About from "./views/about";
import BuildPage from "./views/build-page/index.tsx";
import MyPage from "./views/build-page/MyPage.tsx";
import PageTemplate from "./views/build-page/PageTemplate.tsx";
// lazy
// import EditPage from "./views/build-page/edit-page/index.tsx";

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

      // 建站子目录
      {
        path: "build-page",
        Component: BuildPage,
        children: [
          { index: true, Component: MyPage },
          { path: "template", Component: PageTemplate },
          {
            path: "customScript",
            lazy: async () => {
              const { default: CustomScript } = await import("./views/build-page/CustomScript.tsx");
              return {
                Component: CustomScript,
              };
            },
            HydrateFallback: () => <Spin size="large" />,
          },
          {
            path: "logs",
            lazy: async () => {
              const { default: PageLog } = await import("./views/build-page/PageLog.tsx");
              return {
                Component: PageLog,
              };
            },
            HydrateFallback: () => <Spin size="large" />,
          },
          // edit-page 全屏展示，不用公共的 导航layout
          // { path: "edit-page", Component: EditPage },
        ],
      },
    ],
  },

  {
    path: "/build-page/edit-page",
    lazy: async () => {
      const { default: EditPage } = await import("./views/build-page/edit-page/index.tsx");
      return {
        Component: EditPage,
      };
    },
    HydrateFallback: () => <Spin size="large" />,
  },
]);

export { router };
