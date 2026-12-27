import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { chamar, enviarArquivo, useDados } from '../conexao.js'
import { Campo, Chave, Dinheiro, Espera, Folha, Tempo, Vazio, data, hojeISO, mesNome, perguntar, peso, plural, reais, tempo, useAcao, useForm } from '../ui.jsx'

const num = (n) => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 2 })

// ---------- insumos ----------
const UN = { un: 'unidades', ml: 'ml', g: 'gramas', cm: 'cm' }
function FormInsumo({ i, dono, fechar }) {
  const [f, mudar, c] = useForm(i || { nome: '', unidade: 'un', quantidade: '', valor: 0, minimo: '', notas: '', comprado: true }); const [rodar, ocupado] = useAcao(); const q = Number(f.quantidade)
  return <Folha titulo={i ? 'Editar insumo' : 'Novo insumo'} fechar={fechar}><form className="grade" onSubmit={(e) => { e.preventDefault(); rodar(async () => { await chamar(i ? 'PUT' : 'POST', i ? `insumos/${i.id}` : 'insumos', f); fechar() }, 'Insumo guardado') }}>
    <Campo nome="Nome" largo><input required placeholder="Verniz fosco, argola, caixa pequena…" {...c('nome')} /></Campo>
    {!i && <><Campo nome="Medido em"><select {...c('unidade')}><option value="un">Unidades</option><option value="ml">Mililitros</option><option value="g">Gramas</option><option value="cm">Centímetros</option></select></Campo><Campo nome={`Quanto você tem (${UN[f.unidade]})`}><input type="number" min="0" step="any" {...c('quantidade')} /></Campo>{dono && <Campo nome="Quanto pagou por tudo" dica={q > 0 && f.valor > 0 ? `Cada ${f.unidade} sai por R$ ${(f.valor / 100 / q).toLocaleString('pt-BR', { maximumFractionDigits: 4 })}.` : null}><Dinheiro valor={f.valor} mudar={(v) => mudar({ valor: v })} /></Campo>}</>}
    <Campo nome={`Avisar com menos de (${UN[f.unidade]})`}><input type="number" min="0" step="any" {...c('minimo')} /></Campo><Campo nome="Anotações" largo><textarea rows={2} {...c('notas')} /></Campo>
    {!i && dono && f.valor > 0 && <div className="largo"><Chave ligada={f.comprado} mudar={(v) => mudar({ comprado: v })}>Comprei agora: descontar {reais(f.valor)} do caixa</Chave></div>}
    <div className="rodape"><button className="b forte" disabled={ocupado}>Guardar insumo</button></div></form></Folha>
}
function DetalheInsumo({ i, dono, fechar }) {
  const [sub, setS] = useState(null); const { dados: hist } = useDados(`insumos/${i.id}/historico`); const [f, mudar, c] = useForm({ quantidade: '', valor: 0, motivo: '' }); const [rodar, ocupado] = useAcao()
  if (sub === 'editar') return <FormInsumo i={i} dono={dono} fechar={() => setS(null)} />
  const enviar = (rota, ok) => (e) => { e.preventDefault(); rodar(async () => { await chamar('POST', `insumos/${i.id}/${rota}`, f); mudar({ quantidade: '', valor: 0, motivo: '' }); setS(null) }, ok) }
  return <Folha titulo={i.nome} fechar={fechar}><dl className="numeros"><div><dt>Disponível</dt><dd>{num(i.quantidade)} {i.unidade}</dd></div><div><dt>Avisar abaixo de</dt><dd>{num(i.minimo)} {i.unidade}</dd></div>{dono && <><div><dt>Custo por {i.unidade}</dt><dd>R$ {(i.custo_un / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}</dd></div><div><dt>Valor em estoque</dt><dd>{reais(i.quantidade * i.custo_un)}</dd></div></>}</dl>{i.notas && <p className="desc">{i.notas}</p>}
    <div className="acoes"><button className="b" aria-expanded={sub === 'entrada'} onClick={() => setS(sub === 'entrada' ? null : 'entrada')}>Chegou mais</button><button className="b" aria-expanded={sub === 'uso'} onClick={() => setS(sub === 'uso' ? null : 'uso')}>Usei</button><button className="b" onClick={() => setS('editar')}>Editar</button></div>
    {sub === 'entrada' && <form className="grade caixa" onSubmit={enviar('entrada', 'Entrada registrada')}><Campo nome={`Quanto chegou (${i.unidade})`}><input type="number" min="0" step="any" required {...c('quantidade')} /></Campo>{dono && <Campo nome="Quanto pagou" dica="Sai do caixa."><Dinheiro valor={f.valor} mudar={(v) => mudar({ valor: v })} /></Campo>}<div className="rodape"><button className="b forte" disabled={ocupado}>Dar entrada</button></div></form>}
    {sub === 'uso' && <form className="grade caixa" onSubmit={enviar('uso', 'Uso registrado')}><Campo nome={`Quanto usou (${i.unidade})`} dica="Se o insumo está no projeto, ele baixa sozinho quando a peça fica pronta."><input type="number" min="0" step="any" required {...c('quantidade')} /></Campo><Campo nome="Para quê"><input {...c('motivo')} /></Campo><div className="rodape"><button className="b forte" disabled={ocupado}>Registrar uso</button></div></form>}
    {hist?.length > 0 && <><h3>Histórico</h3><ul className="itens">{hist.map((m) => <li key={m.id}><span>{m.tipo === 'compra' ? 'Entrada' : 'Usado'}{m.motivo && <small>{m.motivo}</small>}</span><small>{data(m.dia)}</small><strong className={m.quantidade > 0 ? 'pos' : ''}>{m.quantidade > 0 ? '+' : '-'}{num(Math.abs(m.quantidade))} {i.unidade}</strong></li>)}</ul></>}
    <button className="liga neg" onClick={async () => (await perguntar('Tirar este insumo?', 'O histórico continua guardado.', 'Tirar', true)) && rodar(async () => { await chamar('DELETE', `insumos/${i.id}`); fechar() }, 'Insumo tirado')}>Tirar da lista</button></Folha>
}
export function ListaInsumos({ eu, novo, fecharNovo, abrirNovo }) {
  const { dados, erro, recarregar } = useDados('insumos'); const [aberto, setA] = useState(null); const dono = eu.papel === 'dono'
  if (!dados) return <Espera erro={erro} recarregar={recarregar} />
  const i = dados.find((x) => x.id === aberto)
  return <>{dados.length ? <ul className="linhas grandes">{dados.map((x) => <li key={x.id}><button onClick={() => setA(x.id)}><span className="cresce"><strong>{x.nome}</strong>{x.custo_un > 0 && <small>R$ {(x.custo_un / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 })} por {x.unidade}</small>}</span>{x.baixo && <span className="etapa novo">acabando</span>}<strong>{num(x.quantidade)} {x.unidade}</strong></button></li>)}</ul> : <Vazio titulo="Nenhum insumo" acao={<button className="b forte" onClick={abrirNovo}><Plus size={18} />Novo insumo</button>}>Tinta, verniz, argola, ímã, embalagem. O app calcula quanto custa cada ml ou unidade.</Vazio>}
    {novo && <FormInsumo dono={dono} fechar={fecharNovo} />}{i && <DetalheInsumo i={i} dono={dono} fechar={() => setA(null)} />}</>
}

