import { useCallback, useEffect, useRef, useState } from 'react'
import { Archive, AtSign, Bell, Box, Boxes, Calculator, CalendarDays, Camera, ChartNoAxesColumn, ChevronDown, CircleUser, Clapperboard, ClipboardList, Clock, FileText, Flame, House, Images, LockKeyhole, LogIn, Menu as Tres, MessageCircle, Mic, PanelTop, Plus, Printer, ScanLine, Search, Settings, ShoppingCart, SquarePlay, Star, TriangleAlert, User, UserPen, Users, UsersRound, Video, Wallet } from 'lucide-react'
import { aoAbrirLink, aoMudarFoco, avisar, confirmarDono, iphone, pc, temSenhaNoIphone } from './aparelho.js'
import { aprenderEnderecos, carregarConexao, chamar, fotoUrl, definirAoPerderSessao, guardarToken, mudou, naoReconhecido, parear, procurar, temEndereco, temToken } from './conexao.js'
import { Avisos, plural, Garra, aviso } from './ui.jsx'
import { Menu, Topo } from './bento.jsx'
import { useCelular } from './aparencia.js'
import { Atalhos, useDeslizar } from './deslizar.jsx'
import { Codigos, Comecar, Conectar, Entrar } from './telas/Acesso.jsx'
import { Inicio } from './telas/Inicio.jsx'
import { Vitrine } from './telas/Vitrine.jsx'
import { Pedidos } from './telas/Pedidos.jsx'
import { Filamentos } from './telas/Filamentos.jsx'
import { Leitor } from './telas/Leitor.jsx'
import { Projetos } from './telas/Projetos.jsx'
import { Oficina } from './telas/Oficina.jsx'
import { Clientes } from './telas/Clientes.jsx'
import { Estudio, Gravacao, Arquivos, Videos } from './telas/Estudio.jsx'
import { Financas } from './telas/Financas.jsx'
import { Avaliacoes, Tickets } from './telas/Conversas.jsx'
import { Conta, Usuarios } from './telas/Pessoas.jsx'
import { Ajustes } from './telas/Ajustes.jsx'
import { Kuro } from './telas/Kuro.jsx'
import { Perfis, escolherPerfil } from './telas/Perfis.jsx'
import { Falha } from './telas/Gestao.jsx'
import { Calendario, Contas, Desempenho, EmAlta, Horarios, Ideias, Redes, YouTube } from './telas/Criador.jsx'
import { aplicarMarca } from './aparencia.js'
import { Calculadora } from './telas/Calculadora.jsx'
import { Balcao, Caixa } from './telas/Caixa.jsx'
import { Site } from './telas/Site.jsx'

const TELAS = {
  inicio: ['Início', House, Inicio, 2], caixa: ['Caixa', Archive, Caixa, 2], financas: ['Dinheiro', Wallet, Financas, 3],
  impressoras: ['Impressoras', Printer, Oficina, 2], projetos: ['Projetos', FileText, Projetos, 2], pedidos: ['Pedidos', ClipboardList, Pedidos, 1], calculadora: ['Calculadora', Calculator, Calculadora, 3],
  filamentos: ['Estoque', Boxes, Filamentos, 2], leitor: ['Ler com a câmera', Camera, Leitor, 2],
  clientes: ['Clientes', UsersRound, Clientes, 2], vitrine: ['Loja', ShoppingCart, Vitrine, 0], site: ['Meu site', PanelTop, Site, 3], tickets: ['Tickets', MessageCircle, Tickets, 1], avaliacoes: ['Avaliações', Star, Avaliacoes, 1],
  c_hoje: ['Estúdio', Clapperboard, Estudio, 3], c_videos: ['Vídeos & Postagens', Video, Videos, 3], c_ideias: ['Roteiros & Ideias', FileText, Ideias, 3], c_calendario: ['Cronograma', CalendarDays, Calendario, 3], c_alta: ['Em alta', Flame, EmAlta, 3],
  c_gravacao: ['Gravação', Mic, Gravacao, 3], c_arquivos: ['Assets & Modelos', Images, Arquivos, 3], c_youtube: ['YouTube', SquarePlay, YouTube, 3], c_redes: ['Instagram & TikTok', AtSign, Redes, 3], c_desempenho: ['Analytics', ChartNoAxesColumn, Desempenho, 3], c_horarios: ['Melhores horários', Clock, Horarios, 3],
  c_contas: ['Contas', CircleUser, Contas, 3], c_perfis: ['Perfis', UserPen, Perfis, 3],
  usuarios: ['Usuários', Users, Usuarios, 3], conta: ['Minha conta', User, Conta, 1], ajustes: ['Configurações', Settings, Ajustes, 3],
}
const GRUPOS = {
  impressao: [['Visão geral', ['inicio', 'caixa', 'financas']], ['Produção 3D', ['impressoras', 'projetos', 'pedidos', 'clientes', 'calculadora']], ['Filamentos', ['filamentos', 'leitor']], ['Loja', ['vitrine', 'site', 'tickets', 'avaliacoes']], ['Sistema', ['ajustes', 'usuarios']]],
  criador: [['Visão geral', ['inicio', 'caixa', 'financas']], ['Conteúdo', ['c_hoje', 'c_videos', 'c_ideias', 'c_calendario', 'c_alta']], ['Produção', ['c_gravacao', 'projetos', 'c_arquivos']], ['Canais & métricas', ['c_youtube', 'c_redes', 'c_desempenho', 'c_horarios']], ['Sistema', ['c_contas', 'c_perfis', 'ajustes']]],
}
const AREAS = { impressao: ['Impressão 3D', Box, 'impressoras'], criador: ['Criador de Conteúdo', SquarePlay, 'c_hoje'] }
// Atalhos do topo no celular: a primeira palavra de cada um é o que a pessoa procura.
const ATALHOS = { impressao: [['impressoras', 'Impressoras'], ['pedidos', 'Fila'], ['clientes', 'Clientes'], ['filamentos', 'Filamentos'], ['calculadora', 'Custos']], criador: [['c_hoje', 'Estúdio'], ['c_calendario', 'Cronograma'], ['c_desempenho', 'Métricas'], ['c_ideias', 'Roteiros']] }
let vez = 0

