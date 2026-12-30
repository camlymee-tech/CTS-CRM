import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './phong.css'
import './index.css'
import App from './App.jsx'
import { chanNutCallio } from './lib/chanNutCallio'

chanNutCallio()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
