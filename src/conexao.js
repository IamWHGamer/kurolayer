// Conversa com o PC da empresa. No iPhone, descobre sozinho qual endereço está respondendo.
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { chaveDe, hmac, quemE, sortear, textoDoPC, textoDoPedido } from './lib/prova.js'
import { aparelho, guardar, iphone, lembrar } from './aparelho.js'

let base = ''
let token = null
let enderecos = []
let chave = null // resumo do token: assina os pedidos do iPhone
let provado = 0 // quando o PC provou quem é pela última vez
let desvio = 0 // diferença entre o relógio do PC e o do iPhone
let estranho = false // alguém respondeu, mas não provou ser o seu PC
let versao = 0
let aoPerderSessao = () => {}
const ouvintes = new Set()
export const mudou = (v) => { if (v !== versao) { versao = v; ouvintes.forEach((f) => f()) } }
const ouvir = (f) => { ouvintes.add(f); return () => ouvintes.delete(f) }

export const fotoUrl = (f) => (f ? `${base}/fotos/${f}` : null)
export const temToken = () => !!token
export const definirAoPerderSessao = (f) => { aoPerderSessao = f }
export const temEndereco = () => !iphone || enderecos.length > 0

export async function carregarConexao() {
  usarToken(await lembrar('token'))
  enderecos = (await lembrar('enderecos')) || []
  if (iphone && enderecos.length) await procurar()
}
const usarToken = (t) => { token = t; chave = iphone && t ? chaveDe(t) : null; provado = 0 }
export const naoReconhecido = () => estranho
export async function guardarToken(t) { usarToken(t); await guardar('token', t) }
export async function guardarEnderecos(l) { enderecos = l; await guardar('enderecos', l) }

const valido = (e) => typeof e === 'string' && /^http:\/\/[\w.-]+:\d+$/.test(e)
/** Aprende os endereços atuais do PC. Assim, ligar o Tailscale depois não pede um QR code novo. */
export async function aprenderEnderecos() {
  if (!iphone || !token) return
  try { const { enderecos: l } = await chamar('GET', 'eu/enderecos'); const n = [...new Set([...(l || []).filter(valido), base].filter(Boolean))]; if (n.length && n.join() !== enderecos.join()) await guardarEnderecos(n) } catch { /* PC de versão antiga ou sem rede: fica com os que já tem */ }
}

