// import styles from './EditPanel.module.scss'

interface EditPanelProps {
  data: string;
}

function EditPanel(props: EditPanelProps) {
  const { data } = props;

  return (
    <div>
      <div>编辑面板</div>
      <div>{data}</div>
    </div>
  )
}

export default EditPanel
