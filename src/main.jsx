import { createRoot } from 'react-dom/client'
import { I18n } from './i18n'
import App from './App'
import './index.css'

createRoot(document.getElementById('root')).render(<I18n><App /></I18n>)
