import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowUp, Copy, Image as Img, Monitor, MousePointerClick, Plus, Redo2, Shapes, Smartphone, Trash2, Type, Undo2 } from 'lucide-react'
import { abrirFoto, pc, reduzir } from '../aparelho.js'
import { chamar, fotoUrl, useDados } from '../conexao.js'
import { FONTES, LARGURA, SECOES, VETORES, caminhoLimpo, corpoPagina, cssPagina, fontesCss, modeloInicial, modeloLoja, novaSecao, novoId } from '../lib/site.js'
import { Campo, Chave, Espera, Filtros, aviso, data, perguntar, useAcao } from '../ui.jsx'

const base64 = (b) => new Promise((ok, falha) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = falha; l.readAsDataURL(b) })
async function enviarImagem(a) {
  if (/svg/.test(a.type)) return (await chamar('POST', 'site/vetor', { svg: await a.text() })).foto
  // PNG e WebP vão como estão, para não perder o fundo transparente.
  const cru = /png|webp/.test(a.type) && a.size < 6e6
  return (await chamar('POST', 'fotos', { base64: cru ? await base64(a) : reduzir(await abrirFoto(a), 2000).toDataURL('image/jpeg', 0.86) })).foto
}
function Escolher({ foto, mudar, nome = 'Imagem' }) {
  const [rodar, ocupado] = useAcao()
  return <div className="campo"><span>{nome}</span>{foto && <img className="mini" src={fotoUrl(foto)} alt="" />}<div className="acoes"><label className="b">{ocupado ? 'Enviando…' : foto ? 'Trocar' : 'Escolher arquivo'}<input type="file" hidden accept="image/*,.svg" onChange={(e) => { const a = e.target.files[0]; e.target.value = ''; if (a) rodar(async () => mudar(await enviarImagem(a))) }} /></label>{foto && <button type="button" className="liga neg" onClick={() => mudar(null)}>Tirar</button>}</div></div>
}
function Cor({ nome, valor, mudar, vazio }) {
  const sem = !valor || /^#.{6}00$/.test(valor)
  return <div className="campo"><span>{nome}</span><div className="cor"><input type="color" aria-label={nome} value={sem ? '#ffffff' : valor.slice(0, 7)} onChange={(e) => mudar(e.target.value)} />{vazio && <button type="button" className="b" aria-pressed={sem} onClick={() => mudar('#00000000')}>{vazio}</button>}</div></div>
}
const Num = ({ nome, valor, mudar, min = 0, max = 5000 }) => <Campo nome={nome}><input type="number" min={min} max={max} value={Math.round(valor ?? 0)} onChange={(e) => e.target.value !== '' && mudar(Math.max(min, Math.min(max, Number(e.target.value))))} /></Campo>
const Faixa = ({ nome, valor, mudar, min = 0, max = 100, un = '' }) => <label className="campo"><span>{nome} <small>{Math.round(valor)}{un}</small></span><input className="faixa-n" type="range" min={min} max={max} value={valor} onChange={(e) => mudar(Number(e.target.value))} /></label>
const Fonte = ({ nome, valor, mudar }) => <Campo nome={nome}><select value={valor} onChange={(e) => mudar(e.target.value)}>{Object.entries(FONTES).map(([k, f]) => <option key={k} value={k}>{f[0]}</option>)}</select></Campo>

