import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource/space-grotesk/latin-700.css'
import './styles/app.css'
import { restoreSpaRoute } from './router/routes'
import { I18nProvider } from '@/shared/i18n/context'
import App from './App'

restoreSpaRoute(window, import.meta.env.BASE_URL)
createRoot(document.getElementById('root')!).render(
  <I18nProvider>
    <App />
  </I18nProvider>,
)
