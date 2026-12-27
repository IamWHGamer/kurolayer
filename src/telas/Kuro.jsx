import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, Mic, MicOff, Plus, Send, Settings, Trash2, X } from 'lucide-react'
import { iphone, pc } from '../aparelho.js'
import { chamar } from '../conexao.js'
import { Campo, Chave, Filtros, Folha, Garra, aviso, data, perguntar, useAcao } from '../ui.jsx'
import { ETAPAS, hojeISO } from '../ui.jsx'
import { EXEMPLOS, entender } from '../lib/kuro.js'
import { pedaco } from '../lib/kuro-telas.js'
import { TIMBRES, timbreDe } from '../lib/timbre.js'
import * as maos from '../lib/maos.js'
import { abrirMicrofone, bipe, calar, carregarKuro, dizer, esquecerKuro, microfones, mudarLocal, mudarRemoto, pausar, porRemoto, useKuro } from '../kuro.js'
import { escolherPerfil } from './Perfis.jsx'

const CORES = [['', 'Cor do app'], ['#00d2ff', 'Ciano'], ['#ff9f43', 'Âmbar'], ['#43d17f', 'Verde'], ['#b794f6', 'Roxo'], ['#ff6b66', 'Coral']]
const PROXIMA = Object.fromEntries(Object.entries(ETAPAS).map(([k, v]) => [k, v.proxima]))
const ESPERA = 9000
/** Ideias, vídeos e posts do perfil que está aberto agora. */
function doPerfil(d) { const id = Number(localStorage.getItem('perfil')); const p = d.perfis?.find((x) => x.id === id) || d.perfis?.[0]; if (!p) return {}; const ids = new Set(d.contas.filter((x) => x.perfil_id === p.id).map((x) => x.id)); return { conteudos: d.conteudos.filter((x) => x.perfil_id === p.id), postagens: d.postagens.filter((x) => ids.has(x.conta_id)) } }

