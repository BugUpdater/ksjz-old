import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import App from './App.tsx'

/**
 * 编辑模式
 * - edit-page-xxx.ksjz.store
 * - /edit-page
 */
const isEditMode = window.location.hostname.startsWith('edit-page-') || window.location.pathname.startsWith('/edit-page')

if (isEditMode) {
  createRoot(document.getElementById('ksjz-edit-page-popup')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
