import { useState } from 'react'
import { Download, FileDown, Plus, Trash2 } from 'lucide-react'
import { entregar, iphone } from '../aparelho.js'
import { chamar, useDados } from '../conexao.js'
import { Cabeca } from '../bento.jsx'
import { Campo, Dinheiro, Espera, Filtros, Folha, Vazio, data, hojeISO, mesNome, perguntar, reais, useAcao, useForm } from '../ui.jsx'
import { Meses } from './Inicio.jsx'
import { Turnos } from './Caixa.jsx'
import { Canais, Falhas, Investimentos, Socios } from './Gestao.jsx'

const TIPO = { receita: 'Entrou', despesa: 'Conta', compra: 'Material comprado', taxa: 'Taxa de canal', investimento: 'Investimento', retirada: 'Divisão de lucro', producao: 'Custo de impressão', perda_material: 'Impressão perdida', perda: 'Prejuízo' }
function Lancar({ fechar }) {
  const [f, mudar, c] = useForm({ tipo: 'despesa', descricao: '', categoria: '', valor: 0, dia: hojeISO() }); const [rodar, ocupado] = useAcao()
  return <Folha titulo="Anotar dinheiro" fechar={fechar} estreita><form className="pilha" onSubmit={(e) => { e.preventDefault(); rodar(async () => { await chamar('POST', 'financas', f); fechar() }, 'Anotado') }}>
    <Filtros rotulo="Tipo" valor={f.tipo} mudar={(v) => mudar({ tipo: v })} opcoes={[['despesa', 'Paguei'], ['receita', 'Recebi'], ['perda', 'Perdi']]} />
    <p className="nota">{f.tipo === 'despesa' ? 'Aluguel, bicos, embalagem… Filamento você registra na prateleira, e a energia das impressões já entra no custo de cada pedido.' : f.tipo === 'receita' ? 'Para dinheiro fora dos pedidos. Pagamento de pedido se registra dentro do próprio pedido.' : 'Dinheiro perdido, como um envio extraviado. Impressão que falhou se registra em Falhas.'}</p>
    <Campo nome="O que foi"><input required {...c('descricao')} /></Campo><Campo nome="Valor"><Dinheiro required valor={f.valor} mudar={(v) => mudar({ valor: v })} /></Campo><Campo nome="Categoria (opcional)"><input {...c('categoria')} /></Campo><Campo nome="Dia"><input type="date" required {...c('dia')} /></Campo><button className="b forte" disabled={ocupado}>Anotar no caixa</button></form></Folha>
}

