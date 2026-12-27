import { useEffect, useRef, useState } from 'react'
import { Minus, Plus, ScanBarcode, Star, Trash2 } from 'lucide-react'
import { chamar, fotoUrl, useDados } from '../conexao.js'
import { Cabeca } from '../bento.jsx'
import { Camadas, Campo, Dinheiro, Espera, Folha, Vazio, aviso, perguntar, plural, reais, useAcao, useForm } from '../ui.jsx'

const FORMAS = [['pix', 'Pix'], ['cartao', 'Cartão'], ['dinheiro', 'Dinheiro'], ['cheque', 'Cheque']]
const hora = (d) => new Date(d).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
const quando = (d) => new Date(d).toLocaleString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace('.', '')

function Abrir({ recarregar }) {
  const [f, mudar] = useForm({ fundo: 0 }); const [rodar, ocupado] = useAcao()
  return <div className="porta dentro"><h1>Caixa fechado</h1><p>Conte o dinheiro que já está na gaveta para dar troco.</p><form onSubmit={(e) => { e.preventDefault(); rodar(async () => { await chamar('POST', 'caixa/abrir', f); recarregar() }, 'Caixa aberto') }}><Campo nome="Dinheiro na gaveta"><Dinheiro autoFocus valor={f.fundo} mudar={(v) => mudar({ fundo: v })} /></Campo><button className="b forte" disabled={ocupado}>Abrir caixa</button></form></div>
}
function Gaveta({ tipo, fechar }) {
  const [f, mudar, c] = useForm({ tipo, valor: 0, motivo: '' }); const [rodar, ocupado] = useAcao(); const s = tipo === 'sangria'
  return <Folha titulo={s ? 'Sangria' : 'Suprimento'} fechar={fechar} estreita><form className="pilha" onSubmit={(e) => { e.preventDefault(); rodar(async () => { await chamar('POST', 'caixa/gaveta', f); fechar() }, 'Anotado') }}><p>{s ? 'Dinheiro que sai da gaveta, como o que vai para o cofre.' : 'Dinheiro que entra na gaveta, como moedas para troco.'}</p><Campo nome="Valor"><Dinheiro autoFocus required valor={f.valor} mudar={(v) => mudar({ valor: v })} /></Campo><Campo nome="Motivo"><input {...c('motivo')} /></Campo><button className="b forte" disabled={ocupado}>{s ? 'Retirar' : 'Colocar'}</button></form></Folha>
}
function Fechar({ fechar, recarregar }) {
  const [f, mudar] = useForm({}); const [notas, setN] = useState(''); const [rodar, ocupado] = useAcao()
  return <Folha titulo="Fechar caixa" fechar={fechar} estreita><form className="pilha" onSubmit={(e) => { e.preventDefault(); rodar(async () => { await chamar('POST', 'caixa/fechar', { contado: f, notas }); fechar(); recarregar() }, 'Caixa fechado') }}><p>Conte tudo e anote o que encontrou. O gestor compara depois.</p>{FORMAS.map(([k, n]) => <Campo key={k} nome={k === 'dinheiro' ? 'Dinheiro na gaveta, com o fundo de troco' : k === 'pix' ? 'Pix recebido' : k === 'cartao' ? 'Total da maquininha' : n}><Dinheiro valor={f[k] || 0} mudar={(v) => mudar({ [k]: v })} /></Campo>)}<Campo nome="Observação"><textarea rows={2} value={notas} onChange={(e) => setN(e.target.value)} /></Campo><button className="b forte" disabled={ocupado}>Fechar turno</button></form></Folha>
}

