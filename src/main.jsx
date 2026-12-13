import { createRoot } from 'react-dom/client'
import '@fortawesome/fontawesome-free/css/fontawesome.min.css'
import '@fortawesome/fontawesome-free/css/solid.min.css'
import '@fortawesome/fontawesome-free/css/brands.min.css'
import '@fontsource/hind-siliguri/400.css'
import '@fontsource/hind-siliguri/700.css'
import '@fontsource/rajdhani/700.css'
import { I18n } from './i18n'
import { Toasts } from './ui'
import App from './App'
import { getTheme, setTheme } from './lib'
import './index.css'

setTheme(getTheme())
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))

createRoot(document.getElementById('root')).render(<I18n><App /><Toasts /></I18n>)