export function arrumarEndereco(t) {
  let e = t.trim().replace(/\/+$/, '')
  if (!/^https?:\/\//.test(e)) e = 'http://' + e
  if (!/:\d+$/.test(e) && e.startsWith('http://')) e += ':4780'
  return e
}

const testar = async (e) => {
  if (!chave) { const r = await fetch(`${e}/api/estado`, { signal: AbortSignal.timeout(8000) }); if ((await r.json()).app !== 'camada') throw new Error(); return e }
  // Fora de casa, outro aparelho pode ter o mesmo endereço do PC. Só fala com quem provar que conhece a chave.
  const k = chave; const n = sortear(); const r = await (await fetch(`${e}/api/prova?q=${quemE(k)}&n=${n}`, { signal: AbortSignal.timeout(8000) })).json()
  if (r.prova !== hmac(k, textoDoPC(n, r.hora))) { if (r.app === 'camada') estranho = true; throw new Error() }
  desvio = r.hora - Date.now(); return e
}
export async function procurar(lista = enderecos) {
  estranho = false
  try { base = await Promise.any(lista.map(testar)); provado = Date.now(); estranho = false; return true } catch { provado = 0; return false }
}
/** Confere o PC de novo a cada poucos segundos, porque o iPhone pode ter trocado de rede. */
let conferindo = null
async function garantirPC() {
  if (!chave || Date.now() - provado < 8000) return
  conferindo ||= (async () => { try { if (base) { await testar(base); provado = Date.now(); estranho = false; return true } } catch { /* procura nos outros endereços */ } return procurar() })().finally(() => { conferindo = null })
  if (!(await conferindo)) throw new ErroRede(estranho ? 'O PC não reconhece mais este iPhone. Conecte de novo pelo QR code.' : 'Não consegui falar com o PC da empresa.')
}
function credencial(metodo, url) {
  if (!token) return {}
  if (!chave) return { authorization: `Bearer ${token}` }
  const u = new URL(url); const hora = Date.now() + desvio; const n = sortear()
  return { authorization: `Assinado ${quemE(chave)}.${hora}.${n}.${hmac(chave, textoDoPedido(metodo, u.pathname + u.search, hora, n))}` }
}

export class ErroRede extends Error {}

export async function chamar(metodo, rota, corpo, tentarDeNovo = true) {
  let r
  await garantirPC()
  try {
    const url = `${base}/api/${rota}`
    r = await fetch(url, {
      method: metodo, signal: AbortSignal.timeout(rota.startsWith('criador') ? 90000 : 30000),
      headers: { ...credencial(metodo, url), ...(corpo && { 'content-type': 'application/json' }) },
      body: corpo ? JSON.stringify(corpo) : undefined,
    })
  } catch {
    provado = 0
    // Só repete leituras: repetir um "salvar" poderia duplicar.
    if (metodo === 'GET' && tentarDeNovo && iphone && (await procurar())) return chamar(metodo, rota, corpo, false)
    if (metodo !== 'GET' && iphone) procurar()
    throw new ErroRede('Não consegui falar com o PC da empresa.')
  }
  const d = await r.json().catch(() => ({}))
  if (!r.ok) {
    if (r.status === 401 && token && !rota.startsWith('entrar') && rota !== 'parear') { await guardarToken(null); aoPerderSessao() }
    throw new Error(d.erro || 'Algo deu errado. Tente de novo.')
  }
  if (metodo !== 'GET' && !rota.startsWith('kuro') && !['projetos/calcular', 'site/rascunho', 'criador/ideias'].includes(rota) && !/^pedidos\/\d+\/(cartao|conferir)$/.test(rota)) mudou(versao + 1)
  return d
}

/** Manda um arquivo inteiro para o PC, sem passar por texto. */
export async function enviarArquivo(rota, arquivo) {
  await garantirPC(); const url = `${base}/api/${rota}`
  let r; try { r = await fetch(url, { method: 'POST', headers: { ...credencial('POST', url), 'content-type': 'application/octet-stream' }, body: arquivo }) } catch { throw new ErroRede('O arquivo não chegou ao PC. Tente de novo.') }
  const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.erro || 'Não consegui usar esse arquivo.')
  return d
}

/** Lê uma rota e atualiza sozinho quando algo muda no PC ou no iPhone. */
export function useDados(rota) {
  const v = useSyncExternalStore(ouvir, () => versao)
  const [e, setE] = useState({ dados: null, erro: null, rota: null })
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!rota) return
    let vivo = true
    chamar('GET', rota).then((dados) => vivo && setE({ dados, erro: null, rota }), (erro) => vivo && setE((a) => ({ dados: a.rota === rota ? a.dados : null, erro: erro.message, rota })))
    return () => { vivo = false }
  }, [rota, v, n])
  return { dados: e.rota === rota ? e.dados : null, erro: e.erro, recarregar: useCallback(() => setN((x) => x + 1), []) }
}

export async function parear(link) {
  const u = new URL(link)
  if (u.protocol !== 'camada:') throw new Error('Esse QR code não é do KuroLayer.')
  const lista = (u.searchParams.get('e') || '').split(',').filter(valido)
  const antes = token; usarToken(null) // PC novo não conhece a chave antiga
  try {
    if (!(await procurar(lista))) throw new Error('Não achei o PC. Confira se o KuroLayer está aberto no PC e se o iPhone está no mesmo Wi-Fi ou com o Tailscale ligado.')
    const r = await chamar('POST', 'parear', { token: u.searchParams.get('t'), aparelho })
    await guardarEnderecos(lista); await guardarToken(r.token)
  } catch (e) { if (!token) usarToken(antes); throw e }
}
