import { createRoot } from 'react-dom/client'
import '@fontsource-variable/archivo/wdth.css'
import '@fontsource-variable/figtree'
import '@fontsource-variable/inter'
import './estilo.css'
import './visual.css'
import { restaurar } from './aparencia.js'
import { App } from './App.jsx'

restaurar()

createRoot(document.getElementById('raiz')).render(<App />)
