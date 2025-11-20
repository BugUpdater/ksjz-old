// import styles from './EditPanel.module.scss'

interface EditPanelProps {
  pageId: string;
  data: string;
}

function EditPanel(props: EditPanelProps) {
  const { pageId, data } = props;

  return (
    <div>
      <div>编辑面板</div>
      <div>pageId: {pageId}</div>
      <div>{data}</div>
    </div>
  )
}

export default EditPanel