// ---------- perdas ----------
const FALHAS = ['Espaguete', 'Soltou da mesa', 'Entupiu', 'Faltou energia', 'Camada deslocada', 'Acabou o filamento', 'Outro']
const CONFERIR = {
  Espaguete: 'Confira se a primeira camada grudou e se a peça precisa de suporte ou de aba.', 'Soltou da mesa': 'Limpe a mesa com álcool isopropílico e confira a temperatura dela para esse material.', Entupiu: 'Aqueça e limpe o bico. Se o rolo estava aberto há tempo, seque o filamento.',
  'Faltou energia': 'Veja se a impressora oferece continuar de onde parou antes de tirar a peça.', 'Camada deslocada': 'Confira a tensão das correias e se a peça não bateu no bico.', 'Acabou o filamento': 'Pese o rolo antes da próxima. O saldo no app pode estar maior que o real.',
}
function DetalheFalha({ o, fechar, ir }) {
  const { dados: imp } = useDados('impressoras'); const [rodar, ocupado] = useAcao(); const i = imp?.find((x) => x.id === o.impressora_id); const parada = i?.estado === 'manutencao'
  return <Folha titulo={o.tipo} fechar={fechar} estreita>
    <ul className="itens"><li><span>Quando</span><strong>{data(o.dia)}</strong></li>{o.gramas > 0 && <li><span>Filamento perdido</span><strong>{peso(o.gramas)}{o.material && ` de ${o.material} ${o.cor}`}</strong></li>}{o.minutos > 0 && <li><span>Tempo rodado</span><strong>{tempo(o.minutos)}</strong></li>}{o.impressora && <li><span>Impressora</span><strong>{o.impressora}</strong></li>}{o.custo != null && <li><span>Prejuízo</span><strong className="neg">{reais(o.custo)}</strong></li>}</ul>
    {o.notas && <blockquote>{o.notas}</blockquote>}{CONFERIR[o.tipo] && <p>{CONFERIR[o.tipo]}</p>}
    <div className="acoes"><button className="b forte" onClick={() => ir('pedidos', { filtro: 'fila' })}>Ver fila de impressão</button>{o.filamento_id && <button className="b" onClick={() => ir('filamentos', { id: o.filamento_id })}>Ver o filamento</button>}
      {i && <button className="b" disabled={ocupado} onClick={() => rodar(async () => { await chamar('PUT', `impressoras/${i.id}`, { ...i, estado: parada ? 'livre' : 'manutencao' }); fechar() }, parada ? `${i.nome} voltou a funcionar` : `${i.nome} em manutenção`)}>{parada ? 'Tirar da manutenção' : 'Pôr em manutenção'}</button>}</div></Folha>
}
export function Falha({ fechar, filamento }) {
  const { dados: fil } = useDados('filamentos'); const { dados: imp } = useDados('impressoras'); const [f, mudar, c] = useForm({ tipo: FALHAS[0], filamento_id: filamento || '', carretel_id: '', impressora_id: '', gramas: '', minutos: 0, notas: '' }); const { dados: rolos } = useDados(f.filamento_id ? `filamentos/${f.filamento_id}/rolos` : null); const [rodar, ocupado] = useAcao()
  return <Folha titulo="Registrar falha de impressão" fechar={fechar}><form className="grade" onSubmit={(e) => { e.preventDefault(); rodar(async () => { await chamar('POST', 'ocorrencias', f); fechar() }, 'Falha registrada e descontada do mês') }}>
    <Campo nome="O que aconteceu"><select {...c('tipo')}>{FALHAS.map((x) => <option key={x}>{x}</option>)}</select></Campo><Campo nome="Impressora"><select {...c('impressora_id')}><option value="">Não sei</option>{imp?.map((i) => <option key={i.id} value={i.id}>{i.nome}</option>)}</select></Campo>
    <Campo nome="Filamento"><select {...c('filamento_id')} onChange={(e) => mudar({ filamento_id: e.target.value, carretel_id: '' })}><option value="">Nenhum</option>{fil?.map((x) => <option key={x.id} value={x.id}>{x.material} {x.cor} {x.marca}</option>)}</select></Campo><Campo nome="Gramas perdidas"><input type="number" min="0" step="any" required={!!f.filamento_id} {...c('gramas')} /></Campo>
    {rolos?.length > 1 && <Campo nome="De qual rolo" largo><select {...c('carretel_id')}><option value="">O que está aberto</option>{rolos.map((r) => <option key={r.id} value={r.id}>Rolo {r.id}{r.lote && `, lote ${r.lote}`}: {peso(r.restante)}{r.estado === 'fechado' ? ', fechado' : ''}</option>)}</select></Campo>}
    <div className="campo"><span>Quanto tempo rodou</span><Tempo minutos={f.minutos} mudar={(v) => mudar({ minutos: v })} /></div><Campo nome="Observação"><input {...c('notas')} /></Campo><div className="rodape"><button className="b forte" disabled={ocupado}>Registrar falha</button></div></form></Folha>
}
export function Falhas({ ir }) {
  const { dados, erro, recarregar } = useDados('ocorrencias'); const [novo, setN] = useState(false); const [ver, setV] = useState(null)
  if (!dados) return <Espera erro={erro} recarregar={recarregar} />
  return <><div className="acoes abaixo"><button className="b forte" onClick={() => setN(true)}><Plus size={18} />Registrar falha</button></div>{dados.length ? <ul className="linhas grandes">{dados.map((o) => <li key={o.id}><button onClick={() => setV(o)}><small className="num">{data(o.dia)}</small><span className="cresce"><strong>{o.tipo}</strong><small>{[o.gramas > 0 && `${peso(o.gramas)} de ${o.material} ${o.cor}`, o.impressora, o.notas].filter(Boolean).join(', ')}</small></span>{o.custo != null && <strong className="neg">-{reais(o.custo)}</strong>}</button></li>)}</ul> : <Vazio titulo="Nenhuma falha registrada" acao={<button className="b" onClick={() => setN(true)}><Plus size={18} />Registrar falha</button>}>Quando uma impressão der errado, anote aqui. O filamento sai do rolo e o prejuízo entra no mês.</Vazio>}{novo && <Falha fechar={() => setN(false)} />}{ver && <DetalheFalha o={ver} ir={ir} fechar={() => setV(null)} />}</>
}

