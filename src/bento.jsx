// Peças do painel: cartão, selo, barra, anel, gráfico de linha, desenho e menu. Ver DESIGN.md.
import { createContext, useContext, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { DESENHOS } from './lib/desenhos.js'
import { fotoUrl } from './conexao.js'
import { Folha } from './ui.jsx'

export const juntar = (...l) => l.filter(Boolean).map((t, i) => <span key={i}>{i > 0 && <i className="ponto" aria-hidden> • </i>}{t}</span>)
export function Cartao({ titulo, acao, children, className = '', ...p }) {
  return <section className={`cartao ${className}`} {...p}>{(titulo || acao) && <header>{titulo && <h2>{titulo}</h2>}{acao}</header>}{children}</section>
}
/** Tons: azul, ciano, ambar, verde, vermelho, roxo ou nenhum (cinza). */
export const Selo = ({ tom = '', children, ...p }) => <span className={`selo ${tom}`} {...p}>{children}</span>
export const Progresso = ({ v, rotulo, max = 100 }) => <div className="progresso" role="progressbar" aria-label={rotulo} aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={max}><i style={{ transform: `scaleX(${Math.max(0, Math.min(1, v / max))})` }} /></div>
export const Desenho = ({ nome, className = '' }) => { const d = DESENHOS[nome]; return <svg className={`desenho ${className}`} viewBox={d.v} aria-hidden>{d.f.map(([k, p], i) => <path key={i} className={`${k}${p.endsWith('z') ? '' : ' aberta'}`} d={p} />)}</svg> }
/** Foto, ou o desenho em linha quando ainda não tem. */
export const Imagem = ({ foto, desenho = 'peca', children, className = '' }) => <div className={`imagem ${className}`}>{foto ? <img src={fotoUrl(foto)} alt="" loading="lazy" /> : <Desenho nome={desenho} />}{children}</div>

export function Anel({ v, cor, tamanho = 58, grossura = 8, children, rotulo }) {
  const r = 50 - grossura / 2; const c = 2 * Math.PI * r; const x = Math.max(0, Math.min(1, v || 0))
  return <span className="anel" style={{ width: tamanho, height: tamanho }}><svg viewBox="0 0 100 100" role="img" aria-label={rotulo}><circle className="trilho" cx="50" cy="50" r={r} strokeWidth={grossura} />
    {x > 0 && <circle cx="50" cy="50" r={r} strokeWidth={grossura} style={{ stroke: cor || 'var(--gema)' }} strokeDasharray={`${c * x} ${c}`} transform="rotate(-90 50 50)" />}{x > 0 && cor && <><circle className="borda" cx="50" cy="50" r={49.4} /><circle className="borda" cx="50" cy="50" r={50.6 - grossura} /></>}</svg>{children && <span>{children}</span>}</span>
}

/** Linha com um ponto por mês. `ler` escreve o valor. Sem dados, fica a linha de base e o aviso. */
export function Linha({ pontos, ler, rotulo, vazio }) {
  const [f, setF] = useState(null); const id = useId(); const L = 260; const A = 132; const sem = pontos.every((p) => !p.v); const vs = pontos.map((p) => p.v); const max = Math.max(...vs, 0) || 1; const min = Math.min(...vs, 0)
  const x = (i) => 10 + (i * (L - 20)) / Math.max(1, pontos.length - 1); const y = (v) => (sem ? 66 : 14 + ((max - v) / (max - min)) * 96); const traco = pontos.map((p, i) => `${i ? 'L' : 'M'}${x(i)} ${y(p.v)}`).join(''); const p = f != null && pontos[f]
  return <figure className="linha-g" onMouseLeave={() => setF(null)}><svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label={rotulo}>
    <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={sem ? 'var(--tinta2)' : 'var(--gema)'} stopOpacity=".28" /><stop offset="1" stopColor={sem ? 'var(--tinta2)' : 'var(--gema)'} stopOpacity="0" /></linearGradient></defs>
    {[14, 38, 62, 86, 110].map((g) => <line key={g} x1="4" x2={L - 4} y1={g} y2={g} className="grade-g" />)}
    <path d={`${traco}L${x(pontos.length - 1)} ${sem ? 122 : y(min)}L${x(0)} ${sem ? 122 : y(min)}z`} fill={`url(#${id})`} /><path d={traco} className={`traco ${sem ? 'apagado' : ''}`} />
    {pontos.map((q, i) => <circle key={i} cx={x(i)} cy={y(q.v)} r={f === i ? 5 : 3.2} className={`no ${sem ? 'apagado' : ''}`} />)}
    {!sem && pontos.map((q, i) => <rect key={i} x={x(i) - 22} y="0" width="44" height={A} fill="transparent" tabIndex={0} aria-label={`${q.nome}: ${ler(q.v)}`} onMouseEnter={() => setF(i)} onFocus={() => setF(i)} onBlur={() => setF(null)} onClick={() => setF(i)} />)}</svg>
    <ol aria-hidden>{pontos.map((q, i) => <li key={i}>{q.curto}</li>)}</ol>{!sem && <small className="faixa-g"><span>maior {ler(Math.max(...vs))}</span><span>menor {ler(Math.min(...vs))}</span></small>}{sem && <p>{vazio}</p>}
    {p && <div className="dicag" role="status" style={{ left: `${(x(f) / L) * 100}%`, transform: `translateX(-${(x(f) / L) * 100}%)` }}><strong>{ler(p.v)}</strong><span>{p.nome}</span>{p.mais && <span>{p.mais}</span>}</div>}</figure>
}
/** Tendência sem eixo: só acompanha um número que já está escrito ao lado. */
export function Faisca({ l, cor = 'var(--ciano)' }) {
  const id = useId(); if (l.length < 2) return null; const max = Math.max(...l); const min = Math.min(...l); const pt = l.map((v, i) => `${(i / (l.length - 1)) * 116 + 2} ${max === min ? 20 : 4 + ((max - v) / (max - min)) * 32}`)
  return <svg className="faisca" viewBox="0 0 120 40" aria-hidden><defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" style={{ stopColor: cor }} stopOpacity=".3" /><stop offset="1" style={{ stopColor: cor }} stopOpacity="0" /></linearGradient></defs><path d={`M${pt.join('L')}L118 40L2 40z`} fill={`url(#${id})`} /><path d={`M${pt.join('L')}`} fill="none" style={{ stroke: cor }} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" /></svg>
}

/** Botão que abre uma lista. Fecha com Esc, clique fora ou escolha. */
export function Menu({ botao, rotulo, className = '', children, lado = 'dir' }) {
  const [a, setA] = useState(false); const r = useRef()
  useEffect(() => { if (!a) return; const fora = (e) => { if (!r.current?.contains(e.target)) setA(false) }; const esc = (e) => { if (e.key === 'Escape') { setA(false); r.current?.querySelector('button')?.focus() } }; document.addEventListener('pointerdown', fora); document.addEventListener('keydown', esc); return () => { document.removeEventListener('pointerdown', fora); document.removeEventListener('keydown', esc) } }, [a])
  return <div className={`menuzinho ${className}`} ref={r}><button type="button" aria-label={rotulo} aria-expanded={a} title={rotulo} onClick={() => setA(!a)}>{botao}</button>{a && <div className={`lista-m ${lado}`} onClick={(e) => e.target.closest('button') && setA(false)}>{children}</div>}</div>
}

// O título de cada tela sobe para a barra de cima no PC. No celular fica junto do conteúdo.
export const Topo = createContext(null)
export function Cabeca({ titulo, sub, children, celular = true }) {
  const alvo = useContext(Topo); const c = <header className={`cabeca ${celular ? '' : 'so-pc'}`}><div><h1>{titulo}</h1>{sub && <p>{sub}</p>}</div>{children && <div className="acoes">{children}</div>}</header>
  return alvo ? createPortal(c, alvo) : c
}
export function Opcoes({ titulo, fechar, children }) { return <Folha titulo={titulo} fechar={fechar} estreita>{children}</Folha> }
export const Esqueleto = ({ n = 3 }) => <div className="esqueleto" role="status" aria-label="Carregando">{Array.from({ length: n }, (_, i) => <i key={i} />)}</div>
