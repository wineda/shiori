import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/tokens.css'
import './styles/base.css'
import './i18n'
import App from './App'

// Self-hosted fonts for the real site. The single-page preview build (VITE_ARTIFACT=1)
// loads the same families from Google Fonts instead, so it ships as three files.
if (import.meta.env.VITE_ARTIFACT !== '1') {
  void import('./fonts')
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
