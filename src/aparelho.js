// Tudo o que depende do aparelho: iPhone (Capacitor), PC (Electron) ou navegador.
import { Capacitor } from '@capacitor/core'
import { App as AppNativo } from '@capacitor/app'
import { Preferences } from '@capacitor/preferences'
import { BiometricAuth } from '@aparajita/capacitor-biometric-auth'
import { CamadaVisao } from 'camada-visao'

export const iphone = Capacitor.isNativePlatform()
export const pc = !!window.camadaPC
export const aparelho = {
  tipo: iphone ? 'iphone' : pc ? 'pc' : 'navegador',
  nome: iphone ? 'iPhone' : pc ? `PC ${window.camadaPC.nome}` : 'Navegador',
}

export const guardar = (k, v) => (pc && k === 'token' ? window.camadaPC.guardarSessao(v) : v == null ? Preferences.remove({ key: k }) : Preferences.set({ key: k, value: JSON.stringify(v) }))
export async function lembrar(k) {
  if (pc && k === 'token') return window.camadaPC.lerSessao()
  const { value } = await Preferences.get({ key: k })
  try { return value ? JSON.parse(value) : null } catch { return null }
}

/** Face ID, Touch ID ou a senha do iPhone. Devolve true só se a pessoa confirmar. */
export async function confirmarDono(motivo) {
  if (!iphone) return true
  try {
    await BiometricAuth.authenticate({ reason: motivo, cancelTitle: 'Cancelar', allowDeviceCredential: true, iosFallbackTitle: 'Usar a senha do iPhone' })
    return true
  } catch { return false }
}
export async function temSenhaNoIphone() {
  if (!iphone) return true
  try { return (await BiometricAuth.checkBiometry()).deviceIsSecure } catch { return false }
}

export function aoAbrirLink(fn) {
  if (!iphone) return () => {}
  AppNativo.getLaunchUrl().then((r) => r?.url && fn(r.url))
  const h = AppNativo.addListener('appUrlOpen', (e) => fn(e.url))
  return () => h.then((x) => x.remove())
}
export function aoMudarFoco(fn) {
  if (!iphone) return () => {}
  const h = AppNativo.addListener('appStateChange', (e) => fn(e.isActive))
  return () => h.then((x) => x.remove())
}

export function avisar(titulo, corpo) {
  if (pc && 'Notification' in window) new Notification(titulo, { body: corpo })
}

// ---------- fotos ----------
export function abrirFoto(arquivo) {
  return new Promise((ok, falha) => {
    const url = URL.createObjectURL(arquivo); const img = new Image()
    img.onload = () => { URL.revokeObjectURL(url); ok(img) }
    img.onerror = () => { URL.revokeObjectURL(url); falha(new Error('Não consegui abrir essa foto. Tente JPG ou PNG.')) }
    img.src = url
  })
}
export function reduzir(img, max, fonte = img, transparente) {
  const e = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(img.width * e)); c.height = Math.max(1, Math.round(img.height * e))
  const x = c.getContext('2d', { willReadFrequently: true })
  if (!transparente) { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height) }
  x.drawImage(fonte, 0, 0, c.width, c.height)
  return c
}

let leitor
async function lerComTesseract(canvas) {
  leitor ||= (async () => {
    const { createWorker } = await import('tesseract.js')
    const base = new URL('./ocr/', document.baseURI).href
    return createWorker('eng', 1, { workerPath: base + 'worker.min.js', corePath: base, langPath: base, workerBlobURL: false, cacheMethod: 'none' })
  })()
  try { return (await (await leitor).recognize(canvas)).data.text } catch (e) { leitor = null; throw e }
}
/** Lê o texto da foto sem mandar nada para a internet. */
export async function lerTexto(canvas) {
  if (iphone) {
    try { return (await CamadaVisao.lerTexto({ base64: canvas.toDataURL('image/jpeg', 0.9).split(',')[1] })).linhas.join('\n') } catch { /* cai no leitor reserva */ }
  }
  return lerComTesseract(canvas)
}

/** Salva no PC ou abre o compartilhar do iPhone. */
export async function entregar(nome, base64, tipo = 'application/pdf') {
  const b = new Blob([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], { type: tipo }); const f = new File([b], nome, { type: tipo })
  if (iphone && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }) } catch (e) { if (e.name !== 'AbortError') throw new Error('O iPhone não deixou compartilhar. Baixe pelo PC.') } return }
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000)
}
