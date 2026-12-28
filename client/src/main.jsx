import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import './theme/paper.css'
import App from './App.jsx'
import { SoundProvider } from './sound/SoundProvider'
import ThemeProvider from './theme/ThemeProvider'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <SoundProvider>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </SoundProvider>
    </BrowserRouter>
  </StrictMode>,
)
