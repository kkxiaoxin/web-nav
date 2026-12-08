import React from 'react'
import ReactDOM from 'react-dom/client'
import { APP_CONFIG } from './config/app'
import { preloadFabIcons } from './config/preloadFabIcons'
import { App } from './App'
import { getPublicFilePath } from './utils/prefix'

preloadFabIcons()
import 'lxgw-wenkai-webfont/style.css'
import './styles/main.css'

document.title = APP_CONFIG.TITLE

if (APP_CONFIG.SHOW_BACKGROUND !== 0) {
  const backdropImage = getPublicFilePath('/background.jpg')
  document.documentElement.style.setProperty('--backdrop-image', `url("${backdropImage}")`)
}

const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]') || document.createElement('link')
favicon.rel = 'icon'
favicon.href = `${import.meta.env.BASE_URL}favicon.ico`
document.head.appendChild(favicon)

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
