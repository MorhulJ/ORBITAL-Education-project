import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource/space-grotesk/latin-700.css'
import './styles/app.css'
import { restoreSpaRoute } from './app/routes'
import App from './App'

restoreSpaRoute(window, import.meta.env.BASE_URL)
createRoot(document.getElementById('root')!).render(<App />)