/** Procura telas aqui mesmo e o resto no PC. Ctrl+K abre de qualquer lugar. */
function Busca({ telas, ir, foco }) {
  const [q, setQ] = useState(''); const [achados, setA] = useState([]); const [i, setI] = useState(0); const [aberta, setAb] = useState(false); const campo = useRef()
  useEffect(() => { if (foco) return; const f = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); campo.current?.focus() } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, [foco])
  useEffect(() => { setI(0); const t = q.trim(); if (t.length < 2) return setA([]); let vivo = true; const k = setTimeout(() => chamar('GET', `buscar?q=${encodeURIComponent(t)}`).then((l) => vivo && setA(l), () => {}), 180); return () => { vivo = false; clearTimeout(k) } }, [q])
  const sem = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); const t = sem(q.trim())
  const lista = t ? [...telas.filter((k) => sem(TELAS[k][0]).includes(t)).slice(0, 5).map((k) => ({ tipo: 'Tela', nome: TELAS[k][0], tela: k })), ...achados] : []
  const abrir = (x) => { if (!x) return; if (x.perfil) escolherPerfil(x.perfil); setQ(''); setAb(false); campo.current?.blur(); ir(x.tela, x.id ? { id: x.id } : undefined) }
  return <div className="busca" role="search" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setAb(false) }}><Search size={16} aria-hidden /><input ref={campo} type="search" role="combobox" aria-expanded={aberta && !!t} aria-controls="achados" aria-label="Buscar pedido, peça, filamento ou tela" placeholder="Buscar" value={q} onFocus={() => setAb(true)} onChange={(e) => { setQ(e.target.value); setAb(true) }}
    onKeyDown={(e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setI((v) => Math.max(0, Math.min(lista.length - 1, v + (e.key === 'ArrowDown' ? 1 : -1)))) } else if (e.key === 'Enter') { e.preventDefault(); abrir(lista[i]) } else if (e.key === 'Escape') { setQ(''); setAb(false) } }} />
    {aberta && t && <ul className="lista-m dir" id="achados" role="listbox">{lista.length ? lista.map((x, n) => <li key={`${x.tela}${x.id || ''}${x.nome}`} role="option" aria-selected={n === i}><button tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => setI(n)} onClick={() => abrir(x)}><span>{x.nome}</span><small>{x.tipo}</small></button></li>) : <li className="nada">{t.length < 2 ? 'Continue escrevendo…' : 'Nada encontrado'}</li>}</ul>}</div>
}
function Sino({ pulso, ir, dono }) {
  const l = [...(pulso.alertas || []).map((a) => [a.texto, () => ir('impressoras'), TriangleAlert]), pulso.novos > 0 && [`${plural(pulso.novos, 'pedido', 'pedidos')} para responder`, () => ir('pedidos', { filtro: 'novo' }), ClipboardList], pulso.tickets > 0 && [plural(pulso.tickets, 'mensagem de cliente', 'mensagens de clientes'), () => ir('tickets'), MessageCircle], ...(dono ? pulso.postar || [] : []).map((p) => [`Hora de postar: ${p.titulo}`, () => { escolherPerfil(p.perfil_id); ir('c_hoje') }, Video])].filter(Boolean)
  return <Menu className="sino" rotulo={l.length ? `Avisos, ${l.length}` : 'Avisos'} botao={<><Bell size={19} />{l.length > 0 && <i className="bola" />}</>}>{l.length ? l.map(([t, fn, Icone], i) => <button key={i} onClick={fn}><Icone size={17} /><span>{t}</span></button>) : <p>Nenhum aviso agora.</p>}</Menu>
}
// A garra é o logo da casa em vetor. Só um logo trocado pelo dono aparece como imagem.
const Distintivo = ({ logo }) => (logo && !logo.startsWith('logo-da-empresa-') ? <img src={fotoUrl(logo)} alt="" /> : <Garra />)
const Marca = ({ estado }) => <strong className="marca"><i className="distintivo"><Distintivo logo={estado?.marca?.logo} /></i><span>KuroLayer</span></strong>
/** Páginas do celular, com o gesto de arrastar entre as abas. */
function Arrastavel({ montar, children, ...d }) {
  const [vizinha, setV] = useState(null)
  const caixa = useDeslizar({ ...d, preparar: (id) => { setV(id === 'menu' ? null : id); d.abrirMenu(id === 'menu') }, escolher: (id) => { setV(null); if (id !== 'menu') d.irPara(id) } })
  return <div className="app" ref={caixa}>{children(d.celular ? [[d.chave, d.atual, false], vizinha && vizinha !== d.atual && [vizinha, vizinha, true]].filter(Boolean).map(([k, nome, lado]) => <div key={k} className={lado ? 'pagina vizinha' : 'pagina'} inert={lado}>{montar(nome, lado)}</div>) : null)}</div>
}
const NIVEL = { cliente: 1, equipe: 2, dono: 3 }

