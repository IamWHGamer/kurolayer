// Aplica no app as cores e a letra escolhidas em Ajustes.
import { Capacitor, SystemBars } from '@capacitor/core'
import { useSyncExternalStore } from 'react'
import { variaveis } from './lib/tema.js'

export const LETRAS = { inter: ['Inter', '100 900'], archivo: ['Archivo', '100 900'], jakarta: ['Plus Jakarta Sans', '200 800'], figtree: ['Figtree', '300 900'], fraunces: ['Fraunces', '100 900'], baloo: ['Baloo 2', '400 800'], bebas: ['Bebas Neue', '400'] }
const abertas = new Set(['inter', 'archivo', 'figtree'])
function letra(k) {
  const id = LETRAS[k] ? k : 'inter'
  if (!abertas.has(id)) { abertas.add(id); const f = new FontFace(`App ${LETRAS[id][0]}`, `url(./fontes/${id}.woff2)`, { weight: LETRAS[id][1] }); document.fonts.add(f); f.load().catch(() => abertas.delete(id)) }
  return id === 'inter' ? "'Inter Variable'" : id === 'archivo' ? "'Archivo Variable'" : id === 'figtree' ? "'Figtree Variable'" : `'App ${LETRAS[id][0]}'`
}
function vestir(m) {
  const { esquema, ...v } = variaveis(m || {}); const s = document.documentElement.style
  for (const k in v) s.setProperty(k, v[k])
  s.setProperty('--titulo', `${letra(m?.letra)}, 'Segoe UI', sans-serif`); s.colorScheme = esquema
  // Hora e bateria do iPhone: claras no tema escuro, escuras no claro.
  if (Capacitor.isNativePlatform()) SystemBars.setStyle({ style: esquema === 'dark' ? 'DARK' : 'LIGHT' }).catch(() => {})
  s.setProperty('--texto', `${!m?.letra || m.letra === 'inter' ? "'Inter Variable'" : "'Figtree Variable'"}, 'Segoe UI', -apple-system, sans-serif`); s.setProperty('--largura', m?.letra === 'archivo' ? '116%' : '100%')
  if (m?.letra === 'bebas') s.setProperty('--aperto', '.01em'); else s.removeProperty('--aperto')
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', v['--fundo'])
}
const guardada = () => { try { return JSON.parse(localStorage.getItem('marca')) } catch { return null } }
/** Guarda para o app já abrir com a cor certa da próxima vez. */
export function aplicarMarca(m) { try { localStorage.setItem('marca', JSON.stringify(m)) } catch { /* sem espaço: aplica só agora */ } vestir(m) }
export const experimentar = vestir
export const restaurar = () => vestir(guardada())

const estreito = matchMedia('(max-width: 760px)')
export const useCelular = () => useSyncExternalStore((f) => { estreito.addEventListener('change', f); return () => estreito.removeEventListener('change', f) }, () => estreito.matches)
if (window.camadaPC) document.documentElement.classList.add('no-pc')