export function Kuro({ eu, ir, tela, telas, registrarFalha, celular, abrirMenu }) {
  const { local, remoto, pronto, pausa } = useKuro(); const [fase, setFase] = useState('parado'); const [aberto, setAb] = useState(false); const [ouviu, setO] = useState(''); const [fala, setFala] = useState(''); const [acoes, setAc] = useState(null); const [ajuda, setAj] = useState(false); const [ajustes, setAjustes] = useState(false); const [texto, setT] = useState(''); const [erro, setE] = useState(''); const [visivel, setVis] = useState(!document.hidden)
  const raiz = useRef(null); if (!raiz.current) { raiz.current = document.createElement('div'); raiz.current.className = 'kuro'; raiz.current.setAttribute('popover', 'manual') }
  const mic = useRef(null); const est = useRef({}); const nivel = useRef(null); const relogio = useRef(); const vez = useRef(0); const abrindo = useRef(null)
  est.current = { ...est.current, fase, acoes, tela, local, remoto, telas }
  const ligado = pronto && local.ligado && remoto
  const passos = useRef([]); useEffect(() => { if (passos.current.at(-1) !== tela) passos.current = [...passos.current, tela].slice(-20) }, [tela])

  useEffect(() => { carregarKuro().catch(() => {}); return esquecerKuro }, [eu.id])
  // Mora sempre por cima de tudo, inclusive das janelas abertas.
  useEffect(() => {
    if (!ligado) return; const r = raiz.current
    const subir = () => { const j = [...document.querySelectorAll('dialog[open]')].filter((d) => !d.dataset.saindo && !r.contains(d)).pop(); const alvo = j || document.body; if (r.parentElement !== alvo) alvo.append(r); r.classList.toggle('na-janela', !!j); r.classList.toggle('escondido-k', !!j?.classList.contains('k-folha') || !!j?.querySelector('.k-treino')); if (r.showPopover && !r.matches(':popover-open')) r.showPopover() }
    subir(); const o = new MutationObserver(subir); o.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'data-saindo'] }); return () => { o.disconnect(); r.remove() }
  }, [ligado])
  useEffect(() => { const f = () => setVis(!document.hidden); document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f) }, [])

  const mudarFase = useCallback((f) => { est.current.fase = f; setFase(f) }, [])
  const soltar = () => { mic.current?.fechar(); mic.current = null; nivel.current?.style.setProperty('--n', 0) }
  const parar = useCallback((fechar = true) => { clearTimeout(relogio.current); vez.current++; calar(); est.current.continua = null; est.current.lista = null; setAc(null); mudarFase('parado'); if (fechar) { setAb(false); setAj(false) } if (!est.current.vigia) soltar(); else mic.current && (mic.current.mudo = false) }, [mudarFase])
  const esperar = useCallback(() => {
    mudarFase('esperando'); clearTimeout(relogio.current)
    const ver = () => { if (est.current.fase !== 'esperando') return; if (mic.current?.falando()) relogio.current = setTimeout(ver, 1200); else { est.current.continua = null; est.current.lista = null; mudarFase('parado'); setAc(null); if (!est.current.vigia) soltar() } }
    relogio.current = setTimeout(ver, ESPERA)
  }, [mudarFase])

  const responder = useCallback(async (t, { espera } = {}) => {
    const n = ++vez.current; setFala(t || ''); if (t && est.current.local.falar) { mudarFase('falando'); if (mic.current) mic.current.mudo = true; await dizer(t, est.current.local); await new Promise((r) => setTimeout(r, 200)); if (mic.current) { mic.current.zerar(); mic.current.mudo = false } }
    if (n !== vez.current) return; if (espera && mic.current) { bipe(); esperar() } else { mudarFase('parado'); if (!est.current.vigia) soltar() }
  }, [esperar, mudarFase])

  async function contexto() {
    const pegar = (r) => chamar('GET', r).catch(() => []); const dono = eu.papel === 'dono'
    const [tickets, avaliacoes, clientes, projetos, filamentos, pedidos, oficina, criador] = await Promise.all([pegar('tickets'), pegar('avaliacoes'), pegar('clientes'), pegar('projetos'), pegar('filamentos'), pegar('pedidos'), pegar('oficina'), dono ? pegar('criador') : []])
    return { papel: eu.papel, hoje: hojeISO(), clientes, projetos, filamentos, pedidos, oficina, tickets, avaliacoes, perfis: criador.perfis || [], ...doPerfil(criador), telas: est.current.telas, frases: est.current.remoto?.frases, proxima: PROXIMA }
  }
  const confirmar = async (sim) => {
    const a = est.current.acoes; if (!a) return; setAc(null); est.current.acoes = null; if (!sim) return responder('Tudo bem, não mexi.')
    mudarFase('pensando'); try { await chamar(...a.chamada); responder(a.feito) } catch (e) { responder(e.message) }
  }
  const ler = (l, i) => { const p = pedaco(l, i); if (p.mais) est.current.lista = { l, i: p.i }; return responder(i ? p.fala : `${l.abre} ${p.fala}`, { espera: p.mais }) }
  // A tela nova leva um instante para aparecer; aí ele aperta o botão que abre o formulário.
  const apertar = async (nomes, onde) => { for (let i = 0; i < 25; i++) { await new Promise((r) => setTimeout(r, 120)); if (maos.janela()) return; for (const b of nomes) if (maos.apertar(b, onde)) return } }
  async function cumprir(dito) {
    clearTimeout(relogio.current); setO(dito); setFala(''); setE(''); setAj(false); mudarFase('pensando')
    let c; try { c = await contexto() } catch (e) { return responder(e.message) }
    let x = entender(dito, c); const pendente = est.current.acoes; const segue = est.current.continua; est.current.continua = null; const lendo = est.current.lista; est.current.lista = null
    if (!pendente && lendo && ['mais', 'sim'].includes(x.tipo)) return ler(lendo.l, lendo.i)
    if (pendente && ['sim', 'salvar'].includes(x.tipo)) return confirmar(true); if (pendente && ['nao', 'parar'].includes(x.tipo)) return confirmar(false)
    setAc(null); if (segue && ['clicar', 'nada'].includes(x.tipo)) x = entender(segue.replace('%', dito.replace(/[.!?]+$/, '')), c)
    const t = est.current.tela
    if (x.ver) ir(...x.ver.filter(Boolean)); if (x.continua) est.current.continua = x.continua
    if (x.tipo === 'lista') return ler(x, 0)
    if (x.tipo === 'ir') { ir(x.tela, x.extra); if (x.depois) apertar(x.depois, x.tela); return responder(x.fala, { espera: !!x.continua }) }
    if (x.tipo === 'confirmar') { setAc(x); est.current.acoes = x; return responder(x.fala, { espera: true }) }
    if (x.tipo === 'falar') return responder(x.fala)
    if (x.tipo === 'falha') { registrarFalha(); return responder(x.fala) }
    if (x.tipo === 'perfil') { escolherPerfil(x.id); if (!t.startsWith('c_')) ir('c_hoje'); return responder(x.fala) }
    if (x.tipo === 'dormir') { mudarLocal({ chamar: false }); est.current.vigia = false; return responder(x.fala) }
    if (x.tipo === 'parar') return x.fala ? responder(x.fala) : parar()
    if (x.tipo === 'ajuda') { setAj(true); return responder(x.fala) }
    if (x.tipo === 'salvar') return responder(maos.salvar(t).fala)
    if (x.tipo === 'menu') { if (celular) abrirMenu(); return responder(celular ? x.fala : 'O menu já está aberto, do lado esquerdo. Diga o nome da tela que eu abro.') }
    if (x.tipo === 'avisos') return responder(maos.avisos())
    if (x.tipo === 'mais') return responder('Não tem mais nada para ler.')
    if (x.tipo === 'voltar') { if (maos.fechar().ok) return responder(''); const p = passos.current; p.pop(); const v = p.pop() || 'inicio'; ir(v); return responder('Voltei.') }
    if (x.tipo === 'fechar') { const r = maos.fechar(); if (!r.ok && x.senao) ir(x.senao); return responder(r.ok || x.senao ? '' : 'Não tem janela aberta.') }
    if (x.tipo === 'preencher') return responder(maos.preencher(x.campo, x.valor).fala)
    if (x.tipo === 'buscar') return responder(maos.buscar(x.q).fala)
    if (x.tipo === 'rolar') { maos.rolar(x.cima); return responder('') }
    if (x.tipo === 'clicar') { const r = maos.clicar(x.alvo, t, x.talvez); if (r.nada && x.talvez) {
      const l = x.procura ? await chamar('GET', `buscar?q=${encodeURIComponent(x.procura)}`).catch(() => []) : []
      if (l.length === 1) { if (l[0].perfil) escolherPerfil(l[0].perfil); ir(l[0].tela, { id: l[0].id }); return responder(`Aqui está ${l[0].nome.replace('#', 'o pedido ')}.`) }
      if (l.length && maos.buscaGeral(x.procura)) return responder('Achei mais de um resultado. Clique no certo.')
      setAj(true); return responder(x.procura ? `Não achei ${x.procura}. Diga o nome da tela, como nestes exemplos.` : 'Não entendi esse pedido. Tente de outro jeito, como um destes exemplos.')
    } return responder(r.fala) }
    if (x.tipo === 'sim' || x.tipo === 'nao') return responder(maos.janela() ? 'Essa pergunta da tela você responde clicando.' : 'Não tem nada esperando resposta.')
    responder('Não ouvi direito. Fale de novo.', { espera: true })
  }
  const cumprirR = useRef(); cumprirR.current = cumprir

  const aoFalar = useCallback(async (som) => {
    const f = est.current.fase; if (!['parado', 'esperando'].includes(f)) return; const esperando = f === 'esperando'; const n = ++vez.current
    if (esperando) { clearTimeout(relogio.current); mudarFase('pensando') }
    let r; try { r = await chamar('POST', 'kuro/ouvir', { ...som, esperando }) } catch (e) { if (esperando) { setE(e.message); mudarFase('parado'); if (!est.current.vigia) soltar() } return }
    if (n !== vez.current || (!esperando && est.current.fase !== 'parado')) return
    if (r.outra) { if (esperando || r.chamou) { setAb(true); setO(''); bipe(false); responder('Não reconheci a sua voz, então não fiz nada.') } return }
    if (!esperando && !r.chamou) return
    if (!esperando) { setAb(true); if (document.hidden) window.camadaPC?.mostrar?.() }
    if (!r.texto) { setO(''); setFala(''); bipe(); return esperar() }
    cumprirR.current(r.texto)
  }, [esperar, mudarFase, responder])

  const abrir = useCallback(() => {
    if (mic.current) return Promise.resolve(); if (abrindo.current) return abrindo.current
    return (abrindo.current = abrirMicrofone({ mic: est.current.local.mic, aoFalar, aoNivel: (v, f) => nivel.current?.style.setProperty('--n', f ? Math.min(1, v * 9).toFixed(2) : 0), aoSoltar: () => { mic.current = null; setE('O microfone foi desconectado.'); mudarFase('parado') } })
      .then((m) => { mic.current = m; if (m.trocou) aviso('O microfone do Kuro não está conectado. Usei o padrão.', true) }).finally(() => { abrindo.current = null }))
  }, [aoFalar, mudarFase])

  // De ouvido ligado: só com a voz treinada (ou se a pessoa liberou qualquer voz) e com o app à vista.
  const vigia = !!(ligado && local.chamar && remoto.motor && (remoto.voz || !remoto.so_minha) && !ajustes && !pausa && (visivel || (pc && local.escondida))); est.current.vigia = vigia
  useEffect(() => {
    if (!vigia) { if (est.current.fase === 'parado') soltar(); return } let vivo = true
    soltar(); chamar('POST', 'kuro/acordar').catch(() => {}); abrir().then(() => { if (!vivo) soltar() }).catch((e) => vivo && setE(e.message))
    return () => { vivo = false; soltar() }
  }, [vigia, local.mic, abrir])
  useEffect(() => { if (!ligado) return; const f = () => { if (est.current.vigia && !mic.current) abrir().catch(() => {}) }; navigator.mediaDevices?.addEventListener?.('devicechange', f); return () => navigator.mediaDevices?.removeEventListener?.('devicechange', f) }, [ligado, abrir])
  useEffect(() => () => { clearTimeout(relogio.current); calar(); soltar() }, [])

  // Respondeu e ninguém mexeu: recolhe para não tampar a tela.
  useEffect(() => { if (!aberto || fase !== 'parado' || acoes || ajuda || erro || texto || !(fala || ouviu)) return; const t = setTimeout(() => { if (!raiz.current.contains(document.activeElement) || document.activeElement.tagName !== 'INPUT') setAb(false) }, 5000 + fala.length * 45); return () => clearTimeout(t) }, [aberto, fase, acoes, ajuda, erro, texto, fala, ouviu])

  const tocar = async () => {
    if (aberto && fase !== 'parado') return parar(); setAb(true); setO(''); setFala(''); setE(''); setAc(null)
    if (!remoto.motor) return setE('Escreva o pedido. A parte de voz não veio nesta instalação.')
    try { chamar('POST', 'kuro/acordar').catch(() => {}); await abrir(); mic.current.zerar(); bipe(); esperar() } catch (e) { setE(`${e.message} Você ainda pode escrever.`) }
  }
  if (!ligado) return null
  const estado = { esperando: 'Pode falar', pensando: 'Pensando…', falando: 'Kuro', parado: vigia ? 'Diga “Ei, Kuro!”' : iphone ? 'Toque em mim para falar' : 'Clique em mim para falar' }[fase]
  return <>{createPortal(<div className={`k-dentro ${fase} ${aberto ? 'aberto' : ''}`} style={local.cor ? { '--k': local.cor } : undefined} onKeyDown={(e) => { if (e.key === 'Escape' && aberto) { e.preventDefault(); e.stopPropagation(); parar() } }}>
    {aberto && <section className="k-painel" aria-label="Kuro">
      <header><strong>{estado}</strong><button type="button" className="icone" aria-label="Configurar o Kuro" onClick={() => { parar(); setAjustes(true) }}><Settings size={17} /></button><button type="button" className="icone" aria-label="Fechar o Kuro" onClick={() => parar()}><X size={18} /></button></header>
      <div aria-live="polite">{ouviu && <p className="k-ouviu">{ouviu}</p>}{fala && <p className="k-fala">{fala}</p>}{erro && <p className="k-erro">{erro}</p>}</div>
      {acoes && <div className="acoes"><button type="button" className="b forte" onClick={() => { calar(); confirmar(true) }}><Check size={16} />Confirmar</button><button type="button" className="b" onClick={() => { calar(); confirmar(false) }}>Não</button></div>}
      {ajuda && <ul className="k-ex">{EXEMPLOS.slice(0, celular ? 5 : 8).map((e) => <li key={e}>{e}</li>)}</ul>}
      <form onSubmit={(e) => { e.preventDefault(); const v = texto.trim(); if (!v) return; setT(''); calar(); vez.current++; if (mic.current && !est.current.vigia) soltar(); cumprir(v) }}><input aria-label="Escreva para o Kuro" placeholder="Ou escreva aqui" value={texto} onFocus={() => clearTimeout(relogio.current)} onChange={(e) => setT(e.target.value)} /><button className="icone" aria-label="Mandar para o Kuro"><Send size={17} /></button></form>
    </section>}
    <button type="button" ref={nivel} className="k-botao" aria-label={fase === 'parado' ? 'Falar com o Kuro' : 'Parar o Kuro'} aria-expanded={aberto} onClick={tocar}><Garra />{vigia && <i className="bola" title="Ouvindo “Ei, Kuro!”" />}</button></div>, raiz.current)}
    {ajustes && createPortal(<Folha titulo="Kuro" fechar={() => setAjustes(false)} larga><KuroAjustes /></Folha>, document.body)}</>
}

