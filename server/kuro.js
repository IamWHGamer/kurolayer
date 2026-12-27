// O Kuro do lado do PC: ouve, reconhece a voz da pessoa e guarda as preferências dela.
import { fork } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { agora } from './banco.js'
import { Erro, criarFreio } from './seguranca.js'
import { acharChamada, apelidoDe } from '../src/lib/kuro.js'
import { TIMBRES, porExtenso } from '../src/lib/timbre.js'

const aqui = path.dirname(fileURLToPath(import.meta.url))
const DESCANSO = 10 * 60e3
/** No programa instalado o motor fica em resources/voz. No projeto, em voz/ e node_modules. */
function lugares() {
  const inst = process.resourcesPath && path.join(process.resourcesPath, 'voz')
  if (inst && fs.existsSync(path.join(inst, 'ouvido.mjs'))) return { pasta: inst, script: path.join(inst, 'ouvido.mjs'), motor: path.join(inst, 'motor', 'sherpa-onnx-node', 'sherpa-onnx.js') }
  const raiz = path.join(aqui, '..'); return { pasta: path.join(raiz, 'voz'), script: path.join(aqui, 'ouvido.mjs'), motor: path.join(raiz, 'node_modules', 'sherpa-onnx-node', 'sherpa-onnx.js') }
}

export function criarOuvido() {
  let p = null; let pronto = null; let n = 0; let sono; const espera = new Map(); const L = lugares()
  const existe = () => fs.existsSync(path.join(L.pasta, 'modelo', 'encoder.int8.onnx')) && fs.existsSync(L.motor)
  const parar = () => { clearTimeout(sono); const x = p; p = null; pronto = null; x?.kill(); for (const e of espera.values()) e.falha(new Erro(503, 'O Kuro parou de ouvir. Tente de novo.')); espera.clear() }
  function ligar() {
    return (pronto ||= new Promise((ok, falha) => {
      const x = fork(L.script, [L.pasta, L.motor], { serialization: 'advanced', stdio: 'ignore', execArgv: [] }); p = x
      const cair = () => { if (p === x) parar(); falha(new Erro(503, 'O Kuro não conseguiu ligar o ouvido. Feche e abra o KuroLayer.')) }
      const t = setTimeout(cair, 40e3); x.once('error', cair); x.once('exit', () => { clearTimeout(t); cair() })
      x.on('message', (m) => { if (m.pronto) { clearTimeout(t); return ok() } const e = espera.get(m.id); espera.delete(m.id); if (m.erro) e?.falha(new Erro(500, 'Não entendi esse áudio. Tente de novo.')); else e?.ok(m) })
    }))
  }
  const fala = () => fs.existsSync(path.join(L.pasta, 'fala', 'vocoder.int8.onnx')) && fs.existsSync(L.motor)
  async function pedir(dados) {
    if (espera.size > 6) throw new Erro(429, 'Muita coisa ao mesmo tempo. Fale de novo em um instante.')
    clearTimeout(sono); await ligar()
    const id = ++n; const r = await new Promise((ok, falha) => { const t = setTimeout(() => { espera.delete(id); falha(new Erro(504, 'Demorei para entender. Tente de novo.')) }, 20e3); espera.set(id, { ok: (v) => { clearTimeout(t); ok(v) }, falha: (e) => { clearTimeout(t); falha(e) } }); p.send({ id, ...dados }) })
    clearTimeout(sono); sono = setTimeout(parar, DESCANSO); sono.unref(); return r
  }
  async function ouvir(pcm, taxa, texto) { if (!existe()) throw new Erro(503, 'A parte de voz não veio nesta instalação. Você ainda pode escrever para o Kuro.'); return pedir({ pcm, taxa, texto }) }
  const prontas = new Map() // as últimas frases ditas, para não gerar de novo
  async function falar(frase, timbre, velocidade) {
    if (!fala()) throw new Erro(503, 'A voz do Kuro não veio nesta instalação.')
    const k = `${timbre}|${velocidade}|${frase}`; let b = prontas.get(k); if (!b) { b = Buffer.from((await pedir({ frase, timbre, velocidade })).wav).toString('base64'); prontas.set(k, b); if (prontas.size > 40) prontas.delete(prontas.keys().next().value) } return b
  }
  let quente = null // o processo que já carregou a voz
  const aquecer = async () => { if (!fala()) return; await ligar(); if (quente === p) return; quente = p; await pedir({ aquecer: true }).catch(() => { quente = null }) }
  return { ouvir, falar, existe, fala, parar, ligar, aquecer }
}

