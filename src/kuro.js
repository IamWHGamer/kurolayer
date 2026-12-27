// Microfone, voz e preferências do Kuro neste aparelho.
import { useSyncExternalStore } from 'react'
import { guardar, iphone, lembrar } from './aparelho.js'
import { chamar } from './conexao.js'
import { Cortador, paraBase64 } from './lib/cortador.js'
import { escolherVoz, timbreDe } from './lib/timbre.js'

const PADRAO = { ligado: true, chamar: false, mic: '', falar: true, genero: 'masculina', timbre: null, velocidade: 1.05, cor: '', escondida: false }
let loja = { local: PADRAO, remoto: null, pronto: false, pausa: false }; const ouvintes = new Set()
const por = (d) => { loja = { ...loja, ...d }; ouvintes.forEach((f) => f()) }
export const useKuro = () => useSyncExternalStore((f) => { ouvintes.add(f); return () => ouvintes.delete(f) }, () => loja)
export const mudarLocal = (d) => { const local = { ...loja.local, ...d }; por({ local }); return guardar('kuro', local) }
/** Enquanto a pessoa grava ou testa a voz, o Kuro não escuta. */
export const pausar = (pausa) => por({ pausa })
export const porRemoto = (remoto) => por({ remoto })
export async function carregarKuro() { window.speechSynthesis?.getVoices(); const l = await lembrar('kuro'); por({ local: { ...PADRAO, ...l }, pronto: true }); por({ remoto: await chamar('GET', 'kuro') }) }
export const mudarRemoto = async (d) => porRemoto(await chamar('PUT', 'kuro', d))
export const esquecerKuro = () => por({ remoto: null })

const ERROS = { NotAllowedError: iphone ? 'O iPhone não deixou usar o microfone. Libere em Ajustes > KuroLayer > Microfone.' : 'O Windows não deixou usar o microfone. Libere em Configurações > Privacidade > Microfone.', NotFoundError: 'Não achei nenhum microfone.', NotReadableError: 'Outro programa está segurando o microfone.', OverconstrainedError: 'O microfone escolhido não está conectado.' }
/** Abre o microfone e avisa a cada fala completa. */
export async function abrirMicrofone({ mic, aoFalar, aoNivel, aoSoltar, corte }) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Este aparelho não deixa usar o microfone aqui.')
  const som = { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }; let fluxo; let trocou = false
  try { fluxo = await navigator.mediaDevices.getUserMedia({ audio: { ...som, ...(mic && { deviceId: { exact: mic } }) } }) } catch (e) {
    // O microfone escolhido foi desconectado: usa o padrão em vez de ficar surdo.
    if (mic && ['OverconstrainedError', 'NotFoundError'].includes(e.name)) { try { fluxo = await navigator.mediaDevices.getUserMedia({ audio: som }); trocou = true } catch (e2) { throw new Error(ERROS[e2.name] || 'Não consegui abrir o microfone.') } } else throw new Error(ERROS[e.name] || 'Não consegui abrir o microfone.')
  }
  const Ctx = window.AudioContext || window.webkitAudioContext; let ctx; try { ctx = new Ctx({ sampleRate: 16000 }) } catch { ctx = new Ctx() }
  const fonte = ctx.createMediaStreamSource(fluxo); const no = ctx.createScriptProcessor(2048, 1, 1); const c = new Cortador(ctx.sampleRate, corte); const m = { mudo: false, trocou, taxa: ctx.sampleRate, falando: () => !!c.fala, zerar: () => c.zerar() }
  no.onaudioprocess = (e) => { if (m.mudo) { if (c.fala) c.zerar(); return } const f = c.por(e.inputBuffer.getChannelData(0)); aoNivel?.(c.nivel, !!c.fala); if (f) aoFalar({ pcm: paraBase64(f), taxa: ctx.sampleRate }) }
  fonte.connect(no); no.connect(ctx.destination)
  // O iPhone só libera o som depois de um toque na tela.
  const acordar = () => { if (ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => {}) }; acordar(); addEventListener('pointerdown', acordar)
  const trilha = fluxo.getAudioTracks()[0]; trilha.onended = () => { m.fechar(); aoSoltar?.() }
  m.fechar = () => { removeEventListener('pointerdown', acordar); trilha.onended = null; no.onaudioprocess = null; fluxo.getTracks().forEach((t) => t.stop()); if (ctx.state !== 'closed') ctx.close().catch(() => {}) }
  return m
}
export async function microfones() { const l = await navigator.mediaDevices?.enumerateDevices?.() || []; return l.filter((d) => d.kind === 'audioinput' && d.deviceId && !['default', 'communications'].includes(d.deviceId)) }