// ---------- treino da voz ----------
const FRASES = [['Ei, Kuro!', 1], ['Ei, Kuro!', 1], ['Ei, Kuro!', 1], ['Hoje vou separar os filamentos, conferir os pedidos e ligar as impressoras.'], ['O cliente pediu um vaso azul e um suporte preto para entregar na sexta-feira.'], ['Eu gosto de cuidar de cada detalhe antes de começar a imprimir.'], ['Registre um pedido novo e me mostre quanto ainda tem de filamento.']]
function Treino({ fechar }) {
  const { local } = useKuro(); const [falas, setF] = useState([]); const [estado, setE] = useState('pronto'); const [erro, setErro] = useState(''); const [senha, setS] = useState(''); const [rodar, ocupado] = useAcao(); const mic = useRef(); const barra = useRef(); const i = falas.length; const fim = i >= FRASES.length
  const soltar = () => { mic.current?.fechar(); mic.current = null }; useEffect(() => { pausar(true); return () => { soltar(); pausar(false) } }, [])
  const gravar = async () => {
    setErro(''); setE('ouvindo')
    try { mic.current = await abrirMicrofone({ mic: local.mic, corte: { fim: 1.1, minimo: FRASES[i][1] ? 0.3 : 1.2 }, aoNivel: (v) => barra.current?.style.setProperty('--n', Math.min(1, v * 9).toFixed(2)), aoFalar: (som) => { soltar(); setE('pronto'); bipe(false); setF((a) => [...a, { ...som, chamada: !!FRASES[a.length][1] }]) } }) } catch (e) { setE('pronto'); setErro(e.message) }
  }
  const salvar = () => senha && rodar(async () => { try { porRemoto(await chamar('POST', 'kuro/voz', { falas, senha })) } catch (e) { if (/grava/i.test(e.message)) setF([]); throw e } await mudarLocal({ chamar: true }); fechar() }, 'Voz aprendida. Agora é só dizer “Ei, Kuro!”')
  return <Folha titulo="Ensinar minha voz" fechar={fechar} estreita><div className="pilha k-treino">
    {!fim ? <><p className="nota">Fale do seu jeito normal, sozinho e num lugar quieto. Frase {i + 1} de {FRASES.length}.</p><blockquote className="k-frase">{FRASES[i][0]}</blockquote>
      <div className="k-nivel" ref={barra} data-ativo={estado === 'ouvindo' || undefined}><i /></div>{erro && <p className="neg" role="alert">{erro}</p>}
      <div className="acoes">{estado === 'ouvindo' ? <button type="button" className="b" onClick={() => { soltar(); setE('pronto') }}>Parar</button> : <button type="button" className="b forte" onClick={gravar}><Mic size={17} />{i ? 'Gravar a próxima' : 'Começar a gravar'}</button>}{i > 0 && estado !== 'ouvindo' && <button type="button" className="b" onClick={() => setF((a) => a.slice(0, -1))}>Refazer a anterior</button>}</div></>
      : <><p>Pronto, ouvi tudo. Para guardar, digite a senha da sua conta: assim ninguém troca a voz no seu lugar.</p><Campo nome="Sua senha"><input type="password" autoFocus autoComplete="current-password" value={senha} onChange={(e) => setS(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); salvar() } }} /></Campo><div className="acoes"><button type="button" className="b forte" disabled={ocupado || !senha} onClick={salvar}>Guardar minha voz</button><button type="button" className="b" onClick={() => setF([])}>Gravar tudo de novo</button></div></>}
  </div></Folha>
}
function Senha({ texto, fechar, fazer }) {
  const [s, setS] = useState(''); const [rodar, ocupado] = useAcao(); const ok = () => s && rodar(async () => { await fazer(s); fechar() })
  return <Folha titulo="Confirme com a sua senha" fechar={fechar} estreita><div className="pilha k-treino"><p>{texto}</p><Campo nome="Sua senha"><input type="password" autoFocus autoComplete="current-password" value={s} onChange={(e) => setS(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); ok() } }} /></Campo><button type="button" className="b forte" disabled={ocupado || !s} onClick={ok}>Confirmar</button></div></Folha>
}

