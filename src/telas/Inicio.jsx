import { useState } from 'react'
import { ChevronRight, CircleCheck, Plus, TriangleAlert } from 'lucide-react'
import { useDados } from '../conexao.js'
import { Anel, Cabeca, Cartao, Desenho, Esqueleto, Linha, Progresso, Selo, juntar } from '../bento.jsx'
import { Etapa, Espera, data, hojeISO, mesNome, peso, plural, reais } from '../ui.jsx'

const eixo = (v) => { const r = v / 100; return Math.abs(r) >= 1000 ? `${(r / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : Math.round(r).toLocaleString('pt-BR') }
/** Recebido e lucro, mês a mês, em reais. */
export function Meses({ meses }) {
  const [foco, setF] = useState(null)
  if (!meses.some((m) => m.recebido || m.lucro)) return <figure className="grafico"><h3>Recebido e lucro por mês</h3><p className="nota">Sem movimento nos últimos {meses.length} meses. As barras aparecem quando entrar o primeiro pagamento.</p></figure>
  const L = 560; const E = 62; const A = 210; const base = 170; const topo = 14
  const max = Math.max(1, ...meses.flatMap((m) => [m.recebido, m.lucro])); const min = Math.min(0, ...meses.map((m) => Math.min(m.lucro, m.recebido)))
  const y = (v) => topo + ((max - v) / (max - min)) * (base - topo); const passo = (L - E) / meses.length; const px = (i) => E + i * passo; const larg = 22
  const barra = (x, v, cor) => {
    const h = Math.abs(y(v) - y(0)); if (h < 0.5) return null
    const r = Math.min(4, h); const t = y(v); const b = y(0)
    return <path fill={cor} d={v >= 0 ? `M${x} ${b}V${t + r}q0-${r} ${r}-${r}h${larg - 2 * r}q${r} 0 ${r} ${r}V${b}z` : `M${x} ${b}V${t - r}q0 ${r} ${r} ${r}h${larg - 2 * r}q${r} 0 ${r}-${r}V${b}z`} />
  }
  const m = foco != null && meses[foco]
  return <figure className="grafico">
    <figcaption><span><i style={{ background: '#1f9bb8' }} />Recebido</span><span><i style={{ background: '#d9730d' }} />Lucro</span></figcaption>
    <div onMouseLeave={() => setF(null)}>
      <svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label="Recebido e lucro nos últimos seis meses">
        {[max, max / 2, 0, ...(min < -max / 6 ? [min] : [])].map((v) => <g key={v}><line x1={E} x2={L} y1={y(v)} y2={y(v)} style={{ stroke: 'var(--linha)' }} /><text x={E - 8} y={y(v) + 4} textAnchor="end" className="eixo">{max < 1000 && v ? reais(v).replace('R$', '').trim() : eixo(v)}</text></g>)}
        <line x1={E} x2={L} y1={y(0)} y2={y(0)} style={{ stroke: 'var(--borda)' }} />
        {meses.map((x, i) => <g key={x.mes} opacity={foco == null || foco === i ? 1 : 0.45}>
          {barra(px(i) + passo / 2 - larg - 1, x.recebido, '#1f9bb8')}{barra(px(i) + passo / 2 + 1, x.lucro, '#d9730d')}
          <text x={px(i) + passo / 2} y={A - 14} textAnchor="middle" className="mes">{mesNome(x.mes, true)}</text>
          <rect x={px(i)} y="0" width={passo} height={A} fill="transparent" tabIndex={0} aria-label={`${mesNome(x.mes)}: recebido ${reais(x.recebido)}, lucro ${reais(x.lucro)}`} onMouseEnter={() => setF(i)} onFocus={() => setF(i)} onBlur={() => setF(null)} onClick={() => setF(i)} />
        </g>)}
      </svg>
      {m && <div className="dicag" style={{ left: `${((px(foco) + passo / 2) / L) * 100}%`, transform: `translateX(-${((px(foco) + passo / 2) / L) * 100}%)` }}><strong>{mesNome(m.mes)}</strong><span>Recebido {reais(m.recebido)}</span><span>Lucro {reais(m.lucro)}</span></div>}
    </div>
    <details><summary>Ver em tabela</summary><table><thead><tr><th>Mês</th><th>Recebido</th><th>Lucro</th></tr></thead><tbody>{meses.map((x) => <tr key={x.mes}><td>{mesNome(x.mes)}</td><td>{reais(x.recebido)}</td><td>{reais(x.lucro)}</td></tr>)}</tbody></table></details>
  </figure>
}

const nomeItens = (p) => p.itens.map((i) => `${i.quantidade > 1 ? i.quantidade + 'x ' : ''}${i.nome}`).join(', ')
const PASSOS = [['filamentos', 'Cadastre seus filamentos', 'leitor', 'Ler rolos'], ['projeto', 'Coloque um projeto na loja', 'projetos', 'Criar'], ['custos', 'Confira contatos e custos', 'ajustes', 'Conferir'], ['iphone', 'Conecte seu iPhone', 'conta', 'Conectar']]

function Porta({ nome, linha, selo, acao, desenho, abrir, alerta }) {
  return <section className="porta-b"><div className="luz" aria-hidden /><Desenho nome={desenho} />{alerta}<div className="texto"><h2>{nome}</h2><p>{linha}</p><Selo>{selo}</Selo></div><button className="b" onClick={abrir}>{acao}</button></section>
}
function Comecar({ passos, ir }) {
  const n = PASSOS.filter(([k]) => passos[k]).length; if (n === PASSOS.length) return null
  return <Cartao titulo="Por onde começar" acao={<small>{n}/{PASSOS.length} Concluído</small>} className="comecar"><Progresso v={n} max={PASSOS.length} rotulo="Primeiros passos concluídos" />
    <ul>{PASSOS.map(([k, t, tela, acao]) => <li key={k}><button onClick={() => ir(tela)}>{passos[k] ? <CircleCheck size={17} className="feito" /> : <i className="bola" />}<span><strong>{t}</strong><small>{passos[k] ? 'Concluído' : <>Ação: <b>{acao}</b></>}</small></span></button></li>)}</ul></Cartao>
}

export function Inicio({ eu, ir, pulso, estado }) {
  const { dados: d, erro, recarregar } = useDados('painel'); const dono = eu.papel === 'dono'
  const titulo = <Cabeca titulo={`Olá, ${eu.nome.split(' ')[0]}! — ${/^oficina/i.test(estado.empresa) ? '' : 'Oficina '}${estado.empresa}`}><button className="b forte" onClick={() => ir('projetos', { criar: true })}><Plus size={17} />Novo projeto</button></Cabeca>
  if (!d) return <>{titulo}{erro ? <Espera erro={erro} recarregar={recarregar} /> : <Esqueleto n={dono ? 6 : 3} />}</>
  const novos = d.pedidos.filter((p) => p.estado === 'novo'); const baixos = d.filamentos.filter((f) => f.baixo); const atrasados = d.pedidos.filter((p) => p.entrega && p.entrega < hojeISO() && p.estado !== 'pronto')
  const frases = [novos.length && [`${plural(novos.length, 'pedido', 'pedidos')} para responder`, 'pedidos', novos.length === 1 ? { id: novos[0].id } : { filtro: 'novo' }], atrasados.length && [plural(atrasados.length, 'entrega atrasada', 'entregas atrasadas'), 'pedidos', atrasados.length === 1 ? { id: atrasados[0].id } : { filtro: 'atrasado' }], pulso.tickets > 0 && [plural(pulso.tickets, 'mensagem de cliente', 'mensagens de clientes'), 'tickets'], baixos.length && [`${plural(baixos.length, 'filamento', 'filamentos')} acabando`, 'filamentos', { mat: '!' }], d.falhas > 0 && [`${plural(d.falhas, 'falha', 'falhas')} neste mês`, 'financas', { aba: 'falhas' }]].filter(Boolean)
  const mes = d.meses?.at(-1); const passado = d.meses?.at(-2); const cheio = d.filamentos.reduce((s, f) => s + (f.fechados + (f.aberto_g > 0 ? 1 : 0)) * f.peso_rolo, 0); const gasto = d.uso.usado_g + d.uso.perdido_g; const a = pulso.alertas?.[0]
  const veio = pulso.versao != null; const parado = mes && !mes.recebido && !mes.lucro
  return <div className="bento">{titulo}
    {dono && <div className="b2 portas-b">
      <Porta nome="Impressão 3D" desenho="impressora" selo="Gerenciar oficina" acao="Acessar painel" abrir={() => ir('impressoras', { area: 'impressao' })} linha={veio ? juntar(plural(pulso.ativas, 'impressora em atividade', 'impressoras em atividade'), plural(pulso.pendentes, 'pedido pendente', 'pedidos pendentes')) : 'Conferindo…'} />
      <Porta nome="Criador de Conteúdo" desenho="camera" selo="Mídia e redes" acao="Acessar estúdio" abrir={() => ir('c_hoje')} linha={veio ? juntar(plural(pulso.editando, 'vídeo em produção', 'vídeos em produção'), plural(pulso.canais, 'canal conectado', 'canais conectados')) : 'Conferindo…'}
        alerta={a && <button className="alerta" onClick={() => ir('impressoras', { area: 'impressao' })}><TriangleAlert size={15} /><span>{a.texto}</span><b>Ver detalhes</b></button>} /></div>}
    {!dono && pulso.alertas?.map((x) => <button key={x.texto} className="alerta" onClick={() => ir('impressoras')}><TriangleAlert size={15} /><span>{x.texto}</span><b>Ver detalhes</b></button>)}
    {frases.length > 0 && <ul className="lembretes" aria-label="Esperando você">{frases.map(([t, k, x]) => <li key={t}><button onClick={() => ir(k, x)}>{t}<ChevronRight size={15} /></button></li>)}</ul>}
    {dono && <Comecar passos={d.passos} ir={ir} />}
    <div className={dono ? 'b4' : 'b2'}>
      {mes && <Cartao titulo={`Lucro de ${mesNome(mes.mes)}`} className="lucro-b"><strong className={`numerao ${mes.lucro < 0 ? 'neg' : ''}`}>{reais(mes.lucro)}</strong><p>{parado ? 'Nenhum faturamento registrado' : passado.recebido > 0 || passado.lucro ? `${mes.lucro >= passado.lucro ? `${reais(mes.lucro - passado.lucro)} a mais` : `${reais(passado.lucro - mes.lucro)} a menos`} que em ${mesNome(passado.mes)}` : `${reais(mes.recebido)} recebidos no mês`}</p>
        <dl><div><dt>Recebido:</dt><dd>{reais(mes.recebido)}</dd></div>{mes.taxas > 0 && <div><dt>Taxas:</dt><dd>{reais(mes.taxas)}</dd></div>}<div><dt>Custos:</dt><dd>{reais(mes.producao + mes.despesas)}</dd></div><div><dt>Perdas:</dt><dd>{reais(mes.perdas)}</dd></div>{d.a_receber > 0 && <div><dt>A receber:</dt><dd><button className="liga" onClick={() => ir('financas')}>{reais(d.a_receber)}</button></dd></div>}</dl></Cartao>}
      {d.meses && <Cartao titulo="Evolução Financeira"><Linha rotulo="Lucro nos últimos seis meses" vazio="Aguardando novos dados" ler={reais} pontos={d.meses.map((m) => ({ v: m.lucro, nome: mesNome(m.mes), curto: mesNome(m.mes, true).replace(/^./, (c) => c.toUpperCase()), mais: `Recebido ${reais(m.recebido)}` }))} /></Cartao>}
      <Cartao titulo="Na oficina agora" acao={d.pedidos.length > 0 && <button className="liga" onClick={() => ir('pedidos')}>Todos</button>} className="agora">
        {d.pedidos.length ? <ul className="mini-l">{d.pedidos.slice(0, 3).map((p) => <li key={p.id}><button onClick={() => ir('pedidos', { id: p.id })}><span className="cresce"><strong>{nomeItens(p)}</strong><small>{p.cliente}{p.entrega && `, até ${data(p.entrega)}`}</small></span><Etapa e={p.estado} /></button></li>)}</ul>
          : <div className="vazio-b"><Desenho nome="mesa" className="apagado" /><Selo>Sem pedidos em andamento</Selo></div>}<button className={`b ${d.pedidos.length ? '' : 'forte'}`} onClick={() => ir('pedidos', { criar: true })}><Plus size={17} />Novo pedido</button></Cartao>
      <Cartao titulo="Filamento & Estoque" className="fio-b" acao={<button className="icone" aria-label="Abrir estoque" onClick={() => ir('filamentos')}><ChevronRight size={18} /></button>}><Anel v={cheio ? d.estoque.gramas / cheio : 0} tamanho={104} grossura={9} rotulo={`${peso(d.estoque.gramas)} disponíveis`}><strong>{peso(d.estoque.gramas)}</strong><small>Disponível</small></Anel>
        <dl><div><dd>{d.estoque.fechados}</dd><dt>Rolos fechados</dt></div><div><dd>{d.estoque.abertos}</dd><dt>Cores abertas</dt></div></dl></Cartao></div>
    {(baixos.length > 0 || d.insumos.length > 0 || d.melhores?.length > 0 || gasto > 0) && <div className="b3">
      {(baixos.length > 0 || d.insumos.length > 0) && <Cartao titulo="Hora de comprar"><ul className="mini-l">{baixos.slice(0, 5).map((f) => <li key={f.id}><button onClick={() => ir('filamentos', { id: f.id })}><Anel v={f.aberto_g / f.peso_rolo} cor={f.hex} tamanho={30} grossura={16} /><span className="cresce"><strong>{f.material} {f.cor}</strong><small>{peso(f.total_g)}{f.dias != null && `, dura uns ${plural(f.dias, 'dia', 'dias')}`}</small></span></button></li>)}{d.insumos.map((i) => <li key={`i${i.id}`}><button onClick={() => ir('filamentos', { aba: 'insumos' })}><span className="cresce"><strong>{i.nome}</strong><small>{i.quantidade.toLocaleString('pt-BR')} {i.unidade}</small></span></button></li>)}</ul></Cartao>}
      {d.melhores?.length > 0 && <Cartao titulo="O que mais rende"><ol className="melhores">{d.melhores.map((m, i) => <li key={i}><span>{m.nome}</span><small>{plural(m.vendidos, 'vendido', 'vendidos')}</small><strong>{reais(m.total)}</strong></li>)}</ol></Cartao>}
      <Cartao titulo="Filamento em 30 dias"><ul className="itens"><li><span>Usado</span><strong>{peso(d.uso.usado_g)}</strong></li><li><span>Perdido em falhas</span><strong>{peso(d.uso.perdido_g)}{gasto > 0 && d.uso.perdido_g > 0 && `, ${Math.round((d.uso.perdido_g / gasto) * 100)}%`}</strong></li>{d.estoque.valor != null && <li><span>Valor parado na prateleira</span><strong>{reais(d.estoque.valor)}</strong></li>}</ul></Cartao></div>}
  </div>
}
