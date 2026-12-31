// Before everything: old addresses send people to the current one.
import { leaving } from './pwa/domain'
// First: catch the install prompt before anything else runs.
import './pwa/install'
// Then: new app versions (and picking up the screen after an update).
import './pwa/update'
// Phones: submitting puts the keyboard away.
import './pwa/keyboard'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { BrowserRouter } from 'react-router'

if (!leaving) createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <StrictMode>
      <App />
    </StrictMode>
  </BrowserRouter>
)