const cos = (a, b) => { let p = 0; let q = 0; let r = 0; for (let i = 0; i < a.length; i++) { p += a[i] * b[i]; q += a[i] ** 2; r += b[i] ** 2 } return p / Math.sqrt(q * r || 1) }
const media = (l) => l[0].map((_, i) => l.reduce((s, v) => s + v[i] / Math.hypot(...v), 0) / l.length)
/** Parecido o bastante? Falas curtas trazem menos voz, então pedem uma nota um pouco menor. */
export const RIGOR = { calmo: 0.5, normal: 0.58, rigido: 0.68 }
export const nota = (voz, v) => (voz && v ? Math.max(...[voz.longa, voz.curta].filter(Boolean).map((x) => (x.length === v.length ? cos(x, v) : 0))) : 0)
export const limite = (rigor, segundos) => RIGOR[rigor] - (segundos < 1.2 ? 0.14 : segundos < 2 ? 0.07 : 0)

export function rotasKuro({ rota, db, seg, texto }) {
  const ouvido = criarOuvido(); const PADRAO = { so_minha: true, rigor: 'normal', frases: [] }; const freio = criarFreio(240, 60e3); const reconhecido = new Map()
  const ler = (u) => { const l = db.um('SELECT * FROM kuro WHERE usuario_id=?', u); return { config: { ...PADRAO, ...(l ? JSON.parse(l.config) : {}) }, voz: l?.voz ? JSON.parse(l.voz) : null, treinada: l?.treinada || null } }
  const gravar = (u, d) => { const a = ler(u); const n = { ...a, ...d }; db.rodar('INSERT INTO kuro(usuario_id,config,voz,treinada) VALUES(?,?,?,?) ON CONFLICT(usuario_id) DO UPDATE SET config=excluded.config, voz=excluded.voz, treinada=excluded.treinada', u, JSON.stringify(n.config), n.voz ? JSON.stringify(n.voz) : null, n.treinada) }
  const audio = (c, max = 16) => {
    const taxa = Number(c.taxa); if (!(taxa >= 8000 && taxa <= 48000)) throw new Erro(400, 'Não entendi esse áudio.')
    const pcm = Buffer.from(String(c.pcm || ''), 'base64'); if (pcm.length < 3000 || pcm.length % 2 || pcm.length > taxa * 2 * max) throw new Erro(400, 'Não entendi esse áudio.'); return [pcm, taxa]
  }
  // A impressão de voz nunca sai pela API: a tela só sabe se ela existe.
  const mostra = (u) => { const { config, voz, treinada } = ler(u); return { ...config, voz: !!voz, treinada, motor: ouvido.existe(), fala: ouvido.fala() } }

  rota('GET', 'kuro', 'equipe', ({ sessao }) => mostra(sessao.usuario_id))
  rota('PUT', 'kuro', 'equipe', async ({ sessao, corpo }) => {
    const a = ler(sessao.usuario_id).config
    const n = { so_minha: 'so_minha' in corpo ? !!corpo.so_minha : a.so_minha, rigor: Object.hasOwn(RIGOR, corpo.rigor) ? corpo.rigor : a.rigor, frases: Array.isArray(corpo.frases) ? corpo.frases.slice(0, 40).map((f) => ({ quando: texto(f?.quando, 80), faz: texto(f?.faz, 200) })).filter((f) => f.quando && f.faz) : a.frases }
    // Afrouxar a proteção da voz pede a senha: senão bastaria pegar o PC aberto.
    if ((a.so_minha && !n.so_minha) || RIGOR[n.rigor] < RIGOR[a.rigor]) await seg.conferirMinhaSenha(sessao.usuario_id, corpo.senha)
    gravar(sessao.usuario_id, { config: n }); return mostra(sessao.usuario_id)
  })
  /** Liga o motor antes da primeira fala, para ela não demorar. */
  rota('POST', 'kuro/acordar', 'equipe', async () => { if (!ouvido.existe()) return; await ouvido.ligar(); setTimeout(() => ouvido.aquecer().catch(() => {}), 50).unref() })
  /** Só devolve o que foi dito se chamaram o Kuro (ou se ele já estava esperando). Conversa em volta morre aqui. */
  rota('POST', 'kuro/ouvir', 'equipe', async ({ sessao, corpo }) => {
    freio.checar(String(sessao.usuario_id)); freio.contar(String(sessao.usuario_id))
    const [pcm, taxa] = audio(corpo); const { config, voz } = ler(sessao.usuario_id); const r = await ouvido.ouvir(pcm, taxa, true)
    const c = acharChamada(r.texto, voz?.apelidos); const direto = !!corpo.esperando
    if (!direto && (!c.chamou || (config.so_minha && !voz))) return { chamou: false }
    if (config.so_minha && voz) {
      // Um "sim" sozinho é curto demais para comparar bem. Vale uma nota menor só na resposta a um pedido em que a pessoa acabou de ser reconhecida.
      const resposta = direto && r.segundos < 0.8 && Date.now() - (reconhecido.get(sessao.id) || 0) < 30e3; const n = nota(voz, r.voz)
      if (n < (resposta ? 0.3 : limite(config.rigor, r.segundos))) return { chamou: c.chamou, outra: true }
      if (!resposta) reconhecido.set(sessao.id, Date.now())
    }
    return { chamou: c.chamou, texto: c.chamou ? c.resto : r.texto }
  })
  rota('POST', 'kuro/dizer', 'equipe', async ({ sessao, corpo }) => {
    freio.checar(`d${sessao.usuario_id}`); freio.contar(`d${sessao.usuario_id}`); const t = porExtenso(texto(corpo.texto, 400)); if (!t) throw new Erro(400, 'Nada para dizer.')
    const v = Number(corpo.velocidade); return { wav: await ouvido.falar(t, TIMBRES.some((x) => x.id === corpo.timbre) ? corpo.timbre : TIMBRES[0].id, v >= 0.7 && v <= 1.6 ? v : 1.05) }
  })
  rota('POST', 'kuro/voz', 'equipe', async ({ sessao, corpo }) => {
    await seg.conferirMinhaSenha(sessao.usuario_id, corpo.senha)
    const l = Array.isArray(corpo.falas) ? corpo.falas : []; if (l.length < 5 || l.length > 12) throw new Erro(400, 'Grave todas as frases.')
    const curtas = []; const longas = []; const apelidos = new Set()
    for (const f of l) { const [pcm, taxa] = audio(f, 14); const r = await ouvido.ouvir(pcm, taxa, !!f.chamada); if (!r.voz || r.segundos < (f.chamada ? 0.3 : 1.2)) throw new Erro(400, 'Uma das gravações ficou curta ou baixa demais. Grave de novo, mais perto do microfone.'); (f.chamada ? curtas : longas).push(r.voz); if (f.chamada && !acharChamada(r.texto).chamou) { const a = apelidoDe(r.texto); if (a) apelidos.add(a) } }
    if (curtas.length < 2 || longas.length < 3) throw new Erro(400, 'Grave todas as frases.')
    // Se uma frase não parece com as outras, tinha mais alguém falando ou muito barulho.
    const m = media(longas); if (longas.some((v) => cos(m, v) < 0.6)) throw new Erro(409, 'As gravações não parecem da mesma voz. Grave de novo num lugar mais silencioso.')
    gravar(sessao.usuario_id, { voz: { longa: m, curta: media(curtas), apelidos: [...apelidos] }, treinada: agora() }); return mostra(sessao.usuario_id)
  })
  /** Para a pessoa conferir se está funcionando. */
  rota('POST', 'kuro/testar', 'equipe', async ({ sessao, corpo }) => {
    const [pcm, taxa] = audio(corpo); const { config, voz } = ler(sessao.usuario_id); const r = await ouvido.ouvir(pcm, taxa, true); const minha = voz ? nota(voz, r.voz) >= limite(config.rigor, r.segundos) : null
    return { texto: minha === false ? '' : r.texto, minha, chamou: acharChamada(r.texto, voz?.apelidos).chamou }
  })
  rota('DELETE', 'kuro/voz', 'equipe', ({ sessao }) => gravar(sessao.usuario_id, { voz: null, treinada: null }))
  return ouvido
}
