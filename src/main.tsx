import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Caption fonts, self-hosted (served from this app, never from a font CDN). See src/lib/fonts.ts.
import '@fontsource-variable/inter'
import '@fontsource-variable/plus-jakarta-sans'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/montserrat'
import '@fontsource-variable/outfit'
import '@fontsource-variable/nunito'
import '@fontsource-variable/space-grotesk'
import '@fontsource-variable/playfair-display'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
