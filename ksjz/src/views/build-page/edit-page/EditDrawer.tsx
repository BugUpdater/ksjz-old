import { Drawer, type DrawerProps } from 'antd';

// import styles from './EditDrawer.module.scss'

interface EditDrawerProps extends DrawerProps {
  data: string;
}

function EditDrawer(props: EditDrawerProps) {
  const { data, ...drawerProps } = props;

  return (
    <Drawer
      {...drawerProps}
    >
      <div>{data}</div>
      <p>Some contents...</p>
      <p>Some contents...</p>
      <p>Some contents...</p>
    </Drawer>
  )
}

export default EditDrawer