/** Tudo o que dá para mudar no Kuro. Fica em Configurações e na engrenagem do painel dele. */
export function KuroAjustes() {
  const { local, remoto } = useKuro(); const [treino, setTr] = useState(false); const [senha, setS] = useState(null); const [mics, setM] = useState([]); const [teste, setTe] = useState(null); const [nova, setN] = useState({ quando: '', faz: '' }); const [rodar, ocupado] = useAcao(); const mic = useRef(); const barra = useRef()
  const listar = useCallback(() => microfones().then(setM, () => {}), [])
  useEffect(() => { listar(); navigator.mediaDevices?.addEventListener?.('devicechange', listar); return () => { navigator.mediaDevices?.removeEventListener?.('devicechange', listar); mic.current?.fechar(); calar(); pausar(false) } }, [listar])
  if (!remoto) return <p className="nota">Carregando…</p>
  const testar = async () => {
    if (mic.current) { mic.current.fechar(); mic.current = null; pausar(false); return setTe(null) } pausar(true); setTe({ fala: 'Fale alguma coisa…' })
    try { mic.current = await abrirMicrofone({ mic: local.mic, aoNivel: (v) => barra.current?.style.setProperty('--n', Math.min(1, v * 9).toFixed(2)), aoFalar: async (som) => { mic.current?.fechar(); mic.current = null; pausar(false); setTe({ fala: 'Pensando…' }); try { const r = await chamar('POST', 'kuro/testar', som); setTe({ fim: true, fala: r.minha === false ? 'Não reconheci a sua voz. Tente de novo ou grave a voz outra vez.' : `${r.minha ? 'É você. ' : ''}Ouvi: “${r.texto || '…'}”` }) } catch (e) { setTe({ fim: true, fala: e.message }) } } }); listar() } catch (e) { setTe({ fim: true, fala: e.message }) }
  }
  const ouvirVoz = (d) => { mudarLocal(d); dizer('Oi, eu sou o Kuro. Confira o pedido para não errar.', { ...local, ...d }) }
  const remotoCom = (d, afrouxa) => (afrouxa ? setS({ texto: 'Isso deixa o Kuro aceitar vozes menos parecidas com a sua. Por segurança, confirme que é você.', fazer: (s) => mudarRemoto({ ...d, senha: s }) }) : rodar(() => mudarRemoto(d))); const ordem = ['calmo', 'normal', 'rigido']
  return <div className="k-ajustes"><section><Chave ligada={local.ligado} mudar={(v) => mudarLocal({ ligado: v })}>Mostrar o Kuro {iphone ? 'neste iPhone' : 'neste PC'}</Chave><p className="nota">Ele entende pedidos por voz ou por escrito e faz pelo seu login. Pagamentos, senhas e o que apaga continuam só no seu clique.</p></section>
    {local.ligado && <><section><h2>Sua voz</h2>{!remoto.motor && <p className="nota">A parte de voz não veio nesta instalação. O Kuro funciona só por escrito.</p>}
      <p className="nota">{remoto.voz ? `Aprendida em ${data(remoto.treinada)}. Vale no PC e no iPhone. Fica guardada só no PC da empresa e nunca vai para a internet.` : 'O Kuro ainda não conhece a sua voz. São 7 frases, cerca de um minuto.'}</p>
      <div className="acoes"><button type="button" className={`b ${remoto.voz ? '' : 'forte'}`} disabled={!remoto.motor} onClick={() => setTr(true)}><Mic size={17} />{remoto.voz ? 'Gravar de novo' : 'Ensinar minha voz'}</button>{remoto.voz && <button type="button" className="b neg" onClick={async () => (await perguntar('Apagar a sua voz?', 'O Kuro para de atender por “Ei, Kuro!” até você ensinar de novo.', 'Apagar voz', true)) && rodar(async () => { await chamar('DELETE', 'kuro/voz'); porRemoto(await chamar('GET', 'kuro')) }, 'Voz apagada')}><Trash2 size={16} />Apagar</button>}</div>
      <Chave ligada={local.chamar && (remoto.voz || !remoto.so_minha)} mudar={(v) => (v && remoto.so_minha && !remoto.voz ? setTr(true) : mudarLocal({ chamar: v }))}>Atender quando eu disser “Ei, Kuro!”</Chave>{iphone && <p className="nota">No iPhone, só com o app aberto na tela.</p>}
      {pc && local.chamar && <Chave ligada={local.escondida} mudar={(v) => mudarLocal({ escondida: v })}>Ouvir também com a janela escondida</Chave>}
      <Chave ligada={remoto.so_minha} mudar={(v) => remotoCom({ so_minha: v }, !v)}>Obedecer só à minha voz</Chave>
      {remoto.so_minha && <div className="campo"><span>Rigor para reconhecer</span><Filtros rotulo="Rigor para reconhecer" valor={remoto.rigor} mudar={(v) => remotoCom({ rigor: v }, ordem.indexOf(v) < ordem.indexOf(remoto.rigor))} opcoes={[['calmo', 'Tolerante'], ['normal', 'Normal'], ['rigido', 'Rígido']]} /><small>Se ele não reconhecer você, use Tolerante. Uma gravação da sua voz pode enganar o Kuro, por isso ele nunca substitui a senha.</small></div>}</section>
    <section><h2>Microfone</h2>{!iphone && <Campo nome="Dispositivo de entrada" dica={mics.length && !mics[0].label ? 'Teste uma vez para os nomes aparecerem.' : null}><select value={local.mic} onChange={(e) => mudarLocal({ mic: e.target.value })}><option value="">Padrão do Windows</option>{mics.map((m, n) => <option key={m.deviceId} value={m.deviceId}>{m.label.replace(/ \([\da-f]{4}:[\da-f]{4}\)$/i, '') || `Microfone ${n + 1}`}</option>)}{local.mic && !mics.some((m) => m.deviceId === local.mic) && <option value={local.mic}>Microfone desconectado</option>}</select></Campo>}
      <div className="k-nivel" ref={barra} data-ativo={(teste && !teste.fim) || undefined}><i /></div><div className="acoes"><button type="button" className="b" disabled={!remoto.motor} onClick={testar}>{teste && !teste.fim ? <><MicOff size={17} />Parar</> : <><Mic size={17} />Testar</>}</button></div>{teste && <p role="status">{teste.fala}</p>}</section>
    <section><h2>Jeito dele</h2><Chave ligada={local.falar} mudar={(v) => mudarLocal({ falar: v })}>Responder em voz alta</Chave>{local.falar && <div className="grade"><div className="campo largo"><span>Voz</span><Filtros rotulo="Voz do Kuro" valor={local.genero} mudar={(v) => ouvirVoz({ genero: v, timbre: null })} opcoes={[['masculina', 'Masculina'], ['neutra', 'Neutra'], ['feminina', 'Feminina']]} />{remoto.fala && <Filtros rotulo="Timbre" valor={timbreDe(local).id} mudar={(v) => ouvirVoz({ timbre: v })} opcoes={TIMBRES.filter((t) => t.genero === local.genero).map((t) => [t.id, t.nome])} />}<small>Clique para ouvir.</small></div><Campo nome="Velocidade"><select value={local.velocidade} onChange={(e) => { const v = Number(e.target.value); ouvirVoz({ velocidade: v }) }}><option value={0.9}>Devagar</option><option value={1.05}>Normal</option><option value={1.25}>Rápida</option></select></Campo></div>}
      <div className="campo"><span>Cor</span><div className="k-cores">{CORES.map(([v, n]) => <button type="button" key={n} aria-label={n} title={n} aria-pressed={local.cor === v} style={{ background: v || 'var(--gema)' }} onClick={() => mudarLocal({ cor: v })}>{local.cor === v && <Check size={16} />}</button>)}</div></div></section>
    <section><h2>Suas frases</h2><p className="nota">Crie um apelido para um pedido. Por exemplo: quando eu disser “bora trabalhar”, faça “mostra os pedidos na fila”.</p>
      {remoto.frases.length > 0 && <ul className="linhas">{remoto.frases.map((f, n) => <li key={n} className="com-acao"><span className="cresce"><strong>{f.quando}</strong><small>{f.faz}</small></span><button type="button" className="icone" aria-label={`Apagar a frase ${f.quando}`} onClick={() => rodar(() => mudarRemoto({ frases: remoto.frases.filter((_, k) => k !== n) }))}><Trash2 size={16} /></button></li>)}</ul>}
      <div className="grade"><Campo nome="Quando eu disser"><input maxLength={80} value={nova.quando} onChange={(e) => setN({ ...nova, quando: e.target.value })} /></Campo><Campo nome="Faça"><input maxLength={200} value={nova.faz} onChange={(e) => setN({ ...nova, faz: e.target.value })} /></Campo></div><div className="acoes"><button type="button" className="b" disabled={ocupado || !nova.quando.trim() || !nova.faz.trim()} onClick={() => rodar(async () => { await mudarRemoto({ frases: [...remoto.frases, nova] }); setN({ quando: '', faz: '' }) }, 'Frase guardada')}><Plus size={17} />Guardar frase</button></div></section>
    <section><h2>O que dá para pedir</h2><ul className="k-ex">{EXEMPLOS.map((e) => <li key={e}>{e}</li>)}</ul><p className="nota k-credito">Voz para texto: NVIDIA FastConformer PT (CC BY 4.0). Reconhecimento: 3D-Speaker CAM++ e sherpa-onnx (Apache 2.0). Voz do Kuro: Supertonic 3 (Open RAIL-M). Tudo roda no seu PC.</p></section></>}
    {treino && createPortal(<Treino fechar={() => setTr(false)} />, document.body)}{senha && createPortal(<Senha {...senha} fechar={() => setS(null)} />, document.body)}</div>
}