// ---------- canais ----------
function FormCanal({ x, fechar }) {
  const [f, mudar, c] = useForm(x || { nome: '', percentual: '', fixo: 0 }); const [rodar, ocupado] = useAcao(); const p = Number(f.percentual) || 0
  return <Folha titulo={x ? x.nome : 'Novo canal'} fechar={fechar} estreita><form className="pilha" onSubmit={(e) => { e.preventDefault(); rodar(async () => { await chamar(x ? 'PUT' : 'POST', x ? `canais/${x.id}` : 'canais', f); fechar() }, 'Taxas salvas') }}><Campo nome="Nome"><input required {...c('nome')} /></Campo><Campo nome="Comissão (%)"><input type="number" min="0" max="90" step="0.01" required {...c('percentual')} /></Campo><Campo nome="Taxa fixa por pedido"><Dinheiro valor={f.fixo} mudar={(v) => mudar({ fixo: v })} /></Campo><p className="nota">Numa venda de R$ 50,00, o canal fica com {reais(50 * p + f.fixo)}.</p><button className="b forte" disabled={ocupado}>Salvar taxas</button>{x && <button type="button" className="liga neg" onClick={async () => (await perguntar(`Tirar ${x.nome}?`, 'As vendas antigas continuam com a taxa delas.', 'Tirar', true)) && rodar(async () => { await chamar('DELETE', `canais/${x.id}`); fechar() })}>Tirar canal</button>}</form></Folha>
}
export function Canais() {
  const { dados, erro, recarregar } = useDados('canais'); const [aberto, setA] = useState(null)
  if (!dados) return <Espera erro={erro} recarregar={recarregar} />
  return <><p className="nota">As taxas mudam por categoria e por tipo de anúncio. Copie do painel de vendedor de cada um. Mudar aqui vale só para vendas novas.</p><div className="acoes abaixo"><button className="b forte" onClick={() => setA({})}><Plus size={18} />Novo canal</button></div><ul className="linhas grandes">{dados.map((x) => <li key={x.id}><button onClick={() => setA(x)}><span className="cresce"><strong>{x.nome}</strong></span>{x.conferido ? <span>{num(x.percentual)}% {x.fixo > 0 && `mais ${reais(x.fixo)}`}</span> : <span className="etapa novo">informe a taxa</span>}</button></li>)}</ul>{aberto && <FormCanal x={aberto.id ? aberto : null} fechar={() => setA(null)} />}</>
}

