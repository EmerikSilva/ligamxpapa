import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../css/temas.css'
import '../css/styles.css'
import '../css/layout.css'
import { AppProvider } from './context/AppContext'
import App from './App'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppProvider>
      <App />
    </AppProvider>
  </StrictMode>
)
