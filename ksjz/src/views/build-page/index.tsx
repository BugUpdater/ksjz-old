import React, { useMemo, useState } from 'react';
import { Outlet, useNavigate, type NavigateFunction } from 'react-router';
import {
  PicLeftOutlined,
  UserOutlined,
} from '@ant-design/icons';
import type { MenuProps } from 'antd';
import { Layout, Menu, theme } from 'antd';
import { addDisplayName } from '@build-page/utils/common';

// import './BuildPage.css'

// const { Header, Content, Footer, Sider } = Layout;
const { Content, Sider } = Layout;

type MenuItem = Required<MenuProps>['items'][number];

function getItem(
  navigate: NavigateFunction,
  label: React.ReactNode,
  key: React.Key,
  icon?: React.ReactNode,
  children?: MenuItem[],
): MenuItem {
  return {
    key,
    icon,
    children,
    label,
    onClick: () => {
      const subPath = key === 'home' ? '' : key;
      navigate(`/build-page/${subPath}`);
    },
  } as MenuItem;
}

const getMenuItems = (navigate: NavigateFunction): MenuItem[] => [
  getItem(navigate, '我的页面', 'home', <UserOutlined />),
  getItem(navigate, '网页模板', 'template', <PicLeftOutlined />),
];

const pageContentMarginGap = 16;

function BuildPage() {
  const [collapsed, setCollapsed] = useState(false);
  const {
    token: { colorBgContainer, borderRadiusLG },
  } = theme.useToken();

  // 菜单
  const navigate = useNavigate();
  const menuItems = useMemo(() => getMenuItems(navigate), [navigate]);
  const [, , activeMenu = 'home'] = /^\/build-page(\/([^/]+))?/.exec(window.location.pathname) || []

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider collapsible collapsed={collapsed} onCollapse={(value) => setCollapsed(value)}>
        <div className="demo-logo-vertical" />
        <Menu theme="dark" defaultSelectedKeys={[activeMenu]} mode="inline" items={menuItems} />
      </Sider>

      <Layout>
        {/* <Header style={{ padding: 0, background: colorBgContainer }} /> */}
        <Content style={{ margin: pageContentMarginGap }}>
          {/* <Breadcrumb style={{ margin: '16px 0' }} items={[{ title: 'User' }, { title: 'Bill' }]} /> */}
          <div
            style={{
              padding: 24,
              minHeight: `calc(100vh - ${pageContentMarginGap * 2}px)`,
              background: colorBgContainer,
              borderRadius: borderRadiusLG,
            }}
          >
            <Outlet />
          </div>
        </Content>
        {/* <Footer style={{ textAlign: 'center' }}>
          Ant Design ©{new Date().getFullYear()} Created by Ant UED
        </Footer> */}
      </Layout>
    </Layout>
  )
}

addDisplayName(BuildPage, 'BuildPage')

export default BuildPage