const CAMPOS = [['externo', 'Número do pedido', 1], ['nome', 'Produto', 1], ['quantidade', 'Quantidade'], ['preco', 'Preço de cada', 1], ['cliente', 'Cliente'], ['rastreio', 'Rastreio']]
export const lerPreco = (v) => { const t = String(v).replace(/[^\d.,-]/g, ''); const virg = t.lastIndexOf(','); const pt = t.lastIndexOf('.'); return Math.round(Number(virg > pt ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '')) * 100) || 0 }
export function Importar({ fechar }) {
  const { dados: canais } = useDados('canais'); const [p, setP] = useState(null); const [mapa, setM] = useState({}); const [canal, setC] = useState(''); const [pagos, setPg] = useState(true); const [rodar, ocupado] = useAcao(); const [fim, setF] = useState(null)
  useEffect(() => { if (canais && !canal) setC(canais[0]?.id || '') }, [canais])
  const cel = (l, k) => (mapa[k] >= 0 ? l[mapa[k]] : ''); const linhas = p ? p.linhas.map((l) => ({ externo: cel(l, 'externo'), nome: cel(l, 'nome'), quantidade: Math.max(1, Math.round(Number(String(cel(l, 'quantidade')).replace(',', '.'))) || 1), preco: lerPreco(cel(l, 'preco')), cliente: cel(l, 'cliente'), rastreio: cel(l, 'rastreio') })).filter((l) => l.externo && l.nome) : []
  const c = canais?.find((x) => x.id === Number(canal))
  return <Folha titulo="Importar vendas" fechar={fechar} larga>{fim ? <><p><strong>{plural(fim.criados, 'pedido criado', 'pedidos criados')}.</strong> {fim.repetidos > 0 && `${plural(fim.repetidos, 'já existia e foi pulado', 'já existiam e foram pulados')}. `}{fim.semProjeto > 0 && `${plural(fim.semProjeto, 'item não combinou', 'itens não combinaram')} com o catálogo: edite para escolher o filamento.`}</p><button className="b forte" onClick={fechar}>Fechar</button></>
    : !p ? <><p>Baixe o relatório de pedidos no painel do marketplace e escolha o arquivo aqui.</p><label className="b forte">{ocupado ? 'Lendo…' : 'Escolher planilha'}<input type="file" hidden accept=".xlsx,.csv" onChange={(e) => { const a = e.target.files[0]; if (a) rodar(async () => { const r = await enviarArquivo('planilha', a); setP(r); setM(r.mapa) }) }} /></label></>
      : <form className="pilha" onSubmit={(e) => { e.preventDefault(); rodar(async () => setF(await chamar('POST', 'pedidos/importar', { canal_id: canal, pagos, linhas }))) }}>
        <div className="grade"><Campo nome="De onde veio" largo><select value={canal} onChange={(e) => setC(e.target.value)}>{canais?.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></Campo>{CAMPOS.map(([k, n, obr]) => <Campo key={k} nome={n}><select required={!!obr} value={mapa[k] >= 0 ? mapa[k] : ''} onChange={(e) => setM({ ...mapa, [k]: e.target.value === '' ? -1 : Number(e.target.value) })}><option value="">{obr ? 'Escolha a coluna' : 'Não tem'}</option>{p.colunas.map((x, i) => <option key={i} value={i}>{x}</option>)}</select></Campo>)}</div>
        {c && !c.conferido && <p className="neg">A taxa da {c.nome} ainda não foi informada. Os pedidos vão entrar sem taxa.</p>}
        <div className="rolar"><table><thead><tr><th>Pedido</th><th>Produto</th><th>Qtd.</th><th>Preço</th></tr></thead><tbody>{linhas.slice(0, 5).map((l, i) => <tr key={i}><td>{l.externo}</td><td>{l.nome}</td><td>{l.quantidade}</td><td>{reais(l.preco)}</td></tr>)}</tbody></table></div>
        <Chave ligada={pagos} mudar={setPg}>Já marcar como pagos, com a data de hoje</Chave><div className="rodape"><span>{plural(linhas.length, 'linha pronta', 'linhas prontas')}</span><button className="b forte" disabled={ocupado || !linhas.length || !canal}>Importar vendas</button></div></form>}</Folha>
}

// ---------- investimentos ----------
function FormInvestimento({ fechar }) {
  const [f, mudar, c] = useForm({ nome: '', valor: 0, parcelas: 1, primeira: hojeISO(), notas: '' }); const [rodar, ocupado] = useAcao(); const n = Math.max(1, Number(f.parcelas) || 1)
  return <Folha titulo="Novo investimento" fechar={fechar} estreita><form className="pilha" onSubmit={(e) => { e.preventDefault(); rodar(async () => { await chamar('POST', 'investimentos', f); fechar() }, 'Investimento guardado') }}><Campo nome="O que você comprou"><input required placeholder="Impressora, secador, computador…" {...c('nome')} /></Campo><Campo nome="Valor total"><Dinheiro required valor={f.valor} mudar={(v) => mudar({ valor: v })} /></Campo><Campo nome="Parcelas" dica={n > 1 && f.valor ? `${n} de ${reais(Math.floor(f.valor / n))}` : null}><input type="number" min="1" max="120" required {...c('parcelas')} /></Campo><Campo nome="Primeira vence em"><input type="date" required {...c('primeira')} /></Campo><button className="b forte" disabled={ocupado}>Guardar investimento</button></form></Folha>
}
export function Investimentos() {
  const { dados, erro, recarregar } = useDados('investimentos'); const [novo, setN] = useState(false); const [rodar, ocupado] = useAcao(); const hoje = hojeISO()
  if (!dados) return <Espera erro={erro} recarregar={recarregar} />
  return <><p className="nota">Parcela paga sai do caixa, mas não do lucro: o uso da máquina já entra no desgaste de cada peça.</p><div className="acoes abaixo"><button className="b forte" onClick={() => setN(true)}><Plus size={18} />Novo investimento</button></div>
    {dados.length ? <div className="pilha">{dados.map((i) => { const pagas = i.parcelas.filter((p) => p.pago_em); return <section className="caixa junto" key={i.id}><div className="tit"><h2>{i.nome}</h2><strong>{reais(i.valor)}</strong></div><progress max={i.valor} value={pagas.reduce((s, p) => s + p.valor, 0)} aria-label="Quanto já foi pago" /><p className="nota">{pagas.length} de {plural(i.parcelas.length, 'parcela paga', 'parcelas pagas')}</p>
      <ul className="itens">{i.parcelas.filter((p) => !p.pago_em).slice(0, 2).map((p) => <li key={p.id}><span>Parcela {p.numero}<small className={p.vence < hoje ? 'neg' : ''}>{p.vence < hoje ? 'venceu' : 'vence'} em {data(p.vence)}</small></span><strong>{reais(p.valor)}</strong><button className="b" disabled={ocupado} onClick={() => rodar(() => chamar('POST', `parcelas/${p.id}/pagar`), 'Parcela paga')}>Paguei</button></li>)}</ul>
      {pagas.length > 0 ? <button className="liga" onClick={() => rodar(() => chamar('POST', `parcelas/${pagas.at(-1).id}/desfazer`), 'Pagamento desfeito')}>Desfazer o último pagamento</button> : <button className="liga neg" onClick={async () => (await perguntar(`Apagar ${i.nome}?`, 'As parcelas somem junto. Não dá para desfazer.', 'Apagar', true)) && rodar(() => chamar('DELETE', `investimentos/${i.id}`), 'Apagado')}>Apagar</button>}</section> })}</div> : <Vazio titulo="Nenhum investimento" acao={<button className="b" onClick={() => setN(true)}><Plus size={18} />Anotar investimento</button>}>Anote impressoras e equipamentos, à vista ou parcelados.</Vazio>}{novo && <FormInvestimento fechar={() => setN(false)} />}</>
}

// ---------- sócios ----------
function FormSocio({ s, fechar }) {
  const [f, , c] = useForm(s || { nome: '', percentual: '' }); const [rodar, ocupado] = useAcao()
  return <Folha titulo={s ? s.nome : 'Novo sócio'} fechar={fechar} estreita><form className="pilha" onSubmit={(e) => { e.preventDefault(); rodar(async () => { await chamar(s ? 'PUT' : 'POST', s ? `socios/${s.id}` : 'socios', f); fechar() }, 'Sócio salvo') }}><Campo nome="Nome"><input required {...c('nome')} /></Campo><Campo nome="Parte no lucro (%)"><input type="number" min="0.01" max="100" step="0.01" required {...c('percentual')} /></Campo><button className="b forte" disabled={ocupado}>Salvar sócio</button>{s && <button type="button" className="liga neg" onClick={async () => (await perguntar(`Tirar ${s.nome}?`, 'Os meses já divididos não mudam.', 'Tirar', true)) && rodar(async () => { await chamar('DELETE', `socios/${s.id}`); fechar() })}>Tirar sócio</button>}</form></Folha>
}
export function Socios({ mes }) {
  const { dados: d, erro, recarregar } = useDados(`socios?mes=${mes}`); const [aberto, setA] = useState(null); const [rodar, ocupado] = useAcao()
  if (!d) return <Espera erro={erro} recarregar={recarregar} />
  const soma = d.socios.reduce((s, x) => s + x.percentual, 0)
  return <><div className="acoes abaixo"><button className="b" onClick={() => setA({})}><Plus size={18} />Novo sócio</button></div>
    {d.partes.length ? <section className="caixa junto"><div className="tit"><h2>Lucro de {mesNome(mes)}</h2><strong className={d.lucro < 0 ? 'neg' : ''}>{reais(d.lucro)}</strong></div><ul className="itens">{d.partes.map((p) => <li key={p.socio_id}><span>{p.nome}<small>{num(p.percentual)}%</small></span><strong>{reais(p.valor)}</strong>{d.fechado ? (p.pago_em ? <small className="pos">pago em {data(p.pago_em)}</small> : <button className="b" disabled={ocupado} onClick={() => rodar(() => chamar('POST', `acertos/${p.id}/pagar`), 'Retirada registrada')}>Paguei</button>) : <button className="liga" onClick={() => setA(d.socios.find((s) => s.id === p.socio_id))}>Editar</button>}</li>)}</ul>
      {!d.fechado && <>{soma < 100 && <p className="nota">Os outros {num(100 - soma)}% ficam na empresa.</p>}{d.terminou ? <button className="b forte" disabled={ocupado || d.lucro <= 0} onClick={async () => (await perguntar(`Fechar ${mesNome(mes)}?`, 'Os valores ficam travados, mesmo que você mude algo nesse mês depois.', 'Fechar mês')) && rodar(() => chamar('POST', 'socios/fechar', { mes }), 'Mês dividido')}>Fechar o mês e dividir</button> : <p className="nota">Prévia. Dá para dividir quando o mês terminar.</p>}</>}{d.fechado && d.lucro !== d.partes[0].lucro && <p className="neg">O lucro deste mês mudou depois da divisão. Foi dividido {reais(d.partes[0].lucro)}.</p>}</section> : <Vazio titulo="Nenhum sócio" acao={<button className="b" onClick={() => setA({})}><Plus size={18} />Cadastrar sócio</button>}>Cadastre quem divide o lucro e a parte de cada um. O app faz o acerto do mês.</Vazio>}{aberto && <FormSocio s={aberto.id ? aberto : null} fechar={() => setA(null)} />}</>
}

// ---------- operadores do caixa ----------
function FormOperador({ o, fechar }) {
  const [f, mudar, c] = useForm(o ? { ...o, pin: '' } : { nome: '', pin: '', ativo: true }); const [rodar, ocupado] = useAcao()
  return <Folha titulo={o ? o.nome : 'Novo operador'} fechar={fechar} estreita><form className="pilha" onSubmit={(e) => { e.preventDefault(); rodar(async () => { await chamar(o ? 'PUT' : 'POST', o ? `operadores/${o.id}` : 'operadores', f); fechar() }, 'Operador salvo') }}><Campo nome="Nome"><input required {...c('nome')} /></Campo><Campo nome={o ? 'PIN novo (vazio mantém o atual)' : 'PIN'} dica="De 4 a 6 números."><input inputMode="numeric" pattern="\d{4,6}" maxLength={6} autoComplete="off" required={!o} {...c('pin')} /></Campo>{o && <Chave ligada={f.ativo} mudar={(v) => mudar({ ativo: v })}>Pode usar o caixa</Chave>}<button className="b forte" disabled={ocupado}>Salvar operador</button></form></Folha>
}
export function Operadores({ entrarNoBalcao }) {
  const { dados } = useDados('operadores'); const [aberto, setA] = useState(null); const [rodar, ocupado] = useAcao()
  return <section><h2>Operadores do caixa</h2><p className="nota">Entram só no caixa, com PIN. Não veem custos, lucro, turnos nem o resto do app.</p>{dados?.length > 0 && <ul className="linhas grandes">{dados.map((o) => <li key={o.id}><button onClick={() => setA(o)}><span className="cresce"><strong>{o.nome}</strong></span>{!o.ativo && <span className="etapa cancelado">Desativado</span>}</button></li>)}</ul>}
    <div className="acoes"><button className="b" onClick={() => setA({})}><Plus size={18} />Novo operador</button>{dados?.some((o) => o.ativo) && <button className="b" disabled={ocupado} onClick={async () => (await perguntar('Deixar este aparelho no balcão?', 'Ele passa a abrir só o caixa. Para voltar ao app completo, precisa da sua senha.', 'Usar no balcão')) && rodar(async () => { await chamar('POST', 'balcao/ligar'); entrarNoBalcao() })}>Usar este aparelho no balcão</button>}</div>{aberto && <FormOperador o={aberto.id ? aberto : null} fechar={() => setA(null)} />}</section>
}