export function App() {
  const [fase, setFase] = useState('abrindo') // abrindo, conectar, semPC, comecar, trancado, app
  const [estado, setEstado] = useState(null)
  const [eu, setEu] = useState(null)
  const [tela, setTela] = useState({ nome: 'vitrine' })
  const [pulso, setPulso] = useState({ acessos: [], novos: 0, tickets: 0 })
  const [semRede, setSemRede] = useState(false)
  const [mais, setMais] = useState(false); const [falha, setFalha] = useState(false); const [topo, setTopo] = useState(null); const celular = useCelular()
  const antes = useRef(null)
  const saiuEm = useRef(0); const dentro = useRef(false); const area = useRef('impressao')

  const ir = useCallback((nome, extra) => { const { area: a, ...x } = extra || {}; if (a) area.current = a; else if (nome.startsWith('c_')) area.current = 'criador'; else if (!['conta', 'usuarios', 'entrar'].includes(nome) && !GRUPOS[area.current].some(([, l]) => l.includes(nome))) area.current = 'impressao'; setTela({ nome, ...x, k: Object.keys(x).length ? ++vez : 0 }); setMais(false); document.querySelector('main')?.scrollTo(0, 0) }, [])

  const abrir = useCallback(async () => {
    if (!temEndereco()) return setFase('conectar')
    try {
      const e = await chamar('GET', 'estado'); setEstado(e); if (e.marca) aplicarMarca(e.marca)
      if (!e.configurado) return setFase('comecar')
      if (e.balcao) return setFase('balcao')
      if (temToken()) {
        const { usuario } = await chamar('GET', 'eu')
        aprenderEnderecos(); setEu(usuario); if (!dentro.current) setTela({ nome: { cliente: 'vitrine', equipe: 'inicio' }[usuario.papel] || 'inicio' }); dentro.current = true
        if (iphone && (await temSenhaNoIphone())) return setFase('trancado')
      } else { dentro.current = false; setEu(null) }
      setFase('app')
    } catch { setFase(temToken() ? 'semPC' : temEndereco() && !iphone ? 'semPC' : 'conectar') }
  }, [])

  useEffect(() => {
    definirAoPerderSessao(() => { dentro.current = false; setEu(null); setTela({ nome: 'entrar' }); aviso('Sua sessão terminou. Entre de novo.', true) })
    carregarConexao().then(abrir)
    const a = aoAbrirLink((url) => { if (url.startsWith('camada://parear')) parear(url).then(abrir).catch((e) => aviso(e.message, true)) })
    // Voltou depois de um minuto fora? Pede o Face ID de novo.
    const b = aoMudarFoco((ativo) => {
      if (!ativo) saiuEm.current = Date.now()
      else if (saiuEm.current && Date.now() - saiuEm.current > 60e3 && temToken()) temSenhaNoIphone().then((s) => s && setFase((f) => (f === 'app' ? 'trancado' : f)))
    })
    return () => { a(); b() }
  }, [abrir])

  const destrancar = useCallback(async () => { if (await confirmarDono('Abrir o app')) setFase('app') }, [])
  useEffect(() => { if (fase === 'trancado') destrancar() }, [fase, destrancar])

  useEffect(() => {
    if (fase !== 'app' || !eu) return
    antes.current = null
    let vivo = true; let t
    const bater = async () => {
      if (!iphone || !document.hidden) {
        try {
          const p = await chamar('GET', 'pulso')
          if (!vivo) return
          setSemRede(false); setPulso(p); mudou(p.versao)
          const v = antes.current
          if (v) {
            if (p.novos > v.novos) avisar('Chegou pedido novo', 'Abra o app para ver e aceitar.')
            if (eu.papel !== 'cliente' && p.tickets > v.tickets) avisar('Nova mensagem de cliente', 'Tem um ticket esperando resposta.')
            for (const x of p.postar || []) if (!v.postar?.some((y) => y.id === x.id)) avisar('Hora de postar', `${x.titulo}, em ${x.conta} (${x.perfil})`)
            if (p.acessos.length > v.acessos.length) avisar('Alguém quer entrar', 'O código está na tela do app.')
          }
          antes.current = p
        } catch { if (vivo) setSemRede(true) }
      }
      if (vivo) t = setTimeout(bater, 4000)
    }
    bater()
    return () => { vivo = false; clearTimeout(t) }
  }, [fase, eu])

  const sair = async () => { try { await chamar('POST', 'sair') } catch { /* sem rede: sai só deste aparelho */ } await guardarToken(null); dentro.current = false; setEu(null); setTela({ nome: 'vitrine' }) }

  let conteudo
  if (fase === 'abrindo') conteudo = <div className="porta"><p>Abrindo a oficina…</p></div>
  else if (fase === 'conectar') conteudo = <Conectar pronto={abrir} />
  else if (fase === 'comecar') conteudo = <Comecar local={estado.local} pronto={abrir} />
  else if (fase === 'balcao') conteudo = <Balcao empresa={estado.empresa} sair={abrir} />
  else if (fase === 'trancado') conteudo = <div className="porta"><LockKeyhole size={40} /><h1>KuroLayer</h1><button className="b forte" onClick={destrancar}>Destravar</button></div>
  else if (fase === 'semPC') conteudo = <div className="porta"><h1>{naoReconhecido() ? 'Conecte de novo' : 'Não achei o PC'}</h1><p>{naoReconhecido() ? 'Um PC respondeu, mas não provou que é o seu. Se você está fora de casa, ligue o Tailscale. Se desconectou este iPhone pelo PC ou ainda não atualizou o KuroLayer nele, resolva isso e leia o QR code de novo.' : iphone ? 'Veja se o PC está ligado com o KuroLayer aberto. Fora de casa, ligue o Tailscale no iPhone e no PC.' : 'Feche o app e abra de novo.'}</p>
    <button className="b forte" onClick={async () => { await procurar(); abrir() }}>Tentar de novo</button>{iphone && <button className="b" onClick={() => setFase('conectar')}>Conectar a outro PC</button>}</div>
  else {
    const nivel = eu ? NIVEL[eu.papel] : 0; const criador = area.current === 'criador' && nivel === 3; const qual = criador ? 'criador' : 'impressao'
    const pode = (k) => TELAS[k][3] <= nivel; const grupos = GRUPOS[qual].map(([g, l]) => [g, l.filter(pode)]).filter(([, l]) => l.length)
    const atual = tela.nome === 'entrar' ? null : TELAS[tela.nome]?.[3] <= nivel ? tela.nome : 'vitrine'
    const selo = { pedidos: pulso.novos, tickets: pulso.tickets, c_hoje: pulso.postar?.length }; const Tela = atual && TELAS[atual][2]
    const item = (k, curto) => { const [n, Icone] = curto || TELAS[k]; return <button key={k} aria-current={k === atual ? 'page' : undefined} onClick={() => ir(k)}><Icone size={17} strokeWidth={1.8} /><span>{n}</span>{eu && selo[k] > 0 && <b>{selo[k]}</b>}</button> }
    const areas = nivel === 3 && <div className="areas" role="group" aria-label="Área do app">{Object.entries(AREAS).map(([k, [n, Icone, t]]) => <button key={k} aria-pressed={k === qual} onClick={() => ir(t, { area: k })}><Icone size={17} strokeWidth={1.8} /><span>{n}</span>{k === qual && <i className="bola" />}</button>)}</div>
    const barra = nivel === 3 ? [['inicio'], ['impressoras', 'Impressão', Printer], ['c_hoje', 'Criador', Clapperboard], ['filamentos', 'Estoque', Box]] : nivel === 2 ? [['inicio'], ['impressoras', 'Impressão', Printer], ['pedidos'], ['filamentos', 'Estoque', Box]] : nivel === 1 ? ['vitrine', 'pedidos', 'tickets', 'avaliacoes', 'conta'].map((k) => [k]) : [['vitrine']]
    // No celular, a barra de baixo acende pela área: Fila e Custos ainda são Impressão.
    const aceso = barra.some(([k]) => k === atual) ? atual : nivel >= 2 && ATALHOS[qual].some(([k]) => k === atual) ? (criador ? 'c_hoje' : 'impressoras') : null
    const letras = (eu?.nome || '').trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase()
    // O Início também mostra os atalhos: assim o topo não muda de altura no meio do gesto.
    const atalhos = nivel >= 2 && (atual === 'inicio' || ATALHOS[qual].some(([k]) => k === atual)) && ATALHOS[qual].filter(([k]) => pode(k))
    const vaPara = (k) => ir(k, ['impressoras', 'c_hoje'].includes(k) ? { area: k === 'c_hoje' ? 'criador' : 'impressao' } : undefined)
    const abas = [...barra.map(([k]) => k), nivel >= 2 && 'menu', !eu && 'entrar'].filter(Boolean); const noMenu = nivel >= 2 ? abas.length - 1 : 0
    const base = aceso ? abas.indexOf(aceso) : tela.nome === 'entrar' ? abas.indexOf('entrar') : noMenu; const indice = mais ? noMenu : base
    const passo = nivel >= 2 ? ATALHOS[qual].findIndex(([k]) => k === atual) : 0
    const montar = (nome, lado) => { const T = TELAS[nome][2]; return <T eu={eu} ir={ir} tela={lado ? { nome } : tela} pulso={pulso} estado={estado} sair={sair} recarregar={abrir} registrarFalha={() => setFalha(true)} /> }
    conteudo = <Arrastavel celular={celular} ativo={!!(celular && eu && atual && fase === 'app')} abas={abas} indice={indice} menu={mais ? { volta: base } : null} atual={atual} chave={`${atual || 'entrar'}${tela.k || ''}`} ordem={base * 10 + Math.max(0, passo)} abrirMenu={setMais} irPara={vaPara} montar={montar}>{(paginas) => <>
      {!celular && <nav className="lateral" aria-label="Principal"><Marca estado={estado} />{areas}
        <div className="menu">{nivel >= 2 ? grupos.map(([g, l]) => <div key={g} role="group" aria-label={g}><h2>{g}</h2>{l.map((k) => item(k))}</div>) : <div>{['vitrine', 'pedidos', 'tickets', 'avaliacoes'].filter(pode).map((k) => item(k))}</div>}</div>
        {eu ? <button className="quem" aria-current={atual === 'conta' ? 'page' : undefined} onClick={() => ir('conta')}><User size={17} strokeWidth={1.8} /><span>{eu.nome}</span><i className="bola" title="Conectado" /></button> : <button className="quem" aria-current={tela.nome === 'entrar' ? 'page' : undefined} onClick={() => ir('entrar')}><LogIn size={17} /><span>Entrar</span></button>}</nav>}
      <div className="palco">
      {nivel >= 2 && atual && (celular ? <header className="topo-c"><div>
          {criador ? null : <i className="distintivo"><Distintivo logo={estado.marca?.logo} /></i>}
          {nivel === 3 ? <Menu className="contexto" rotulo="Trocar de área" lado="esq" botao={<><small>{criador && <Garra />}KuroLayer</small><strong>{AREAS[qual][0]}<ChevronDown size={18} /></strong></>}>{Object.entries(AREAS).map(([k, [n, Icone, t]]) => <button key={k} aria-pressed={k === qual} onClick={() => ir(t, { area: k })}><Icone size={18} /><span>{n}</span></button>)}</Menu> : <p className="contexto"><small>{estado.empresa}</small><strong>Impressão 3D</strong></p>}
          <Sino pulso={pulso} ir={ir} dono={nivel === 3} />{criador ? <button className="b novo" onClick={() => ir('c_hoje', { criar: true })}><Plus size={17} />Novo</button> : <button className="icone" aria-label="Ler rolos com a câmera" onClick={() => ir('leitor')}><ScanLine size={21} /></button>}<button className="iniciais" aria-label="Minha conta" onClick={() => ir('conta')}>{letras}</button></div>
        {atalhos && <Atalhos key={qual} itens={atalhos} atual={atual} ir={ir} />}</header>
      : <div className="topo"><div className="titulo-t" ref={setTopo}><h1 className="reserva">{TELAS[atual][0]}</h1></div><Busca ir={ir} telas={[...new Set(Object.values(GRUPOS).flatMap((g) => g.flatMap(([, l]) => l)))].filter(pode)} /><Sino pulso={pulso} ir={ir} dono={nivel === 3} /></div>)}
      <main>
        {semRede && <p className="faixa" role="status"><span>Sem contato com o PC. Tentando de novo…</span><button className="liga" onClick={async () => { if (iphone) await procurar(); abrir() }}>Reconectar agora</button></p>}
        {tela.nome === 'entrar' ? <Entrar pronto={abrir} voltar={() => ir('vitrine')} /> : celular ? paginas : nivel >= 2 && !topo ? null : <Topo.Provider value={nivel >= 2 ? topo : null}><Tela key={`${atual}${tela.k || ''}`} eu={eu} ir={ir} tela={tela} pulso={pulso} estado={estado} sair={sair} recarregar={abrir} registrarFalha={() => setFalha(true)} /></Topo.Provider>}
      </main></div>
      {celular && <nav className="inferior" aria-label="Principal"><i className="marcador" aria-hidden="true" style={{ width: `calc((100% - 8px) / ${abas.length})`, transform: `translateX(${indice * 100}%)` }} />
        {barra.map(([k, n, Icone]) => { const [nome, I2] = TELAS[k]; const I = Icone || I2; const q = nivel === 3 && k === 'impressoras' ? pulso.novos : selo[k]; return <button key={k} aria-current={!mais && k === aceso ? 'page' : undefined} onClick={() => vaPara(k)}><I size={22} strokeWidth={1.8} /><span>{n || (k === "conta" ? "Conta" : nome)}</span>{eu && q > 0 && <b>{q}</b>}</button> })}
        {nivel >= 2 && <button aria-expanded={mais} aria-current={mais || !aceso ? 'page' : undefined} onClick={() => setMais(!mais)}><Tres size={22} strokeWidth={1.8} /><span>Menu</span>{pulso.tickets > 0 && <b>{pulso.tickets}</b>}</button>}
        {!eu && <button aria-current={tela.nome === 'entrar' ? 'page' : undefined} onClick={() => ir('entrar')}><LogIn size={22} /><span>Entrar</span></button>}
      </nav>}
      {mais && celular && <div className="mais" onClick={() => setMais(false)}><div><div onClick={(e) => e.stopPropagation()}><Busca ir={ir} foco telas={[...new Set(Object.values(GRUPOS).flatMap((g) => g.flatMap(([, l]) => l)))].filter(pode)} /></div>{grupos.map(([g, l]) => <section key={g}><h2>{g}</h2><div>{l.map((k) => item(k))}</div></section>)}{!criador && <section><div><button onClick={() => setFalha(true)}><TriangleAlert size={17} /><span>Registrar falha</span></button><button onClick={() => ir('conta')}><User size={17} /><span>Minha conta</span></button></div></section>}</div></div>}
      {falha && <Falha fechar={() => setFalha(false)} />}
      {nivel >= 2 && <Kuro eu={eu} ir={ir} tela={tela.nome} telas={Object.keys(TELAS).filter(pode)} celular={celular} registrarFalha={() => setFalha(true)} abrirMenu={() => setMais(true)} />}
      {eu && <Codigos acessos={pulso.acessos} />}
    </>}</Arrastavel>
  }
  return <>{pc && <div className="janela"><Garra /><span>KuroLayer</span></div>}{conteudo}<Avisos /></>
}
