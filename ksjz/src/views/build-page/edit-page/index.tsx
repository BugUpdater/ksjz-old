import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@ant-design/v5-patch-for-react-19';

import App from './App.tsx'

/**
 * 编辑模式
 * - edit-page-xxx.ksjz.store
 * - /edit-page
 */
const isEditMode = window.location.hostname.startsWith('edit-page-') || window.location.pathname.startsWith('/edit-page')

if (isEditMode) {
  createRoot(document.getElementById('ksjz-edit-page-root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