export const vozes = () => (window.speechSynthesis?.getVoices() || []).filter((v) => /^pt/i.test(v.lang) && v.localService)
let guardada // sem referência, o navegador pode descartar a fala antes do fim
function dizerReserva(texto, { genero, velocidade }) {
  return new Promise((ok) => {
    const s = window.speechSynthesis; if (!s || !texto) return ok(); s.cancel(); const u = new SpeechSynthesisUtterance(texto); guardada = u; u.lang = 'pt-BR'; u.rate = velocidade; const v = vozes(); if (!v.length) return ok(); const e = escolherVoz(v, genero); u.voice = e.voz; u.pitch = e.tom
    const fim = () => { clearTimeout(t); guardada = null; ok() }; const t = setTimeout(fim, 3000 + texto.length * 110); u.onend = fim; u.onerror = fim; s.speak(u)
  })
}
let ctxBipe; const contextoSom = () => { ctxBipe ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctxBipe.state !== 'running') ctxBipe.resume().catch(() => {}); return ctxBipe }
let vezFala = 0; let tocando = null
export const calar = () => { vezFala++; window.speechSynthesis?.cancel(); try { tocando?.stop() } catch { /* já tinha acabado */ } tocando = null }
/** Fala frase por frase: enquanto uma toca, a próxima já está sendo feita. */
export async function dizer(texto, local) {
  calar(); const n = vezFala; if (!texto) return
  if (!loja.remoto?.fala) return dizerReserva(texto, local)
  const partes = texto.match(/[^.!?]+[.!?]*(?=\s|$)\s*/g) || [texto]; const fazer = (t) => chamar('POST', 'kuro/dizer', { texto: t, timbre: timbreDe(local).id, velocidade: local.velocidade }).catch(() => null)
  let prox = fazer(partes[0])
  for (let i = 0; i < partes.length; i++) {
    const r = await prox; if (n !== vezFala) return; prox = i + 1 < partes.length ? fazer(partes[i + 1]) : null
    if (!r) return dizerReserva(partes.slice(i).join(''), local)
    try { const c = contextoSom(); if (c.state !== 'running') { await Promise.race([c.resume(), new Promise((ok) => setTimeout(ok, 400))]); if (c.state !== 'running') throw new Error('som bloqueado') } const a = await c.decodeAudioData(Uint8Array.from(atob(r.wav), (x) => x.charCodeAt(0)).buffer); if (n !== vezFala) return
      await new Promise((ok) => { const f = c.createBufferSource(); f.buffer = a; f.connect(c.destination); tocando = f; const t = setTimeout(ok, a.duration * 1000 + 1500); f.onended = () => { clearTimeout(t); ok() }; f.start() }) } catch { return dizerReserva(partes.slice(i).join(''), local) }
    if (n !== vezFala) return
  }
}
export function bipe(sobe = true) { try { const c = contextoSom(); const g = c.createGain(); g.connect(c.destination); const t = c.currentTime; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2); const o = c.createOscillator(); o.frequency.setValueAtTime(sobe ? 520 : 700, t); o.frequency.setValueAtTime(sobe ? 780 : 470, t + 0.09); o.connect(g); o.start(t); o.stop(t + 0.22) } catch { /* sem som, o visual avisa */ } }