export function Caixa({ balcao, topo, ir }) {
  const { dados: d, erro, recarregar } = useDados('caixa'); const [itens, setI] = useState([]); const [desconto, setD] = useState(0); const [pagos, setP] = useState([]); const [busca, setB] = useState(''); const [sub, setS] = useState(null); const [avulso, mudarA] = useForm({ nome: '', preco: 0 }); const [ultima, setU] = useState(null)
  const [rodar, ocupado] = useAcao(); const leitor = useRef(); const chave = useRef(null)
  const foco = () => { if (window.matchMedia('(pointer: fine)').matches) leitor.current?.focus() }
  if (!d) return <Espera erro={erro} recarregar={recarregar} />
  if (!d.turno) return <>{topo}<Abrir recarregar={recarregar} /></>
  if (!d.turno.meu) return <>{topo}<div className="porta dentro"><h1>Caixa ocupado</h1><p>{d.turno.operador} abriu o caixa às {hora(d.turno.aberto)}. Só essa pessoa ou o gestor pode fechar.</p></div></>

  const por = (p) => { setU(null); setI((l) => (l.some((x) => x.projeto_id === p.id) ? l.map((x) => (x.projeto_id === p.id ? { ...x, quantidade: x.quantidade + 1 } : x)) : [...l, { projeto_id: p.id, nome: p.nome, preco: p.preco, quantidade: 1 }])); setB('') }
  const ler = (e) => {
    e.preventDefault(); const t = busca.trim(); if (!t) return
    const p = d.produtos.find((x) => x.codigo && x.codigo === t) || (lista.length === 1 ? lista[0] : null)
    if (p) por(p); else { aviso(`Nada com "${t}".`, true); leitor.current?.select() }
  }
  const lista = d.produtos.filter((p) => `${p.nome} ${p.codigo} ${p.categoria}`.toLowerCase().includes(busca.trim().toLowerCase()))
  const bruto = itens.reduce((s, i) => s + i.preco * i.quantidade, 0); const total = Math.max(0, bruto - desconto); const recebido = pagos.reduce((s, p) => s + p.valor, 0); const falta = total - recebido; const vivo = pagos.filter((p) => p.forma === 'dinheiro').reduce((s, p) => s + p.valor, 0)
  const imprimir = itens.filter((i) => i.projeto_id && i.quantidade > Math.max(0, d.produtos.find((p) => p.id === i.projeto_id)?.estoque || 0))
  const qtd = (i, n) => setI(itens.map((x, j) => (j === i ? { ...x, quantidade: n } : x)).filter((x) => x.quantidade > 0))
  const limpar = () => { setI([]); setD(0); setP([]); chave.current = null; setTimeout(foco) }
  const pagar = (forma) => { if (pagos.some((p) => p.forma === forma)) return setP(pagos.filter((p) => p.forma !== forma)); setP([...pagos, { forma, valor: Math.max(0, falta) }]) }
  const vender = () => rodar(async () => {
    // A mesma chave vale até dar certo: se a rede cair no meio, tentar de novo não vende duas vezes.
    chave.current ||= crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`
    const r = await chamar('POST', 'caixa/vender', { chave: chave.current, itens, desconto, pagamentos: pagos }); setU(r); limpar(); recarregar()
  })
  return <div className="frente">{topo}<Cabeca titulo="Caixa" sub={`${d.turno.operador}, aberto às ${hora(d.turno.aberto)}`}><button className="b" onClick={() => setS('suprimento')}>Suprimento</button><button className="b" onClick={() => setS('sangria')}>Sangria</button><button className="b" onClick={async () => { if (!itens.length || (await perguntar('Tem uma venda aberta', 'Fechar o caixa descarta os itens que estão na tela.', 'Descartar e fechar', true))) { limpar(); setS('fechar') } }}>Fechar caixa</button></Cabeca>
    <div className="colunas"><div>
      <form className="leitor" onSubmit={ler}><ScanBarcode size={22} aria-hidden /><input ref={leitor} autoFocus type="search" aria-label="Código de barras ou nome" placeholder="Passe o leitor ou digite o nome" value={busca} onChange={(e) => setB(e.target.value)} /></form>
      {lista.length ? <ul className="vende">{lista.map((p) => <li key={p.id}><button onClick={() => { por(p); foco() }}>{p.foto ? <img src={fotoUrl(p.foto)} alt="" /> : <Camadas p={p} />}<strong>{p.nome}</strong><span>{reais(p.preco)}</span><small className={p.estoque < 1 ? 'neg' : ''}>{p.estoque > 0 ? plural(p.estoque, 'pronta', 'prontas') : 'sem peça pronta'}</small></button><button className="icone fav" aria-pressed={!!p.favorito} aria-label={`Favorito: ${p.nome}`} onClick={() => rodar(async () => { await chamar('POST', 'caixa/favorito', { id: p.id }); recarregar() })}><Star size={18} fill={p.favorito ? '#ffb02e' : 'none'} stroke={p.favorito ? '#ffb02e' : 'currentColor'} /></button></li>)}</ul>
        : <Vazio titulo={d.produtos.length ? 'Nada com esse nome' : 'Nenhum produto com preço'} acao={d.produtos.length ? <button className="b" onClick={() => { setB(''); foco() }}>Ver todas as peças</button> : !balcao && <button className="b forte" onClick={() => ir('projetos', { criar: true })}><Plus size={18} />Cadastrar projeto</button>}>{d.produtos.length ? 'Confira o código ou venda como item avulso.' : 'Cadastre projetos com preço para eles aparecerem aqui.'}</Vazio>}
    </div><aside className="caixa cupom">
      {ultima && !itens.length ? <div className="feita" role="status"><h2>Venda {ultima.id} feita</h2>{ultima.troco > 0 ? <><p>Troco</p><strong className="grandao">{reais(ultima.troco)}</strong></> : <p>Sem troco.</p>}</div> : <h2>{itens.length ? plural(itens.reduce((s, i) => s + i.quantidade, 0), 'item', 'itens') : 'Venda nova'}</h2>}
      {itens.length > 0 && <ul className="itens">{itens.map((i, n) => <li key={n}><span>{i.nome}<small>{reais(i.preco)} cada</small></span><span className="qtd"><button className="icone" aria-label={`Tirar um ${i.nome}`} onClick={() => qtd(n, i.quantidade - 1)}>{i.quantidade > 1 ? <Minus size={16} /> : <Trash2 size={16} />}</button><b>{i.quantidade}</b><button className="icone" aria-label={`Mais um ${i.nome}`} onClick={() => qtd(n, i.quantidade + 1)}><Plus size={16} /></button></span><strong>{reais(i.preco * i.quantidade)}</strong></li>)}</ul>}
      {imprimir.length > 0 && <p className="nota">Falta imprimir: {imprimir.map((i) => i.nome).join(', ')}.</p>}
      <details><summary>Item avulso ou desconto</summary><form className="avulso" onSubmit={(e) => { e.preventDefault(); if (!avulso.preco) return; setU(null); setI([...itens, { nome: avulso.nome || 'Avulso', preco: avulso.preco, quantidade: 1 }]); mudarA({ nome: '', preco: 0 }) }}><input aria-label="Nome do item avulso" placeholder="O que é" value={avulso.nome} onChange={(e) => mudarA({ nome: e.target.value })} /><Dinheiro aria-label="Preço do item avulso" valor={avulso.preco} mudar={(v) => mudarA({ preco: v })} /><button className="b">Pôr</button></form><Campo nome="Desconto na venda"><Dinheiro valor={desconto} mudar={(v) => setD(Math.min(v, bruto))} /></Campo></details>
      {itens.length === 0 && !ultima && <p className="nota">Toque numa peça ou passe o leitor para começar.</p>}
      {itens.length > 0 && <><div className="somar"><span>Total</span><strong className="grandao">{reais(total)}</strong></div>
      <div className="formas" role="group" aria-label="Forma de pagamento">{FORMAS.map(([k, n]) => <button key={k} className="b" aria-pressed={pagos.some((p) => p.forma === k)} disabled={!itens.length} onClick={() => pagar(k)}>{n}</button>)}</div>
      {pagos.map((p, i) => <Campo key={p.forma} nome={p.forma === 'dinheiro' ? 'Dinheiro que o cliente entregou' : FORMAS.find((x) => x[0] === p.forma)[1]}><Dinheiro autoFocus={p.forma === 'dinheiro'} onFocus={(e) => e.target.select()} valor={p.valor} mudar={(v) => setP(pagos.map((x, j) => (j === i ? { ...x, valor: v } : x)))} /></Campo>)}
      {pagos.length > 0 && (falta > 0 ? <p className="neg">Falta {reais(falta)}</p> : falta < 0 ? (-falta > vivo ? <p className="neg">O valor passou do total. Troco só sai de dinheiro.</p> : <div className="somar troco"><span>Troco</span><strong className="grandao">{reais(-falta)}</strong></div>) : null)}
      <button className="b forte concluir" disabled={ocupado || !itens.length || !pagos.length || falta > 0 || -falta > vivo} onClick={vender}>Concluir venda</button><button className="liga neg" onClick={limpar}>Descartar venda</button></>}
      {!itens.length && d.vendas.length > 0 && <><h3>{balcao ? 'Última venda' : 'Últimas vendas'}</h3><ul className="itens">{d.vendas.slice(0, 6).map((v) => <li key={v.id}><span>Venda {v.id}{v.cancelada ? ', cancelada' : ''}<small>{hora(v.criado)}, {FORMAS.filter(([k]) => v.pagamentos[k] > 0).map((x) => x[1]).join(' e ')}</small></span><strong>{reais(v.total)}</strong></li>)}</ul></>}
    </aside></div>
    {['sangria', 'suprimento'].includes(sub) && <Gaveta tipo={sub} fechar={() => setS(null)} />}{sub === 'fechar' && <Fechar fechar={() => setS(null)} recarregar={recarregar} />}</div>
}

/** Tela única do aparelho que fica no balcão. O servidor recusa qualquer outra coisa. */
export function Balcao({ empresa, sair }) {
  const { dados: d, erro, recarregar } = useDados('balcao'); const [quem, setQ] = useState(null); const [pin, setPin] = useState(''); const [saindo, setSaindo] = useState(false); const [senha, setSenha] = useState(''); const [rodar, ocupado] = useAcao()
  // Sem ninguém mexendo por 5 minutos, pede o PIN de novo.
  useEffect(() => { if (!d?.operador) return; let t; const zera = () => { clearTimeout(t); t = setTimeout(() => chamar('POST', 'balcao/trocar').then(recarregar, () => {}), 300e3) }; zera(); for (const e of ['pointerdown', 'keydown']) addEventListener(e, zera); return () => { clearTimeout(t); for (const e of ['pointerdown', 'keydown']) removeEventListener(e, zera) } }, [d?.operador?.id])
  if (!d) return <Espera erro={erro} recarregar={recarregar} />
  if (d.operador) return <main className="so-caixa"><Caixa balcao topo={<div className="faixa-op"><strong>{empresa}</strong><button className="liga" onClick={() => rodar(async () => { await chamar('POST', 'balcao/trocar'); setQ(null); recarregar() })}>Trocar operador</button></div>} /></main>
  const tecla = (n) => setPin((p) => (p + n).slice(0, 6))
  return <div className="porta"><h1>{empresa}</h1>
    {saindo ? <form onSubmit={(e) => { e.preventDefault(); rodar(async () => { await chamar('POST', 'balcao/sair', { senha }); sair() }) }}><p>Só o gestor sai do modo balcão.</p><Campo nome="Senha do gestor"><input type="password" autoFocus required autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} /></Campo><button className="b forte" disabled={ocupado}>Voltar ao app completo</button><button type="button" className="b" onClick={() => setSaindo(false)}>Voltar</button></form>
      : !quem ? <><p>Quem está no balcão?</p><div className="operadores">{d.operadores.map((o) => <button key={o.id} className="b" onClick={() => { setQ(o); setPin('') }}>{o.nome}</button>)}</div><button className="liga" onClick={() => setSaindo(true)}>Sou o gestor</button></>
        : <form onSubmit={(e) => { e.preventDefault(); rodar(async () => { try { await chamar('POST', 'balcao/pin', { operador_id: quem.id, pin }); recarregar() } finally { setPin('') } }) }}><Campo nome={`PIN de ${quem.nome}`}><input className="codigo" type="password" inputMode="numeric" autoFocus autoComplete="off" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} /></Campo><div className="teclado">{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <button type="button" className="b" key={n} onClick={() => tecla(n)}>{n}</button>)}<button type="button" className="b" onClick={() => setPin('')}>Limpar</button><button type="button" className="b" onClick={() => tecla(0)}>0</button><button className="b forte" disabled={ocupado || pin.length < 4}>Abrir caixa</button></div><button type="button" className="liga" onClick={() => setQ(null)}>Não sou {quem.nome}</button></form>}</div>
}

export function Turnos({ ir }) {
  const { dados, erro, recarregar } = useDados('turnos'); const [aberto, setA] = useState(null); const [rodar, ocupado] = useAcao()
  if (!dados) return <Espera erro={erro} recarregar={recarregar} />
  const dif = (t) => (t.contado ? FORMAS.reduce((s, [k]) => s + t.contado[k] - t.esperado[k], 0) : null); const diz = (v) => (v === 0 ? 'certo' : `${v > 0 ? 'sobra' : 'falta'} ${reais(Math.abs(v))}`); const t = dados.find((x) => x.id === aberto)
  if (!dados.length) return <Vazio titulo="Nenhum turno ainda" acao={<button className="b forte" onClick={() => ir('caixa')}>Abrir o caixa</button>}>Quando alguém abrir e fechar o caixa, a conferência aparece aqui.</Vazio>
  return <><p className="nota">Quem opera o caixa não vê esta conferência.</p><ul className="linhas grandes">{dados.map((x) => <li key={x.id}><button onClick={() => setA(x.id)}><span className="cresce"><strong>{x.operador}</strong><small>{quando(x.aberto)}{x.fechado && ` até ${hora(x.fechado)}`}, {plural(x.vendas.filter((v) => !v.cancelada).length, 'venda', 'vendas')}</small></span><strong>{reais(x.vendas.filter((v) => !v.cancelada).reduce((s, v) => s + v.total, 0))}</strong><span className={`etapa ${!x.fechado ? 'imprimindo' : FORMAS.every(([k]) => x.contado[k] === x.esperado[k]) ? 'pronto' : 'cancelado'}`}>{!x.fechado ? 'Aberto' : dif(x) === 0 && FORMAS.some(([k]) => x.contado[k] !== x.esperado[k]) ? 'formas trocadas' : diz(dif(x))}</span></button></li>)}</ul>
    {t && <Folha titulo={`Turno de ${t.operador}`} fechar={() => setA(null)}><table><thead><tr><th>Forma</th><th>Devia ter</th><th>Contado</th><th>Diferença</th></tr></thead><tbody>{FORMAS.map(([k, n]) => <tr key={k}><td>{n}</td><td>{reais(t.esperado[k])}</td><td>{t.contado ? reais(t.contado[k]) : 'ainda aberto'}</td><td className={t.contado && t.contado[k] !== t.esperado[k] ? 'neg' : ''}>{t.contado ? diz(t.contado[k] - t.esperado[k]) : ''}</td></tr>)}</tbody></table>
      <p className="nota">Começou com {reais(t.fundo)} na gaveta, já contados em Dinheiro.</p>{t.notas && <blockquote>{t.notas}</blockquote>}
      {t.gaveta.length > 0 && <><h3>Gaveta</h3><ul className="itens">{t.gaveta.map((g, i) => <li key={i}><span>{g.tipo === 'sangria' ? 'Sangria' : 'Suprimento'}<small>{[hora(g.criado), g.motivo].filter(Boolean).join(', ')}</small></span><strong>{g.tipo === 'sangria' ? '-' : '+'}{reais(g.valor)}</strong></li>)}</ul></>}
      {t.vendas.length > 0 && <><h3>Vendas</h3><ul className="itens">{t.vendas.map((v) => <li key={v.id}><span>Venda {v.id}<small>{hora(v.criado)}, {v.itens.map((i) => `${i.quantidade}x ${i.nome}`).join(', ')}</small></span><strong>{reais(v.total)}</strong>{v.cancelada ? <small>cancelada</small> : <button className="liga neg" disabled={ocupado} onClick={async () => (await perguntar(`Cancelar a venda ${v.id}?`, 'As peças voltam ao estoque e o valor sai do mês. Devolva o dinheiro ao cliente por fora do app.', 'Cancelar venda', true)) && rodar(() => chamar('POST', `vendas/${v.id}/cancelar`), 'Venda cancelada')}>Cancelar</button>}</li>)}</ul></>}</Folha>}</>
}