function Ligacao({ link, mudar, site, pagina, projetos }) {
  const t = link?.tipo || ''; const por = (valor) => mudar({ tipo: t, valor })
  return <><Campo nome="Ao clicar"><select value={t} onChange={(e) => mudar(e.target.value ? { tipo: e.target.value, valor: '' } : null)}><option value="">Não faz nada</option><option value="pagina">Abre uma página</option><option value="secao">Desce até uma seção</option><option value="produto">Abre um produto</option><option value="whatsapp">Abre o WhatsApp</option><option value="email">Escreve um e-mail</option><option value="telefone">Liga</option><option value="url">Abre outro site</option></select></Campo>
    {t === 'pagina' && <Campo nome="Qual página"><select value={link.valor} onChange={(e) => por(e.target.value)}><option value="">Escolha</option>{site.paginas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Campo>}
    {t === 'secao' && <Campo nome="Qual seção"><select value={link.valor} onChange={(e) => por(e.target.value)}><option value="">Escolha</option>{pagina.secoes.map((s, i) => <option key={s.id} value={s.id}>{nomeSecao(s, i)}</option>)}</select></Campo>}
    {t === 'produto' && <Campo nome="Qual produto"><select value={link.valor} onChange={(e) => por(e.target.value)}><option value="">Escolha</option>{projetos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Campo>}
    {['whatsapp', 'telefone'].includes(t) && <Campo nome="Número" dica={t === 'whatsapp' ? 'Vazio usa o WhatsApp das Configurações.' : null}><input inputMode="tel" value={link.valor} onChange={(e) => por(e.target.value)} /></Campo>}
    {t === 'email' && <Campo nome="E-mail" dica="Vazio usa o e-mail das Configurações."><input value={link.valor} onChange={(e) => por(e.target.value)} /></Campo>}
    {t === 'url' && <Campo nome="Endereço"><input placeholder="https://" value={link.valor} onChange={(e) => por(e.target.value)} /></Campo>}</>
}
const nomeSecao = (s, i) => `${i + 1}. ${s.titulo || s.itens?.find((x) => x.tipo === 'texto')?.texto?.slice(0, 26) || (s.tipo !== 'livre' ? SECOES[s.tipo]?.[0] : 'Em branco')}`

const NOVOS = {
  titulo: () => ({ tipo: 'texto', nivel: 'h2', texto: 'Seu título', w: 560, h: 60, tam: 46, peso: 750, fonte: 'titulo' }), texto: () => ({ tipo: 'texto', texto: 'Escreva aqui.', w: 420, h: 60, tam: 19, peso: 400 }),
  botao: (s) => ({ tipo: 'botao', texto: 'Clique aqui', w: 200, h: 56, tam: 17, fundo: s.cores.destaque, cor: s.cores.sobre, raio: 10 }), imagem: () => ({ tipo: 'imagem', w: 380, h: 300, raio: 16, ajuste: 'cover', alt: '' }),
}

// ---------- internet ----------
function Internet({ s, publicar, ocupado, recarregar }) {
  const [f, setF] = useState({ modo: s.modo, dominio: s.dominio.replace('https://', ''), chave: '' }); const [rodar, oc] = useAcao(); const local = `http://127.0.0.1:${s.porta}`
  useEffect(() => { if (s.estado === 'desligado') return; const t = setInterval(recarregar, 3000); return () => clearInterval(t) }, [s.estado, recarregar])
  const ligar = (ligado) => rodar(async () => { await chamar('PUT', 'site/tunel', { ...f, ligado }); recarregar() })
  return <div className="pilha"><h3>1. Publicar</h3><p className="nota">{s.publicado ? `Última publicação em ${data(s.publicado)}. As mudanças só aparecem para o público quando você publica.` : 'Ninguém vê o site até você publicar.'}</p><button className="b forte" disabled={ocupado} onClick={publicar}>Publicar agora</button>{s.publicado && s.porta && <a className="liga" href={local} target="_blank" rel="noreferrer">Ver neste PC</a>}
    <h3>2. Colocar na internet</h3>{!s.instalado ? <><p className="nota">Falta um programa gratuito da Cloudflare, o cloudflared. Ele cria o endereço com cadeado sem abrir portas no seu roteador.</p>{pc && <button className="b" onClick={() => window.camadaPC.instalarTunel()}>Instalar o cloudflared</button>}<p className="nota">Vai abrir uma janela preta do instalador do Windows. Aceite os termos nela e, quando terminar, volte aqui.</p><button className="liga" onClick={recarregar}>Já instalei</button></>
      : s.estado !== 'desligado' ? <><p className={s.estado === 'ligado' ? 'pos' : ''} role="status">{s.estado === 'ligado' ? 'Seu site está no ar.' : 'Ligando…'}</p>{s.endereco && <><strong className="copiavel quebra">{s.endereco}</strong><div className="acoes"><button className="b" onClick={() => navigator.clipboard.writeText(s.endereco).then(() => aviso('Endereço copiado'))}>Copiar</button><a className="b" href={s.endereco} target="_blank" rel="noreferrer">Abrir</a></div></>}{s.modo === 'teste' && <p className="nota">Endereço de teste. Ele muda toda vez que liga de novo.</p>}<button className="liga neg" disabled={oc} onClick={() => ligar(false)}>Tirar da internet</button></>
        : <><Filtros rotulo="Endereço" valor={f.modo} mudar={(modo) => setF({ ...f, modo })} opcoes={[['teste', 'Testar'], ['fixo', 'Endereço meu']]} />{f.modo === 'teste' ? <p className="nota">Cria um endereço provisório, sem conta e sem custo. Bom para experimentar e mostrar a alguém.</p> : <><p className="nota">Precisa de um domínio seu numa conta grátis da Cloudflare. No painel deles, crie um túnel e aponte para <strong>http://localhost:{s.porta}</strong>. O passo a passo está no guia.</p><Campo nome="Endereço do site"><input placeholder="www.suaempresa.com.br" value={f.dominio} onChange={(e) => setF({ ...f, dominio: e.target.value })} /></Campo><Campo nome={s.tem_chave ? 'Chave do túnel (vazio mantém)' : 'Chave do túnel'}><input type="password" autoComplete="off" value={f.chave} onChange={(e) => setF({ ...f, chave: e.target.value })} /></Campo></>}<button className="b forte" disabled={oc || !s.publicado} onClick={() => ligar(true)}>Colocar no ar</button>{!s.publicado && <p className="nota">Publique primeiro.</p>}</>}
    {s.erro && <p className="neg">{s.erro}</p>}<p className="nota">O site fica no ar enquanto este PC estiver ligado, com internet e o KuroLayer aberto. Por ele só dá para ver o site e fazer pedidos: login, custos e dados internos não passam por ali.</p></div>
}

// ---------- editor ----------
function Editor({ inicial, situacao, recarregar, voltar }) {
  const [site, setSite] = useState(inicial); const [pid, setPid] = useState(inicial.paginas[0].id); const [sel, setSel] = useState(null); const [cel, setCel] = useState(false); const [aba, setAba] = useState('por'); const [salvo, setSalvo] = useState('salvo'); const [guias, setGuias] = useState([]); const [caixa, setCaixa] = useState(null); const [z, setZ] = useState(0.7); const [altura, setAltura] = useState(800); const [n, setN] = useState(0)
  const { dados: vit } = useDados('vitrine'); const dados = useRef({}); if (vit) dados.current = vit
  const hist = useRef({ antes: [], depois: [], tag: '', quando: 0 }); const atual = useRef(site); const host = useRef(); const palco = useRef(); const gesto = useRef(null); const copia = useRef(null); const [rodar, ocupado] = useAcao()
  const pagina = site.paginas.find((p) => p.id === pid) || site.paginas[0]; const secao = sel && pagina.secoes.find((s) => s.id === sel.sec); const item = secao && sel.id && secao.itens.find((i) => i.id === sel.id)

  /** Toda mudança passa por aqui: guarda o passo anterior para o desfazer. */
  const mudar = useCallback((fn, tag = '') => {
    const novo = structuredClone(atual.current); if (fn(novo) === false) return
    const h = hist.current; const t = Date.now()
    if (!tag || tag !== h.tag || t - h.quando > 900) { h.antes.push(atual.current); if (h.antes.length > 80) h.antes.shift() }
    h.tag = tag; h.quando = t; h.depois = []; atual.current = novo; setSite(novo); setSalvo('mudou')
  }, [])
  const passo = (de, para) => { const h = hist.current; const x = h[de].pop(); if (!x) return; h[para].push(atual.current); h.tag = ''; atual.current = x; setSite(x); setSalvo('mudou'); setSel(null) }
  const naPagina = (s) => s.paginas.find((p) => p.id === pagina.id); const naSecao = (s, id = sel.sec) => naPagina(s).secoes.find((x) => x.id === id)
  const noItem = (d, tag) => mudar((s) => { Object.assign(naSecao(s).itens.find((i) => i.id === sel.id), d) }, tag && `${sel.id}${tag}`); const nesta = (d, tag) => mudar((s) => { Object.assign(naSecao(s), d) }, tag && `${sel.sec}${tag}`)

  // Salva o rascunho sozinho, pouco depois da última mudança.
  const gravar = useCallback(async () => { const s = atual.current; setSalvo('salvando'); try { await chamar('PUT', 'site/rascunho', { site: s }); setSalvo(atual.current === s ? 'salvo' : 'mudou') } catch (e) { setSalvo('erro'); aviso(e.message, true) } }, [])
  useEffect(() => { if (salvo !== 'mudou') return; const t = setTimeout(gravar, 900); return () => clearTimeout(t) }, [site, salvo, gravar])

  useEffect(() => { if (document.getElementById('fontes-site')) return; const e = document.createElement('style'); e.id = 'fontes-site'; e.textContent = fontesCss; document.head.append(e) }, [])
  useLayoutEffect(() => { const a = () => { const w = palco.current.clientWidth - 32; setZ(cel ? 1 : Math.min(1, w / LARGURA)) }; a(); const o = new ResizeObserver(a); o.observe(palco.current); return () => o.disconnect() }, [cel])
  // O desenho fica isolado do resto do app, para as cores e fontes de um não vazarem no outro.
  useLayoutEffect(() => {
    const h = host.current; const raiz = h.shadowRoot || h.attachShadow({ mode: 'open' })
    raiz.innerHTML = `<style>${cssPagina(site)} a,button,input,textarea,label{pointer-events:none}.i{cursor:move;user-select:none}.i[contenteditable]{cursor:text;user-select:text;outline:2px solid #1f9bb8;pointer-events:auto}.s{min-height:40px}.i.some{${cel ? '' : 'display:block'}}</style>${corpoPagina(site, pagina, dados.current, true)}`
    const m = () => setAltura(h.offsetHeight); m(); const o = new ResizeObserver(m); o.observe(h); return () => o.disconnect()
  }, [site, pagina, cel, vit, n])

  const elSec = (id) => host.current?.shadowRoot?.getElementById(`s-${id}`); const elItem = (id) => host.current?.shadowRoot?.querySelector(`[data-id="${CSS.escape(id)}"]`)
  const medir = useCallback(() => {
    if (!sel) return setCaixa(null); const base = host.current.getBoundingClientRect(); const e = z || 1; const s = elSec(sel.sec); if (!s) return setCaixa(null)
    const rs = s.getBoundingClientRect(); const topo = (rs.top - base.top) / e; const x = sel.id && atual.current.paginas.flatMap((p) => p.secoes).find((y) => y.id === sel.sec)?.itens.find((i) => i.id === sel.id); const el = sel.id && elItem(sel.id)
    if (el && x && !cel) setCaixa({ x: x.x, y: topo + x.y, w: x.w, h: el.offsetHeight, giro: x.giro || 0, item: true })
    else { const r = (el || s).getBoundingClientRect(); setCaixa({ x: (r.left - base.left) / e, y: (r.top - base.top) / e, w: r.width / e, h: r.height / e, giro: 0, item: !!el }) }
  }, [sel, z, cel])
  useLayoutEffect(medir, [medir, site, altura, n])

  // ---------- mouse ----------
  const LADOS = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0], ne: [1, -1], nw: [-1, -1], se: [1, 1], sw: [-1, 1] }
  function descer(e) {
    if (e.button) return
    const lado = e.target.dataset?.lado; const cam = e.nativeEvent.composedPath(); if (cam.some((x) => x.isContentEditable)) return
    document.activeElement?.blur?.(); let alvo = sel
    if (!lado) { const sec = cam.find((x) => x.dataset?.sec != null); const it = cam.find((x) => x.dataset?.id); if (!sec) { setSel(null); return } alvo = { sec: sec.id.slice(2), id: it?.dataset.id }; setSel(alvo); setAba((a) => (a === 'net' ? 'por' : a)) }
    if (cel || !alvo) return
    const s = pagina.secoes.find((x) => x.id === alvo.sec); const i = alvo.id && s.itens.find((x) => x.id === alvo.id)
    if (!i && lado !== 'altura') return
    const el = i && elItem(i.id); gesto.current = { px: e.clientX, py: e.clientY, lado, alvo, i: i && { ...i, h: i.tipo === 'texto' ? el.offsetHeight : i.h }, s, el, novo: null }; e.currentTarget.setPointerCapture(e.pointerId); e.preventDefault()
  }
  function mover(e) {
    const g = gesto.current; if (!g) return
    const dx = (e.clientX - g.px) / z; const dy = (e.clientY - g.py) / z; if (!g.novo && Math.hypot(dx, dy) * z < 3) return
    if (g.lado === 'altura') { g.novo = { altura: Math.max(60, Math.round((g.s.altura || 500) + dy)) }; elSec(g.s.id).style.setProperty('--h', g.novo.altura); medir(); return }
    const { x, y, w, h } = g.i; let r; const gs = []
    if (g.lado) {
      const [lx, ly] = LADOS[g.lado]; let nw = Math.max(12, w + lx * dx); let nh = Math.max(8, h + ly * dy)
      if (lx && ly && (e.shiftKey || g.i.tipo === 'imagem' || g.i.tipo === 'vetor') && !e.altKey) { const k = Math.max(nw / w, nh / h); nw = w * k; nh = h * k }
      r = { x: lx < 0 ? x + w - nw : x, y: ly < 0 ? y + h - nh : y, w: nw, h: nh }
    } else {
      r = { x: x + dx, y: y + dy, w, h }
      if (!e.altKey) {
        // Encaixa no centro, nas margens e no alinhamento das outras peças.
        const outros = g.s.itens.filter((o) => o.id !== g.i.id); const perto = (pts, alvos) => { let m = null; for (const p of pts) for (const a of alvos) { const d = a - p; if (Math.abs(d) < 7 && (!m || Math.abs(d) < Math.abs(m.d))) m = { d, a } } return m }
        const mx = perto([r.x, r.x + w / 2, r.x + w], [60, LARGURA / 2, LARGURA - 60, ...outros.flatMap((o) => [o.x, o.x + o.w / 2, o.x + o.w])]); const my = perto([r.y, r.y + h / 2, r.y + h], [(g.s.altura || 500) / 2, ...outros.flatMap((o) => [o.y, o.y + o.h / 2, o.y + o.h])])
        if (mx) { r.x += mx.d; gs.push({ v: true, p: mx.a }) } if (my) { r.y += my.d; gs.push({ p: my.a }) }
      }
    }
    for (const k in r) r[k] = Math.round(r[k]); g.novo = r; for (const k in r) g.el.style.setProperty(`--${k}`, r[k])
    const topo = (elSec(g.s.id).getBoundingClientRect().top - host.current.getBoundingClientRect().top) / z; setGuias(gs.map((q) => (q.v ? { ...q, topo, h: g.s.altura || 500 } : { ...q, p: q.p + topo }))); setCaixa({ x: r.x, y: topo + r.y, w: r.w, h: g.i.tipo === 'texto' ? g.el.offsetHeight : r.h, giro: g.i.giro || 0, item: true })
  }
  function soltar(e) {
    const g = gesto.current; gesto.current = null; setGuias([]); if (!g?.novo) return
    if (g.lado === 'altura') return mudar((s) => { naSecao(s, g.s.id).altura = g.novo.altura })
    // Largou em cima de outra seção? A peça muda de casa.
    const vizinha = !g.lado && pagina.secoes.find((s) => { const r = elSec(s.id)?.getBoundingClientRect(); const c = g.el.getBoundingClientRect(); const m = c.top + c.height / 2; return r && m >= r.top && m < r.bottom })
    mudar((s) => { const de = naSecao(s, g.s.id); const i = de.itens.find((x) => x.id === g.i.id); Object.assign(i, g.novo); if (vizinha && vizinha.id !== g.s.id) { i.y = Math.round(g.novo.y + (elSec(g.s.id).getBoundingClientRect().top - elSec(vizinha.id).getBoundingClientRect().top) / z); de.itens = de.itens.filter((x) => x !== i); naSecao(s, vizinha.id).itens.push(i) } })
    if (vizinha && vizinha.id !== g.s.id) setSel({ sec: vizinha.id, id: g.i.id })
  }
  function escrever(e) {
    const el = e.nativeEvent.composedPath().find((x) => x.dataset?.id) || (sel?.id && elItem(sel.id)); const i = el && pagina.secoes.flatMap((s) => s.itens).find((x) => x.id === el.dataset.id); if (!i || !['texto', 'botao'].includes(i.tipo)) return
    el.contentEditable = 'plaintext-only'; el.focus(); getSelection().selectAllChildren(el); const sec = pagina.secoes.find((s) => s.itens.includes(i)).id
    el.addEventListener('blur', () => { const t = el.innerText.replace(/\n$/, ''); el.contentEditable = 'false'; if (t !== i.texto) mudar((s) => { naSecao(s, sec).itens.find((x) => x.id === i.id).texto = t }); else setN((x) => x + 1) }, { once: true }); el.addEventListener('keydown', (k) => { k.stopPropagation(); if (k.key === 'Escape') el.blur() })
  }

  // ---------- comandos ----------
  const alvoDeNovas = () => { if (secao) return secao.id; const meio = palco.current.getBoundingClientRect().top + 200; return (pagina.secoes.find((s) => elSec(s.id)?.getBoundingClientRect().bottom > meio) || pagina.secoes[0])?.id }
  function por(d) { const sec = alvoDeNovas(); if (!sec) return aviso('Adicione uma seção primeiro.', true); const id = novoId(); mudar((s) => { const x = naSecao(s, sec); const h = x.altura || 500; x.itens.push({ id, x: Math.round((LARGURA - d.w) / 2), y: Math.max(0, Math.round((h - d.h) / 2)), ...d }) }); setSel({ sec, id }) }
  const apagar = () => { if (!item) return; mudar((s) => { const x = naSecao(s); x.itens = x.itens.filter((i) => i.id !== sel.id) }); setSel({ sec: sel.sec }) }
  const colar = (d) => { if (!d) return; const id = novoId(); const sec = alvoDeNovas(); mudar((s) => { naSecao(s, sec).itens.push({ ...structuredClone(d), id, x: d.x + 24, y: d.y + 24 }) }); setSel({ sec, id }) }
  const camada = (d) => mudar((s) => { const l = naSecao(s).itens; const i = l.findIndex((x) => x.id === sel.id); const j = Math.max(0, Math.min(l.length - 1, i + d)); l.splice(j, 0, l.splice(i, 1)[0]) })
  const porSecao = (k) => { const nova = novaSecao(k); mudar((s) => { const l = naPagina(s).secoes; const i = secao ? l.findIndex((x) => x.id === secao.id) + 1 : l.length; l.splice(i, 0, nova) }); setSel({ sec: nova.id }); setTimeout(() => elSec(nova.id)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 80) }
  const publicar = () => rodar(async () => { await chamar('POST', 'site/publicar', { site: atual.current }); setSalvo('salvo'); recarregar(); setAba('net') }, 'Site publicado')
  const teclas = useRef(); teclas.current = (e) => {
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || document.querySelector('dialog[open]')) return
    const c = e.ctrlKey || e.metaKey; const k = e.key.toLowerCase(); const seta = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k]
    if (c && k === 'z') { e.preventDefault(); e.shiftKey ? passo('depois', 'antes') : passo('antes', 'depois') } else if (c && k === 'y') { e.preventDefault(); passo('depois', 'antes') } else if (k === 'escape') setSel(null)
    else if (c && k === 'v') colar(copia.current)
    else if (item) { if (k === 'delete' || k === 'backspace') apagar(); else if (c && k === 'c') copia.current = structuredClone(item); else if (c && k === 'd') { e.preventDefault(); colar(item) } else if (seta && !cel) { e.preventDefault(); const p = e.shiftKey ? 10 : 1; noItem({ x: item.x + seta[0] * p, y: item.y + seta[1] * p }, 'seta') } }
  }
  useEffect(() => { const f = (e) => teclas.current(e); addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, [])

  const projetos = vit?.projetos || []; const cats = [...new Set(projetos.map((p) => p.categoria).filter(Boolean))]; const iS = secao ? pagina.secoes.indexOf(secao) : -1
  const moverSecao = (d) => mudar((s) => { const l = naPagina(s).secoes; const j = iS + d; if (j < 0 || j >= l.length) return false; l.splice(j, 0, l.splice(iS, 1)[0]) })
  const naLista = (idx, d) => mudar((s) => { const j = idx + d; if (idx < 1 || j < 1 || j >= s.paginas.length) return false; s.paginas.splice(j, 0, s.paginas.splice(idx, 1)[0]) })

  return <div className="editor">
    <header><button className="b" onClick={async () => { if (salvo !== 'salvo') await gravar(); voltar() }}><ArrowLeft size={18} />Sair do editor</button><select aria-label="Página" value={pagina.id} onChange={(e) => { setPid(e.target.value); setSel(null) }}>{site.paginas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select>
      <div className="grupo"><button className="icone" aria-pressed={!cel} aria-label="Ver no computador" onClick={() => setCel(false)}><Monitor size={19} /></button><button className="icone" aria-pressed={cel} aria-label="Ver no celular" onClick={() => setCel(true)}><Smartphone size={19} /></button></div>
      <div className="grupo"><button className="icone" aria-label="Desfazer" disabled={!hist.current.antes.length} onClick={() => passo('antes', 'depois')}><Undo2 size={19} /></button><button className="icone" aria-label="Refazer" disabled={!hist.current.depois.length} onClick={() => passo('depois', 'antes')}><Redo2 size={19} /></button></div>
      <small role="status">{{ salvo: 'Rascunho salvo', mudou: 'Salvando…', salvando: 'Salvando…', erro: 'Não salvou' }[salvo]}</small><button className="b forte" disabled={ocupado} onClick={publicar}>Publicar</button></header>
    <aside className="esq"><nav role="group" aria-label="Painel">{[['por', 'Adicionar'], ['pag', 'Páginas'], ['est', 'Estilo'], ['net', 'Internet']].map(([k, t]) => <button key={k} aria-pressed={aba === k} onClick={() => setAba(k)}>{t}</button>)}</nav><div>
      {aba === 'por' && <><div className="pecas"><button onClick={() => por(NOVOS.titulo())}><Type size={20} />Título</button><button onClick={() => por(NOVOS.texto())}><Type size={16} />Texto</button><button onClick={() => por(NOVOS.botao(site))}><MousePointerClick size={20} />Botão</button><button onClick={() => por(NOVOS.imagem())}><Img size={20} />Imagem</button></div><h3>Vetores e decoração</h3><div className="vetores">{Object.entries(VETORES).map(([k, [t, svg]]) => <button key={k} title={t} aria-label={t} onClick={() => por({ tipo: 'vetor', forma: k, w: k === 'onda' ? 1200 : 160, h: k === 'onda' ? 120 : k === 'linha' ? 30 : 160, cor: site.cores.destaque, cor2: '#e4dfdb' })}><svg viewBox="0 0 100 100" dangerouslySetInnerHTML={{ __html: svg.replace(/\$/g, 'currentColor').replace(/@/g, '#b8b0ac') }} /></button>)}</div><p className="nota">Para usar um vetor seu, adicione uma imagem e escolha o arquivo SVG.</p><h3>Nova seção</h3><div className="secoes">{Object.entries(SECOES).map(([k, [t]]) => <button key={k} onClick={() => porSecao(k)}><Plus size={16} />{t}</button>)}</div></>}
      {aba === 'pag' && <><ul className="paginas">{site.paginas.map((p, i) => <li key={p.id} className={p.id === pagina.id ? 'ativo' : ''}><button onClick={() => { setPid(p.id); setSel(null) }}>{p.nome}<small>/{i ? caminhoLimpo(p.caminho) : ''}</small></button>{i > 1 && <button className="icone" aria-label={`Subir ${p.nome}`} onClick={() => naLista(i, -1)}><ArrowUp size={16} /></button>}{i > 0 && i < site.paginas.length - 1 && <button className="icone" aria-label={`Descer ${p.nome}`} onClick={() => naLista(i, 1)}><ArrowDown size={16} /></button>}</li>)}</ul>
        <button className="b" onClick={() => { const id = novoId(); mudar((s) => { let c = 'nova-pagina'; for (let k = 2; s.paginas.some((p) => p.caminho === c); k++) c = `nova-pagina-${k}`; s.paginas.push({ id, nome: 'Nova página', caminho: c, noMenu: true, secoes: [novaSecao('livre')] }) }); setPid(id); setSel(null) }}><Plus size={17} />Nova página</button>
        <h3>Esta página</h3><Campo nome="Nome"><input value={pagina.nome} onChange={(e) => mudar((s) => { naPagina(s).nome = e.target.value }, 'pnome')} /></Campo>{pagina !== site.paginas[0] && <Campo nome="Endereço" dica={`Fica /${caminhoLimpo(pagina.caminho) || '…'}`}><input value={pagina.caminho} onChange={(e) => mudar((s) => { naPagina(s).caminho = e.target.value }, 'pcam')} /></Campo>}<Campo nome="Descrição no Google"><textarea rows={3} maxLength={300} value={pagina.descricao || ''} onChange={(e) => mudar((s) => { naPagina(s).descricao = e.target.value }, 'pdesc')} /></Campo><Chave ligada={pagina.noMenu !== false} mudar={(v) => mudar((s) => { naPagina(s).noMenu = v })}>Mostrar no menu</Chave>{pagina !== site.paginas[0] && <button className="liga neg" onClick={async () => { if (!(await perguntar(`Apagar a página ${pagina.nome}?`, 'Dá para desfazer enquanto o editor estiver aberto.', 'Apagar', true))) return; mudar((s) => { s.paginas = s.paginas.filter((p) => p.id !== pagina.id) }); setPid(site.paginas[0].id); setSel(null) }}>Apagar página</button>}</>}
      {aba === 'est' && <><Campo nome="Nome do site"><input value={site.nome} onChange={(e) => mudar((s) => { s.nome = e.target.value }, 'nome')} /></Campo><Escolher nome="Logo do menu" foto={site.menu?.logo} mudar={(v) => mudar((s) => { s.menu = { ...s.menu, logo: v } })} /><Fonte nome="Letra dos títulos" valor={site.fonteTitulo} mudar={(v) => mudar((s) => { s.fonteTitulo = v })} /><Fonte nome="Letra dos textos" valor={site.fonteTexto} mudar={(v) => mudar((s) => { s.fonteTexto = v })} />
        <h3>Topo da loja</h3><Chave ligada={site.menu?.busca} mudar={(v) => mudar((s) => { s.menu = { ...s.menu, busca: v } })}>Barra de busca</Chave><Chave ligada={site.menu?.categorias} mudar={(v) => mudar((s) => { s.menu = { ...s.menu, categorias: v } })}>Linha de categorias</Chave>
        <h3>Recomeçar com um modelo</h3><div className="acoes">{[['Loja', modeloLoja], ['Apresentação', modeloInicial]].map(([t, fn]) => <button key={t} className="b" onClick={async () => { if (!(await perguntar(`Usar o modelo ${t}?`, 'O desenho atual é trocado. Dá para desfazer enquanto o editor estiver aberto, e o site no ar só muda quando você publicar.', 'Usar modelo'))) return; try { const novo = fn(await chamar('GET', 'ajustes')); mudar((s) => { for (const k of Object.keys(s)) delete s[k]; Object.assign(s, novo) }); setPid(novo.paginas[0].id); setSel(null) } catch (e) { aviso(e.message, true) } }}>{t}</button>)}</div>
        <div className="grade2">{[['fundo', 'Fundo'], ['texto', 'Texto'], ['destaque', 'Destaque'], ['sobre', 'Texto no destaque']].map(([k, t]) => <Cor key={k} nome={t} valor={site.cores[k]} mudar={(v) => mudar((s) => { s.cores[k] = v }, `cor${k}`)} />)}</div><h3>Menu</h3><Chave ligada={site.menu?.ativo !== false} mudar={(v) => mudar((s) => { s.menu = { ...s.menu, ativo: v } })}>Mostrar menu</Chave><div className="grade2"><Cor nome="Fundo do menu" valor={site.menu?.fundo} mudar={(v) => mudar((s) => { s.menu = { ...s.menu, fundo: v } }, 'mf')} /><Cor nome="Texto do menu" valor={site.menu?.texto || site.cores.texto} mudar={(v) => mudar((s) => { s.menu = { ...s.menu, texto: v } }, 'mt')} /></div>
        <h3>Rodapé</h3><Chave ligada={site.rodape?.ativo !== false} mudar={(v) => mudar((s) => { s.rodape = { ...s.rodape, ativo: v } })}>Mostrar rodapé</Chave><Campo nome="Texto"><textarea rows={3} value={site.rodape?.texto || ''} onChange={(e) => mudar((s) => { s.rodape = { ...s.rodape, texto: e.target.value } }, 'pe')} /></Campo></>}
      {aba === 'net' && situacao && <Internet key={situacao.modo} s={situacao} publicar={publicar} ocupado={ocupado} recarregar={recarregar} />}</div></aside>
    <div className="palco-ed" ref={palco} onPointerDown={(e) => e.target === palco.current && setSel(null)}><div className="folha-ed" style={{ width: (cel ? 390 : LARGURA) * z, height: altura * z }}><div style={{ width: cel ? 390 : LARGURA, transform: `scale(${z})`, transformOrigin: '0 0', position: 'relative' }} onPointerDown={descer} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar} onDoubleClick={escrever}><div ref={host} style={{ minHeight: 500 }} />
      {guias.map((g, i) => <i key={i} className="guia" style={g.v ? { left: g.p, top: g.topo, width: 1 / z, height: g.h } : { top: g.p, left: 0, right: 0, height: 1 / z }} />)}
      {caixa && <div className={`marca ${caixa.item ? '' : 'sec'}`} style={{ left: caixa.x, top: caixa.y, width: caixa.w, height: caixa.h, transform: `rotate(${caixa.giro}deg)`, borderWidth: 2 / z }}>{caixa.item && !cel && Object.keys(LADOS).filter((l) => item?.tipo !== 'texto' || !/[ns]/.test(l)).map((l) => <i key={l} data-lado={l} style={{ width: 11 / z, height: 11 / z, left: `${50 + LADOS[l][0] * 50}%`, top: `${50 + LADOS[l][1] * 50}%`, cursor: `${l}-resize`, borderWidth: 2 / z }} />)}{!caixa.item && !cel && (!secao?.tipo || secao.tipo === 'livre') && <i className="alt" data-lado="altura" style={{ height: 12 / z }} />}</div>}</div></div>
      {cel && <p className="nota">No celular as peças se empilham de cima para baixo. Para mudar a posição, volte ao computador.</p>}</div>
    <aside className="dir">{item ? <Propriedades key={item.id} {...{ item, noItem, site, pagina, projetos, camada, apagar, duplicar: () => colar(item) }} /> : secao ? <><div className="tit"><h2>Seção</h2><div className="grupo"><button className="icone" aria-label="Subir seção" disabled={iS < 1} onClick={() => moverSecao(-1)}><ArrowUp size={18} /></button><button className="icone" aria-label="Descer seção" disabled={iS >= pagina.secoes.length - 1} onClick={() => moverSecao(1)}><ArrowDown size={18} /></button><button className="icone" aria-label="Duplicar seção" onClick={() => mudar((s) => { const l = naPagina(s).secoes; const c = structuredClone(l[iS]); c.id = novoId(); c.itens.forEach((i) => { i.id = novoId() }); l.splice(iS + 1, 0, c) })}><Copy size={18} /></button><button className="icone neg" aria-label="Apagar seção" onClick={() => { mudar((s) => { naPagina(s).secoes.splice(iS, 1) }); setSel(null) }}><Trash2 size={18} /></button></div></div>
      {secao.tipo && secao.tipo !== 'livre' ? <><Campo nome="Título"><input value={secao.titulo || ''} onChange={(e) => nesta({ titulo: e.target.value }, 'tit')} /></Campo>{secao.tipo === 'produtos' && <><Campo nome="Aparência"><select value={secao.estilo || ''} onChange={(e) => nesta({ estilo: e.target.value })}><option value="loja">Loja, com prazo e cores</option><option value="">Galeria, só foto e preço</option></select></Campo><Campo nome="Categoria"><select value={secao.categoria || ''} onChange={(e) => nesta({ categoria: e.target.value })}><option value="">Todas</option>{cats.map((x) => <option key={x}>{x}</option>)}</select></Campo><Num nome="Quantos mostrar" valor={secao.quantos} min={1} max={60} mudar={(v) => nesta({ quantos: v }, 'q')} /><Num nome="Colunas" valor={secao.colunas || 4} min={2} max={5} mudar={(v) => nesta({ colunas: v }, 'c')} /><p className="nota">Mostra os projetos que estão na vitrine. Preço e foto mudam sozinhos.</p></>}</> : <Num nome="Altura" valor={secao.altura} min={60} mudar={(v) => nesta({ altura: v }, 'alt')} />}
      <Campo nome="Fundo"><select value={secao.fundo?.tipo || 'cor'} onChange={(e) => nesta({ fundo: { cor: site.cores.fundo, cor2: site.cores.destaque, ...secao.fundo, tipo: e.target.value } })}><option value="cor">Cor</option><option value="degrade">Degradê</option><option value="foto">Foto</option></select></Campo>
      {secao.fundo?.tipo !== 'foto' && <Cor nome="Cor" valor={secao.fundo?.cor} vazio={secao.fundo?.tipo === 'degrade' ? null : 'Sem cor'} mudar={(v) => nesta({ fundo: { ...secao.fundo, cor: v } }, 'f1')} />}{secao.fundo?.tipo === 'degrade' && <><Cor nome="Segunda cor" valor={secao.fundo.cor2} mudar={(v) => nesta({ fundo: { ...secao.fundo, cor2: v } }, 'f2')} /><Faixa nome="Direção" valor={secao.fundo.angulo ?? 135} max={360} un="°" mudar={(v) => nesta({ fundo: { ...secao.fundo, angulo: v } }, 'f3')} /></>}{secao.fundo?.tipo === 'foto' && <><Escolher nome="Foto de fundo" foto={secao.fundo.foto} mudar={(v) => nesta({ fundo: { ...secao.fundo, foto: v } })} /><Faixa nome="Escurecer" valor={secao.fundo.escurecer ?? 35} max={95} un="%" mudar={(v) => nesta({ fundo: { ...secao.fundo, escurecer: v } }, 'f4')} /></>}
      <Cor nome="Cor dos textos" valor={secao.texto || site.cores.texto} mudar={(v) => nesta({ texto: v }, 'tx')} /></> : <div className="dica"><h2>Monte do seu jeito</h2><p>Clique em qualquer peça para mudar cor, tamanho e o que acontece ao clicar.</p><p>Arraste para mover. Clique duas vezes num texto para escrever.</p><p className="nota">Ctrl+Z desfaz, Ctrl+D duplica, Delete apaga e as setas movem aos poucos. Segure Alt para soltar sem encaixar.</p></div>}</aside>
  </div>
}

function Propriedades({ item: i, noItem, site, pagina, projetos, camada, apagar, duplicar }) {
  const nome = { texto: 'Texto', botao: 'Botão', imagem: 'Imagem', vetor: VETORES[i.forma]?.[0] }[i.tipo]
  return <><div className="tit"><h2>{nome}</h2><div className="grupo"><button className="icone" aria-label="Trazer para frente" title="Trazer para frente" onClick={() => camada(1)}><ArrowUp size={18} /></button><button className="icone" aria-label="Mandar para trás" title="Mandar para trás" onClick={() => camada(-1)}><ArrowDown size={18} /></button><button className="icone" aria-label="Duplicar" onClick={duplicar}><Copy size={18} /></button><button className="icone neg" aria-label="Apagar" onClick={apagar}><Trash2 size={18} /></button></div></div>
    {['texto', 'botao'].includes(i.tipo) && <><Campo nome="Texto"><textarea rows={i.tipo === 'texto' ? 4 : 1} value={i.texto} onChange={(e) => noItem({ texto: e.target.value }, 't')} /></Campo><Faixa nome="Tamanho da letra" valor={i.tam} min={10} max={160} mudar={(v) => noItem({ tam: v }, 'tam')} /></>}
    {i.tipo === 'texto' && <><Campo nome="Tipo"><select value={i.nivel || 'p'} onChange={(e) => noItem({ nivel: e.target.value, fonte: e.target.value === 'p' ? 'texto' : 'titulo' })}><option value="p">Texto comum</option><option value="h1">Título principal</option><option value="h2">Título</option><option value="h3">Subtítulo</option></select></Campo><Filtros rotulo="Alinhar" valor={i.alinhar || 'left'} mudar={(v) => noItem({ alinhar: v })} opcoes={[['left', 'Esquerda'], ['center', 'Centro'], ['right', 'Direita']]} /><Cor nome="Cor" valor={i.cor || site.cores.texto} mudar={(v) => noItem({ cor: v }, 'c')} /><Chave ligada={i.italico} mudar={(v) => noItem({ italico: v })}>Itálico</Chave></>}
    {['texto', 'botao'].includes(i.tipo) && <Campo nome="Grossura"><select value={i.peso || 400} onChange={(e) => noItem({ peso: Number(e.target.value) })}><option value={300}>Fina</option><option value={400}>Normal</option><option value={650}>Forte</option><option value={750}>Bem forte</option><option value={800}>Máxima</option></select></Campo>}
    {i.tipo === 'botao' && <><div className="grade2"><Cor nome="Fundo" valor={i.fundo} vazio="Sem" mudar={(v) => noItem({ fundo: v }, 'f')} /><Cor nome="Texto" valor={i.cor} mudar={(v) => noItem({ cor: v }, 'c')} /></div><Faixa nome="Contorno" valor={i.borda || 0} max={8} un=" px" mudar={(v) => noItem({ borda: v, corBorda: i.corBorda || i.cor }, 'b')} />{i.borda > 0 && <Cor nome="Cor do contorno" valor={i.corBorda} mudar={(v) => noItem({ corBorda: v }, 'cb')} />}</>}
    {i.tipo === 'imagem' && <><Escolher foto={i.foto} mudar={(v) => noItem({ foto: v })} /><Campo nome="Encaixe"><select value={i.ajuste || 'cover'} onChange={(e) => noItem({ ajuste: e.target.value })}><option value="cover">Preencher, cortando as bordas</option><option value="contain">Mostrar inteira</option></select></Campo><Campo nome="Descrição" dica="Lida em voz alta para quem não enxerga."><input value={i.alt || ''} onChange={(e) => noItem({ alt: e.target.value }, 'alt')} /></Campo><Chave ligada={i.redonda} mudar={(v) => noItem({ redonda: v })}>Recorte redondo</Chave></>}
    {i.tipo === 'vetor' && <><div className="grade2"><Cor nome="Cor" valor={i.cor} mudar={(v) => noItem({ cor: v }, 'c')} />{VETORES[i.forma]?.[1].includes('@') && <Cor nome="Segunda cor" valor={i.cor2} mudar={(v) => noItem({ cor2: v }, 'c2')} />}</div><Chave ligada={i.esticar === false} mudar={(v) => noItem({ esticar: !v })}>Manter a proporção</Chave></>}
    {['imagem', 'botao'].includes(i.tipo) && !i.redonda && <Faixa nome="Cantos" valor={i.raio || 0} max={80} un=" px" mudar={(v) => noItem({ raio: v }, 'r')} />}{['imagem', 'vetor'].includes(i.tipo) && <Chave ligada={i.sombra} mudar={(v) => noItem({ sombra: v })}>Sombra</Chave>}
    <Ligacao link={i.link} mudar={(link) => noItem({ link }, 'l')} {...{ site, pagina, projetos }} />
    <Faixa nome="Opacidade" valor={i.opacidade ?? 100} un="%" mudar={(v) => noItem({ opacidade: v }, 'o')} /><Faixa nome="Girar" valor={i.giro || 0} min={-180} max={180} un="°" mudar={(v) => noItem({ giro: v }, 'g')} />
    <div className="grade2"><Num nome="Largura" valor={i.w} min={4} max={3000} mudar={(v) => noItem({ w: v }, 'w')} /><Num nome="Altura" valor={i.h} min={2} mudar={(v) => noItem({ h: v }, 'h')} /></div><Chave ligada={i.semCelular ?? i.tipo === 'vetor'} mudar={(v) => noItem({ semCelular: v })}>Esconder no celular</Chave></>
}

export function Site({ ir }) {
  const { dados, erro } = useDados('site'); const { dados: situacao, recarregar } = useDados('site/situacao'); const inicial = useRef(null); const [estreita, setE] = useState(() => window.innerWidth < 900)
  useEffect(() => { const f = () => setE(window.innerWidth < 900); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])
  if (dados && !inicial.current) inicial.current = dados.rascunho
  if (!inicial.current) return <Espera erro={erro} />
  if (estreita) return <div className="porta dentro"><h1>Editor do site</h1><p>Montar o site precisa de uma tela maior. Abra o KuroLayer no PC e aumente a janela.</p>{situacao?.estado === 'ligado' && <a className="b" href={situacao.endereco} target="_blank" rel="noreferrer">Abrir meu site</a>}</div>
  return <Editor inicial={inicial.current} situacao={situacao} recarregar={recarregar} voltar={() => ir('inicio')} />
}
