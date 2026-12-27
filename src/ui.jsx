import { GARRA, MIOLO } from './lib/garra.js'
import { useEffect, useId, useRef, useState } from 'react'
import { Star, Trash2, X } from 'lucide-react'
import { abrirFoto, reduzir } from './aparelho.js'
import { chamar, fotoUrl, useDados } from './conexao.js'
import { MISTURAS } from './lib/filamento.js'
import { pintura } from './lib/filamento.js'
export { pintura }

// ---------- textos ----------
const fmtR = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export const reais = (c) => fmtR.format((c || 0) / 100)
export const peso = (g) => (Math.abs(g) >= 1000 ? `${(g / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} kg` : `${Math.round(g)} g`)
export const tempo = (m) => { const h = Math.floor(m / 60); return h ? `${h} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min` }
export const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`
export const data = (d) => (d ? new Date(d.length === 10 ? d + 'T12:00' : d).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '') : '')
export const mesNome = (m, curto) => new Date(m + '-15T12:00').toLocaleDateString('pt-BR', { month: curto ? 'short' : 'long' }).replace('.', '')
export const hojeISO = (d = new Date()) => { return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10) }
export const ETAPAS = {
  orcamento: { nome: 'Esperando o cliente', proxima: 'aceito', acao: 'Cliente aprovou' }, enviado: { nome: 'Em trânsito', proxima: 'entregue', acao: 'Chegou' },
  novo: { nome: 'Esperando resposta', proxima: 'aceito', acao: 'Aceitar' }, aceito: { nome: 'Na fila', proxima: 'imprimindo', acao: 'Começar a imprimir' },
  imprimindo: { nome: 'Imprimindo', proxima: 'pronto', acao: 'Ficou pronto' }, pronto: { nome: 'Pronto', proxima: 'entregue', acao: 'Entreguei' },
  entregue: { nome: 'Entregue' }, cancelado: { nome: 'Cancelado' },
}

// ---------- avisos e perguntas ----------
let mostrarAviso = () => {}
let mostrarPergunta = () => {}
export const aviso = (texto, erro) => mostrarAviso({ texto, erro, k: Date.now() })
export const perguntar = (titulo, texto, sim, perigo) => new Promise((ok) => mostrarPergunta({ titulo, texto, sim, perigo, ok }))
export function Avisos() {
  const [a, setA] = useState(null); const [p, setP] = useState(null)
  mostrarAviso = setA; mostrarPergunta = setP
  useEffect(() => { if (!a) return; const t = setTimeout(() => setA(null), a.erro ? 7000 : 3500); return () => clearTimeout(t) }, [a])
  const fim = (r) => { p.ok(r); setP(null) }
  return <>
    {p && <Folha titulo={p.titulo} fechar={() => fim(false)} estreita>
      <p>{p.texto}</p>
      <div className="acoes"><button className="b" onClick={() => fim(false)}>Voltar</button><button className={`b ${p.perigo ? 'perigo' : 'forte'}`} onClick={() => fim(true)}>{p.sim}</button></div>
    </Folha>}
    {/* popover: fica acima das janelas abertas */}
    {a && <div key={a.k} ref={(e) => { if (e?.showPopover && !e.matches(':popover-open')) e.showPopover() }} popover="manual" className={`aviso ${a.erro ? 'erro' : ''}`} role={a.erro ? 'alert' : 'status'}>{a.texto}</div>}
  </>
}
export function useAcao() {
  const [ocupado, setO] = useState(false)
  const rodar = async (fn, ok) => {
    if (ocupado) return
    setO(true)
    try { const r = await fn(); if (ok) aviso(ok); return r ?? true } catch (e) { aviso(e.message, true) } finally { setO(false) }
  }
  return [rodar, ocupado]
}

// ---------- janela ----------
export function Folha({ titulo, fechar, children, estreita, larga }) {
  const r = useRef(); const puxa = useRef(null); const saindo = useRef(false)
  useEffect(() => { const d = r.current; if (!d.open) d.showModal(); return () => d.close() }, [])
  const sair = () => {
    const d = r.current; if (saindo.current || !d) return; saindo.current = true; d.dataset.saindo = ''; d.style.transform = ''
    setTimeout(() => { fechar(); requestAnimationFrame(() => { saindo.current = false; if (r.current) delete r.current.dataset.saindo }) }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : matchMedia('(max-width: 760px)').matches ? 240 : 140)
  }
  // Enquanto o dedo está na tela a janela anda junto com ele. Ao soltar, decide pela distância ou pela velocidade.
  const pegar = (e) => { if (puxa.current || saindo.current || e.target.closest('button') || !matchMedia('(max-width: 760px)').matches) return; const y = new DOMMatrix(getComputedStyle(r.current).transform).m42; puxa.current = { id: e.pointerId, de: e.clientY - y, y, t: performance.now(), v: 0 }; e.currentTarget.setPointerCapture(e.pointerId); r.current.dataset.puxando = '' }
  const mover = (e) => { const p = puxa.current; if (p?.id !== e.pointerId) return; const y = e.clientY - p.de; const t = performance.now(); p.v = (y - p.y) / Math.max(t - p.t, 8); p.y = y; p.t = t; r.current.style.transform = `translateY(${y < 0 ? -(Math.sqrt(1 - y) - 1) : y}px)` }
  const soltar = (e) => {
    const p = puxa.current; if (p?.id !== e.pointerId) return; puxa.current = null; const d = r.current; delete d.dataset.puxando
    const v = e.type === 'pointercancel' || performance.now() - p.t > 50 ? 0 : p.v
    if (e.type !== 'pointercancel' && v > -0.11 && (v > 0.4 || p.y > d.offsetHeight * 0.4)) sair(); else d.style.transform = ''
  }
  return <dialog ref={r} className={`folha ${estreita ? 'estreita' : ''} ${larga ? 'larga' : ''}`} onCancel={(e) => { if (e.target !== r.current) return; e.preventDefault(); sair() }}>
    <header onPointerDown={pegar} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar}><h2>{titulo}</h2><button type="button" className="icone" aria-label="Fechar" onClick={sair}><X size={20} /></button></header>
    <div className="corpo">{children}</div>
  </dialog>
}

// ---------- formulário ----------
export function useForm(inicial) {
  const [f, setF] = useState(inicial)
  const mudar = (d) => setF((a) => ({ ...a, ...(typeof d === 'function' ? d(a) : d) }))
  return [f, mudar, (k) => ({ value: f[k] ?? '', onChange: (e) => mudar({ [k]: e.target.value }) })]
}
export function Campo({ nome, dica, children, largo }) {
  return <label className={`campo ${largo ? 'largo' : ''}`}><span>{nome}</span>{children}{dica && <small>{dica}</small>}</label>
}
export function Dinheiro({ valor, mudar, ...p }) {
  const formatar = (v) => (v ? (v / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '')
  const [t, setT] = useState(formatar(valor)); const meu = useRef(valor)
  useEffect(() => { if (valor !== meu.current) { meu.current = valor; setT(formatar(valor)) } }, [valor])
  const ler = (s) => { const l = s.replace(/[^\d.,]/g, ''); return Math.round((Number(l.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(l) ? l.replace(/\./g, '').replace(',', '.') : l) || 0) * 100) }
  return <div className="dinheiro"><i>R$</i><input inputMode="decimal" placeholder="0,00" {...p} value={t} onChange={(e) => { setT(e.target.value); meu.current = ler(e.target.value); mudar(meu.current) }} onBlur={() => setT(formatar(meu.current))} /></div>
}
export function Tempo({ minutos, mudar }) {
  return <div className="tempo">
    <input aria-label="Horas" type="number" min="0" value={Math.floor(minutos / 60) || ''} placeholder="0" onChange={(e) => mudar(Number(e.target.value) * 60 + (minutos % 60))} /><i>h</i>
    <input aria-label="Minutos" type="number" min="0" max="59" value={minutos % 60 || ''} placeholder="0" onChange={(e) => mudar(Math.floor(minutos / 60) * 60 + Math.min(59, Number(e.target.value)))} /><i>min</i>
  </div>
}
export function Chave({ ligada, mudar, children }) {
  return <label className="chave"><input type="checkbox" role="switch" checked={!!ligada} onChange={(e) => mudar(e.target.checked)} /><i aria-hidden /><span>{children}</span></label>
}
/** As garras do logo. As duas cores vêm do CSS. */
export const Garra = ({ className = '' }) => <svg className={`garra ${className}`} viewBox="0 0 100 100" aria-hidden><path d={GARRA} /><path className="miolo" d={MIOLO} /></svg>
/** Peça sem foto: o rolo do filamento que ela usa. */
export const Camadas = ({ p }) => <span className="camadas" aria-hidden><Rolo f={p.cores?.[0]} hex={p.cores?.[0]?.hex || '#7d828d'} tamanho={92} /></span>
export const Fios = ({ cores }) => cores?.length > 0 && <span className="fios">{cores.map((x, i) => <i key={i} style={{ background: pintura(x) }} title={x.cor} />)}</span>

export function Filtros({ opcoes, valor, mudar, rotulo }) {
  return <div className="filtros" role="group" aria-label={rotulo}>{opcoes.map(([v, n, q]) => <button type="button" key={v} aria-pressed={v === valor} onClick={() => mudar(v)}>{n}{q > 0 && <b>{q}</b>}</button>)}</div>
}
/** Com `logo`, guarda em PNG para manter o fundo transparente. */
export function Foto({ foto, mudar, logo, vazio = 'Tirar ou escolher uma foto' }) {
  const [rodar, ocupado] = useAcao()
  const escolher = (e) => { const a = e.target.files[0]; e.target.value = ''; if (a) rodar(async () => { mudar((await chamar('POST', 'fotos', { base64: logo ? reduzir(await abrirFoto(a), 640, undefined, true).toDataURL('image/png') : reduzir(await abrirFoto(a), 1400).toDataURL('image/jpeg', 0.85) })).foto) }) }
  return <label className={`foto ${foto ? 'tem' : ''} ${logo ? 'logo' : ''}`}>
    {foto && <img src={fotoUrl(foto)} alt="Foto escolhida" />}
    <span>{ocupado ? 'Enviando…' : foto ? (logo ? 'Trocar imagem' : 'Trocar foto') : vazio}</span>
    <input type="file" accept="image/*" onChange={escolher} />
  </label>
}

/** Insumos que cada peça gasta: embalagem, tinta, argola. */
export function Insumos({ lista, mudar, ir }) {
  const { dados: l } = useDados('insumos'); if (!l) return null
  if (!l.length) return <p className="nota">Nenhum insumo cadastrado. {ir && <button type="button" className="liga" onClick={() => ir('filamentos', { aba: 'insumos' })}>Cadastrar insumos</button>}</p>
  const troca = (i, d) => mudar(lista.map((m, j) => (j === i ? { ...m, ...d } : m)))
  return <div className="materiais">{lista.map((m, i) => { const x = l.find((y) => y.id === Number(m.insumo_id)); return <div key={i}><select aria-label="Insumo" value={m.insumo_id} onChange={(e) => troca(i, { insumo_id: Number(e.target.value) })}>{!x && <option value={m.insumo_id}>Insumo tirado da lista</option>}{l.map((y) => <option key={y.id} value={y.id}>{y.nome}</option>)}</select><input aria-label="Quantidade por peça" type="number" min="0" step="any" placeholder="0" value={m.quantidade || ''} onChange={(e) => troca(i, { quantidade: Number(e.target.value) })} /><span>{x?.unidade}</span><button type="button" className="icone" aria-label="Tirar insumo" onClick={() => mudar(lista.filter((_, j) => j !== i))}><Trash2 size={17} /></button></div> })}<button type="button" className="liga" onClick={() => mudar([...lista, { insumo_id: l[0].id, quantidade: 1 }])}>{lista.length ? 'Adicionar outro' : 'Escolher insumo'}</button></div>
}

// ---------- peças da casa ----------
/** Um rolo visto de frente. A largura da cor mostra quanto filamento ainda tem. */
export function Rolo({ f, hex = f?.hex, cheio = 1, tamanho = 96 }) {
  // Degradê muda de dentro para fora, como o fio enrolado. Cores lado a lado viram voltas alternadas.
  const varias = f?.efeito && f.cores?.length > 1 ? f.cores : null; const pares = varias?.flatMap((c, i) => (f.efeito === 'degrade' ? [[i / (varias.length - 1), c]] : [[i / varias.length, c], [(i + 1) / varias.length, c]]))
  const r0 = 17; const r = Math.sqrt(r0 ** 2 + Math.max(0, Math.min(1, cheio)) * (43 ** 2 - r0 ** 2)); const id = useId()
  return <svg className="rolo" width={tamanho} height={tamanho} viewBox="0 0 100 100" role="img" aria-label={`Rolo com ${Math.round(Math.min(1, cheio) * 100)}% do filamento`}>
    <circle cx="50" cy="50" r="48" fill="#d3cdc9" stroke="#8d8582" />
    {[0, 60, 120, 180, 240, 300].map((a) => <circle key={a} cx={50 + 31 * Math.cos((a * Math.PI) / 180)} cy={50 + 31 * Math.sin((a * Math.PI) / 180)} r="8" style={{ fill: 'var(--folha)' }} stroke="#8d8582" />)}
    {cheio > 0 && <g>{varias && <defs>{f.efeito === 'degrade' ? <radialGradient id={`${id}g`} gradientUnits="userSpaceOnUse" cx="50" cy="50" r="43" fx="50" fy="50" fr="17">{pares.map(([o, c], i) => <stop key={i} offset={o} stopColor={c} />)}</radialGradient> : <radialGradient id={`${id}g`} gradientUnits="userSpaceOnUse" cx="50" cy="50" r={varias.length * 3} spreadMethod="repeat">{pares.map(([o, c], i) => <stop key={i} offset={o} stopColor={c} />)}</radialGradient>}</defs>}<circle cx="50" cy="50" r={r} fill={varias ? `url(#${id}g)` : hex} stroke="#000" strokeOpacity=".35" />
      <defs><clipPath id={id}><circle cx="50" cy="50" r={r} /></clipPath></defs>
      <g clipPath={`url(#${id})`} fill="none" strokeWidth="1">{[20, 23, 26, 29, 32, 35, 38, 41].map((x, i) => <circle key={x} cx="50" cy="50" r={x} stroke={i % 2 ? '#fff' : '#000'} strokeOpacity=".16" />)}</g></g>}
    <circle cx="50" cy="50" r="16" fill="#e4dfdb" stroke="#8d8582" /><circle cx="50" cy="50" r="8" style={{ fill: 'var(--folha)' }} />
  </svg>
}
/** Uma cor ou várias no mesmo fio. */
export function CoresDoFio({ v, mudar }) {
  const l = v.cores?.length > 1 ? v.cores : [v.hex || '#1b1b1d', '#1f5fbf']; const por = (cores) => mudar({ cores, hex: cores[0] })
  return <div className="campo largo"><span>Cores do fio</span>
    <Filtros rotulo="Cores do fio" valor={v.efeito || ''} mudar={(e) => mudar(e ? { efeito: e, cores: l, hex: l[0] } : { efeito: '' })} opcoes={[['', 'Uma cor'], ['degrade', 'Muda ao longo do rolo'], ['paralelo', 'Duas ou três cores juntas']]} />
    {v.efeito ? <div className="tintas">{l.map((h, i) => <span key={i}><input type="color" aria-label={`Cor ${i + 1}`} value={h} onChange={(e) => por(l.map((x, j) => (j === i ? e.target.value : x)))} />{l.length > 2 && <button type="button" aria-label={`Tirar cor ${i + 1}`} onClick={() => por(l.filter((_, j) => j !== i))}><X size={14} /></button>}</span>)}
      {l.length < 8 && <button type="button" className="b" onClick={() => por([...l, '#c8202b'])}>Outra cor</button>}
      <select aria-label="Combinação pronta" value="" onChange={(e) => { const m = MISTURAS[e.target.value]; mudar({ efeito: m[2], cores: m[1], hex: m[1][0], cor: m[0] }) }}><option value="">Combinação pronta</option>{MISTURAS.map((m, i) => <option key={m[0]} value={i}>{m[0]}</option>)}</select></div>
      : <input type="color" aria-label="Cor na prateleira" value={v.hex} onChange={(e) => mudar({ hex: e.target.value })} />}</div>
}
export const Etapa = ({ e }) => <span className={`etapa ${e}`}>{ETAPAS[e].nome}</span>
export function Estrelas({ n, mudar }) {
  return <span className="estrelas" role={mudar ? 'group' : 'img'} aria-label={`${n} de 5 estrelas`}>{[1, 2, 3, 4, 5].map((i) => {
    const s = <Star size={mudar ? 30 : 16} fill={i <= n ? '#ffb02e' : 'none'} stroke={i <= n ? '#ffb02e' : '#857c82'} />
    return mudar ? <button type="button" key={i} aria-label={plural(i, 'estrela', 'estrelas')} onClick={() => mudar(i)}>{s}</button> : <span key={i}>{s}</span>
  })}</span>
}
export const Vazio = ({ titulo, children, acao }) => <div className="vazio"><h3>{titulo}</h3>{children && <p>{children}</p>}{acao}</div>
export function Espera({ erro, recarregar }) {
  return erro ? <Vazio titulo="Não deu para carregar" acao={<button className="b" onClick={recarregar}>Tentar de novo</button>}>{erro}</Vazio> : <p className="carregando" role="status">Carregando…</p>
}
