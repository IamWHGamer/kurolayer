// Conversa com o PC da empresa. No iPhone, descobre sozinho qual endereço está respondendo.
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { aparelho, guardar, iphone, lembrar } from './aparelho.js'

let base = ''
let token = null
let enderecos = []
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
  token = await lembrar('token')
  enderecos = (await lembrar('enderecos')) || []
  if (iphone && enderecos.length) await procurar()
}
export async function guardarToken(t) { token = t; await guardar('token', t) }
export async function guardarEnderecos(l) { enderecos = l; await guardar('enderecos', l) }

export function arrumarEndereco(t) {
  let e = t.trim().replace(/\/+$/, '')
  if (!/^https?:\/\//.test(e)) e = 'http://' + e
  if (!/:\d+$/.test(e) && e.startsWith('http://')) e += ':4780'
  return e
}

const testar = async (e) => {
  const r = await fetch(`${e}/api/estado`, { signal: AbortSignal.timeout(4000) })
  if ((await r.json()).app !== 'camada') throw new Error()
  return e
}
export async function procurar(lista = enderecos) {
  try { base = await Promise.any(lista.map(testar)); return true } catch { return false }
}

export class ErroRede extends Error {}

export async function chamar(metodo, rota, corpo, tentarDeNovo = true) {
  let r
  try {
    r = await fetch(`${base}/api/${rota}`, {
      method: metodo, signal: AbortSignal.timeout(rota.startsWith('criador') ? 90000 : 30000),
      headers: { ...(token && { authorization: `Bearer ${token}` }), ...(corpo && { 'content-type': 'application/json' }) },
      body: corpo ? JSON.stringify(corpo) : undefined,
    })
  } catch {
    // Só repete leituras: repetir um "salvar" poderia duplicar.
    if (metodo === 'GET' && tentarDeNovo && iphone && (await procurar())) return chamar(metodo, rota, corpo, false)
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
  let r; try { r = await fetch(`${base}/api/${rota}`, { method: 'POST', headers: { ...(token && { authorization: `Bearer ${token}` }), 'content-type': 'application/octet-stream' }, body: arquivo }) } catch { throw new ErroRede('O arquivo não chegou ao PC. Tente de novo.') }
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
  const lista = (u.searchParams.get('e') || '').split(',').filter((e) => /^http:\/\/[\w.-]+:\d+$/.test(e))
  if (!(await procurar(lista))) throw new Error('Não achei o PC. Confira se o iPhone está no mesmo Wi-Fi e se o KuroLayer está aberto no PC.')
  const r = await chamar('POST', 'parear', { token: u.searchParams.get('t'), aparelho })
  await guardarEnderecos(lista); await guardarToken(r.token)
}