export function Financas({ ir, tela }) {
  const [aba, setAba] = useState(tela.aba || 'resumo')
  const [mes, setMes] = useState(hojeISO().slice(0, 7)); const { dados: d, erro, recarregar } = useDados(`financas?mes=${mes}`); const [novo, setN] = useState(false); const [rodar, ocupado] = useAcao()
  const baixar = () => {
    // Aspas e apóstrofo evitam que uma planilha trate texto digitado como fórmula.
    const cel = (v) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`
    const csv = '\ufeff' + [['Dia', 'Tipo', 'Categoria', 'Descrição', 'Valor'].map(cel).join(';'), ...d.lancamentos.map((l) => [cel(l.dia), cel(TIPO[l.tipo]), cel(l.categoria), cel(l.descricao), (l.valor / 100).toFixed(2).replace('.', ',')].join(';'))].join('\r\n')
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `dinheiro-${mes}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
  const r = d?.resumo; const parado = r && !d.lancamentos.length && !r.lucro && !r.caixa && !r.recebido
  return <><Cabeca titulo="Dinheiro">{['resumo', 'socios'].includes(aba) && <input type="month" aria-label="Mês" value={mes} max={hojeISO().slice(0, 7)} onChange={(e) => e.target.value && setMes(e.target.value)} />}{aba === 'resumo' && <>{!iphone && d?.lancamentos.length > 0 && <button className="b" onClick={baixar}><Download size={18} />Planilha</button>}<button className="b" disabled={ocupado} onClick={() => rodar(async () => { const a = await chamar('GET', `relatorio/pdf?mes=${mes}`); await entregar(a.nome, a.base64) })}><FileDown size={18} />Relatório PDF</button><button className="b forte" onClick={() => setN(true)}><Plus size={18} />Anotar gasto ou entrada</button></>}</Cabeca>
    <div className="abas"><Filtros rotulo="Parte" valor={aba} mudar={setAba} opcoes={[['resumo', 'Resumo'], ['turnos', 'Turnos do caixa'], ['falhas', 'Falhas'], ['canais', 'Canais e taxas'], ['investimentos', 'Investimentos'], ['socios', 'Sócios']]} /></div>
    {aba === 'turnos' ? <Turnos ir={ir} /> : aba === 'falhas' ? <Falhas ir={ir} /> : aba === 'canais' ? <Canais /> : aba === 'investimentos' ? <Investimentos /> : aba === 'socios' ? <Socios mes={mes} /> : <>
    {!d ? <Espera erro={erro} recarregar={recarregar} /> : <>
      {parado ? <Vazio titulo={`Nada anotado em ${mesNome(mes)}`} acao={<div className="acoes"><button className="b forte" onClick={() => setN(true)}><Plus size={18} />Anotar gasto ou entrada</button><button className="b" onClick={() => ir('caixa')}>Vender no caixa</button></div>}>Pagamentos, compras e perdas do mês entram sozinhos aqui.</Vazio> : <section className="contas">
        <div><h2>Lucro de {mesNome(mes)}</h2><strong className={r.lucro < 0 ? 'neg' : ''}>{reais(r.lucro)}</strong><p>O que sobrou do seu trabalho. Conta só o filamento que foi usado.</p><ul className="itens"><li><span>Recebido</span><strong>{reais(r.recebido)}</strong></li>{r.taxas > 0 && <li><span>Taxas dos canais</span><strong>-{reais(r.taxas)}</strong></li>}<li><span>Custo das impressões</span><strong>-{reais(r.producao)}</strong></li><li><span>Outras contas</span><strong>-{reais(r.despesas)}</strong></li><li><span>Perdas</span><strong>-{reais(r.perdas)}</strong></li></ul></div>
        <div><h2>Caixa de {mesNome(mes)}</h2><strong className={r.caixa < 0 ? 'neg' : ''}>{reais(r.caixa)}</strong><p>O que entrou menos o que saiu do bolso, incluindo material ainda guardado, equipamentos e retiradas.</p><ul className="itens"><li><span>Recebido</span><strong>{reais(r.recebido)}</strong></li>{r.taxas > 0 && <li><span>Taxas dos canais</span><strong>-{reais(r.taxas)}</strong></li>}<li><span>Material comprado</span><strong>-{reais(r.compras)}</strong></li>{r.investimentos > 0 && <li><span>Investimentos</span><strong>-{reais(r.investimentos)}</strong></li>}{r.retiradas > 0 && <li><span>Retirada dos sócios</span><strong>-{reais(r.retiradas)}</strong></li>}<li><span>Outras contas e prejuízos</span><strong>-{reais(r.despesas + r.prejuizos)}</strong></li></ul></div>
      </section>}
      <Meses meses={d.meses} />
      {d.a_receber.length > 0 && <section><h2>Falta receber {reais(d.a_receber.reduce((s, p) => s + p.falta, 0))}</h2><ul className="linhas">{d.a_receber.map((p) => <li key={p.id}><button onClick={() => ir('pedidos', { id: p.id })}><small className="num">{p.id}</small><span className="cresce"><strong>{p.cliente}</strong></span><strong>{reais(p.falta)}</strong></button></li>)}</ul></section>}
      {!parado && <section><h2>Tudo de {mesNome(mes)}</h2>{d.lancamentos.length ? <ul className="itens lanc">{d.lancamentos.map((l) => { const entra = l.tipo === 'receita' && l.valor > 0; return <li key={l.id}><small>{data(l.dia)}</small><span>{l.descricao}<small>{[TIPO[l.tipo], l.categoria].filter(Boolean).join(', ')}</small></span><strong className={entra ? 'pos' : ''}>{entra ? '+' : '-'}{reais(Math.abs(l.valor))}</strong>{!l.venda_id && (!l.automatico || ['receita', 'compra'].includes(l.tipo)) ? <button className="icone" aria-label={`Apagar ${l.descricao}`} onClick={async () => (await perguntar('Apagar este registro?', `${l.descricao}, ${reais(Math.abs(l.valor))}. Não dá para desfazer.`, 'Apagar', true)) && rodar(() => chamar('DELETE', `financas/${l.id}`), 'Apagado')}><Trash2 size={17} /></button> : <i />}</li> })}</ul> : <Vazio titulo="Mês sem movimento">Pagamentos, compras e perdas aparecem aqui.</Vazio>}</section>}</>}</>}
    {novo && <Lancar fechar={() => setN(false)} />}</>
}
