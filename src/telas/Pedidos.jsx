import { useEffect, useState, useRef } from 'react'
import { Copy, CreditCard, FileDown, MessageCircle, Plus, Trash2, Upload } from 'lucide-react'
import { qrSvg } from '../lib/qr.js'
import { entregar } from '../aparelho.js'
import { Importar } from './Gestao.jsx'
import { CamposCliente, deCliente, semCliente } from './Clientes.jsx'
import { enderecoDe } from '../lib/telefone.js'
import { chamar, useDados } from '../conexao.js'
import { Cabeca } from '../bento.jsx'
import { Campo, Chave, Dinheiro, ETAPAS, Espera, Estrelas, Etapa, Filtros, Folha, Insumos, Tempo, Vazio, aviso, data, hojeISO, perguntar, pintura, plural, reais, tempo, useAcao, useForm } from '../ui.jsx'

/** Quanto de cada filamento a peça usa. Aceita várias cores. */
export function Materiais({ lista, mudar }) {
  const { dados: fil } = useDados('filamentos')
  if (!fil) return null
  if (!fil.length) return <p className="nota">Cadastre um filamento para o app calcular o custo e baixar o estoque.</p>
  const troca = (i, d) => mudar(lista.map((m, j) => (j === i ? { ...m, ...d } : m)))
  return <div className="materiais">{lista.map((m, i) => { const f = fil.find((x) => x.id === Number(m.filamento_id)); return <div key={i}>
    <i style={{ background: pintura(f) }} /><select aria-label="Filamento" value={m.filamento_id} onChange={(e) => troca(i, { filamento_id: Number(e.target.value) })}>{!f && <option value={m.filamento_id}>Filamento arquivado</option>}{fil.map((x) => <option key={x.id} value={x.id}>{x.material} {x.cor} {x.marca}</option>)}</select>
    <input aria-label="Gramas por peça" type="number" min="0" step="0.1" value={m.gramas || ''} placeholder="0" onChange={(e) => troca(i, { gramas: Number(e.target.value) })} /><span>g</span>
    <button type="button" className="icone" aria-label="Tirar filamento" onClick={() => mudar(lista.filter((_, j) => j !== i))}><Trash2 size={17} /></button></div> })}
    <button type="button" className="liga" onClick={() => mudar([...lista, { filamento_id: fil[0].id, gramas: 0 }])}>{lista.length ? 'Adicionar outra cor' : 'Escolher filamento'}</button></div>
}

const PECA = { projeto_id: null, nome: '', quantidade: 1, preco: 0, minutos: 0, materiais: [], insumos: [] }
function Editar({ p, fechar, cliente, nome, pecas }) {
  const { dados: projetos } = useDados('projetos'); const { dados: impressoras } = useDados('impressoras'); const { dados: canais } = useDados('canais')
  const [f, mudar, c] = useForm(p ? { ...p, ...(p.ficha ? deCliente(p.ficha) : semCliente(p)) } : { ...(cliente ? deCliente(cliente) : semCliente(nome && { cliente: nome })), itens: [{ ...PECA }], desconto: 0, frete: 0, entrega: '', impressora_id: '', notas: '', canal_id: '', envio: false, transportadora: '', rastreio: '', do_estoque: false }); const [rodar, ocupado] = useAcao()
  // O Kuro manda só qual peça e quantas. O preço e o material vêm do projeto.
  const veio = useRef(pecas?.length ? pecas : null); useEffect(() => { if (!projetos || !veio.current) return; const l = veio.current.flatMap((q) => { const x = projetos.find((y) => y.id === q.projeto_id); return x ? [{ ...PECA, projeto_id: x.id, nome: x.nome, preco: x.preco, minutos: x.minutos, materiais: x.materiais, insumos: x.insumos, quantidade: q.quantidade }] : [] }); veio.current = null; if (l.length) mudar({ itens: l }) }, [projetos])
  const item = (i, d) => mudar((a) => ({ itens: a.itens.map((x, j) => (j === i ? { ...x, ...d } : x)) }))
  const total = f.itens.reduce((s, i) => s + i.preco * (Number(i.quantidade) || 0), 0) - f.desconto + f.frete
  return <Folha titulo={p ? `Editar pedido ${p.id}` : 'Novo pedido'} fechar={fechar} larga><form className="grade" onSubmit={(e) => { e.preventDefault(); rodar(async () => { await chamar(p ? 'PUT' : 'POST', p ? `pedidos/${p.id}` : 'pedidos', f); fechar() }, p ? 'Pedido atualizado' : 'Pedido criado') }}>
    <CamposCliente f={f} mudar={mudar} />
    <fieldset className="largo" disabled={!!p?.produzido}><legend>Peças</legend>{p?.produzido ? <p className="nota">As peças já foram impressas e o filamento saiu do estoque, por isso ficam travadas.</p> : null}
      {f.itens.map((i, n) => <div className="peca" key={n}>
        <Campo nome="Projeto"><select value={i.projeto_id || ''} onChange={(e) => { const x = projetos?.find((y) => y.id === Number(e.target.value)); item(n, x ? { projeto_id: x.id, nome: x.nome, preco: x.preco, minutos: x.minutos, materiais: x.materiais, insumos: x.insumos } : { projeto_id: null }) }}><option value="">Peça avulsa</option>{projetos?.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></Campo>
        <Campo nome="Nome da peça"><input required value={i.nome} onChange={(e) => item(n, { nome: e.target.value })} /></Campo>
        <Campo nome="Quantidade"><input required type="number" min="1" value={i.quantidade} onChange={(e) => item(n, { quantidade: e.target.value })} /></Campo>
        <Campo nome="Preço de cada"><Dinheiro valor={i.preco} mudar={(v) => item(n, { preco: v })} /></Campo>
        <div className="campo"><span>Tempo de cada</span><Tempo minutos={i.minutos} mudar={(v) => item(n, { minutos: v })} /></div>
        <div className="campo largo"><span>Filamento de cada</span><Materiais lista={i.materiais} mudar={(v) => item(n, { materiais: v })} /></div>
        <div className="campo largo"><span>Insumos de cada</span><Insumos lista={i.insumos || []} mudar={(v) => item(n, { insumos: v })} /></div>
        {f.itens.length > 1 && <button type="button" className="liga neg" onClick={() => mudar((a) => ({ itens: a.itens.filter((_, j) => j !== n) }))}>Tirar esta peça</button>}</div>)}
      <button type="button" className="b" onClick={() => mudar((a) => ({ itens: [...a.itens, { ...PECA }] }))}><Plus size={17} />Outra peça</button></fieldset>
    <Campo nome="Desconto"><Dinheiro valor={f.desconto} mudar={(v) => mudar({ desconto: v })} /></Campo><Campo nome="Frete"><Dinheiro valor={f.frete} mudar={(v) => mudar({ frete: v })} /></Campo>
    <Campo nome="Entregar até"><input type="date" {...c('entrega')} /></Campo>
    <Campo nome="Impressora"><select {...c('impressora_id')}><option value="">Decidir depois</option>{impressoras?.map((i) => <option key={i.id} value={i.id}>{i.nome}</option>)}</select></Campo>
    <Campo nome="Vendido por"><select {...c('canal_id')}><option value="">Venda direta</option>{canais?.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></Campo>{p?.estado === 'orcamento' && <Campo nome="Proposta válida até"><input type="date" {...c('validade')} /></Campo>}
    <div className="largo"><Chave ligada={f.envio} mudar={(v) => mudar({ envio: v })}>Vai por correio ou transportadora</Chave></div>{f.envio ? <><Campo nome="Transportadora"><input placeholder="Correios" {...c('transportadora')} /></Campo><Campo nome="Código de rastreio"><input {...c('rastreio')} /></Campo></> : null}
    {!p?.produzido && <div className="largo"><Chave ligada={f.do_estoque} mudar={(v) => mudar({ do_estoque: v })}>As peças já estão prontas na loja (não gasta filamento)</Chave></div>}
    <Campo nome="Anotações da equipe" dica="O cliente não vê." largo><textarea rows={2} {...c('notas')} /></Campo>
    <div className="rodape"><strong>Total {reais(total)}</strong><button className="b forte" disabled={ocupado}>Salvar pedido</button></div>
  </form></Folha>
}

function Pagar({ p, eu, fechar }) {
  const [f, mudar, c] = useForm({ valor: p.falta, forma: 'Pix', dia: hojeISO(), devolver: false }); const [rodar, ocupado] = useAcao()
  return <Folha titulo="Registrar pagamento" fechar={fechar} estreita><form className="pilha" onSubmit={(e) => { e.preventDefault(); rodar(async () => { await chamar('POST', `pedidos/${p.id}/pagamento`, f); fechar() }, f.devolver ? 'Devolução registrada' : 'Pagamento registrado') }}>
    <p className="nota">O app só anota. O dinheiro continua passando pelo seu Pix, banco ou maquininha.</p>
    <Campo nome="Valor"><Dinheiro valor={f.valor} mudar={(v) => mudar({ valor: v })} required /></Campo>
    <Campo nome="Como"><select {...c('forma')}>{['Pix', 'Dinheiro', 'Cartão', 'Transferência', 'Outro'].map((x) => <option key={x}>{x}</option>)}</select></Campo><Campo nome="Dia"><input type="date" required {...c('dia')} /></Campo>
    {eu.papel === 'dono' && p.pago > 0 && <Chave ligada={f.devolver} mudar={(v) => mudar({ devolver: v, valor: v ? p.pago : p.falta })}>É uma devolução para o cliente</Chave>}
    <button className="b forte" disabled={ocupado}>{f.devolver ? 'Registrar devolução' : 'Registrar pagamento'}</button></form></Folha>
}

function Rastreio({ p, fechar, enviar }) {
  const [f, , c] = useForm({ transportadora: p.transportadora || 'Correios', rastreio: p.rastreio }); const [rodar, ocupado] = useAcao()
  return <Folha titulo={enviar ? 'Enviar pedido' : 'Rastreio'} fechar={fechar} estreita><form className="pilha" onSubmit={(e) => { e.preventDefault(); rodar(async () => { await chamar('POST', `pedidos/${p.id}/rastreio`, f); if (enviar) await chamar('POST', `pedidos/${p.id}/estado`, { estado: 'enviado' }); fechar() }, enviar ? 'Pedido em trânsito' : 'Rastreio salvo') }}><Campo nome="Transportadora"><input {...c('transportadora')} /></Campo><Campo nome="Código de rastreio" dica={enviar ? 'Pode deixar vazio e colocar depois.' : null}><input autoFocus {...c('rastreio')} /></Campo><button className="b forte" disabled={ocupado}>{enviar ? 'Já postei' : 'Salvar rastreio'}</button></form></Folha>
}
const linkRastreio = (p) => (/correio/i.test(p.transportadora) || /^[A-Z]{2}\d{9}[A-Z]{2}$/i.test(p.rastreio) ? `https://rastreamento.correios.com.br/app/index.php?objetos=${encodeURIComponent(p.rastreio)}` : `https://t.17track.net/pt#nums=${encodeURIComponent(p.rastreio)}`)

function Avaliar({ p, fechar }) {
  const [f, mudar, c] = useForm({ estrelas: 0, texto: '' }); const [rodar, ocupado] = useAcao()
  return <Folha titulo="Como ficou?" fechar={fechar} estreita><form className="pilha" onSubmit={(e) => { e.preventDefault(); if (!f.estrelas) return aviso('Escolha de 1 a 5 estrelas.', true); rodar(async () => { await chamar('POST', 'avaliacoes', { ...f, pedido_id: p.id }); fechar() }, 'Obrigado pela avaliação') }}>
    <Estrelas n={f.estrelas} mudar={(v) => mudar({ estrelas: v })} /><Campo nome="Conte como foi (opcional)" dica="Aparece na vitrine com seu primeiro nome."><textarea rows={4} {...c('texto')} /></Campo><button className="b forte" disabled={ocupado}>Enviar avaliação</button></form></Folha>
}

/** Primeiro a empresa diz se consegue fazer. Só depois disso o cliente recebe o jeito de pagar. */
function Responder({ p, recusar, fechar }) {
  const semPreco = !p.subtotal; const [f, mudar, c] = useForm({ preco: 0, frete: p.frete || 0, entrega: p.entrega || '', motivo: '' }); const [rodar, ocupado] = useAcao()
  const total = (semPreco ? f.preco : p.subtotal - p.desconto) + f.frete
  if (recusar) return <Folha titulo="Recusar pedido" fechar={fechar} estreita><form className="pilha" onSubmit={(e) => { e.preventDefault(); rodar(async () => { await chamar('POST', `pedidos/${p.id}/responder`, { aprovar: false, motivo: f.motivo }); fechar() }, 'Pedido recusado') }}>
    <Campo nome="Motivo" dica="O cliente vê este texto no acompanhamento."><textarea rows={3} placeholder="Essa peça é maior que a nossa impressora…" {...c('motivo')} /></Campo><button className="b perigo" disabled={ocupado}>Recusar pedido</button></form></Folha>
  return <Folha titulo={semPreco ? 'Mandar proposta' : 'Aprovar pedido'} fechar={fechar} estreita><form className="pilha" onSubmit={(e) => { e.preventDefault(); rodar(async () => { await chamar('POST', `pedidos/${p.id}/responder`, { aprovar: true, ...f }); fechar() }, semPreco ? 'Proposta pronta para o cliente aprovar' : 'Pedido aprovado. O pagamento já pode ser feito.') }}>
    {p.recado && <blockquote>{p.recado}</blockquote>}
    {semPreco && <Campo nome="Preço"><Dinheiro required valor={f.preco} mudar={(v) => mudar({ preco: v })} /></Campo>}
    <Campo nome="Frete" dica="Deixe zero para retirada."><Dinheiro valor={f.frete} mudar={(v) => mudar({ frete: v })} /></Campo><Campo nome="Fica pronto até"><input type="date" min={hojeISO()} {...c('entrega')} /></Campo>
    <div className="somar"><span>Total</span><strong>{reais(total)}</strong></div><button className="b forte" disabled={ocupado || (semPreco && !f.preco)}>{semPreco ? 'Mandar proposta' : 'Aprovar e liberar pagamento'}</button></form></Folha>
}

function Pagamento({ p, equipe }) {
  const [rodar, ocupado] = useAcao(); const [esperando, setE] = useState(false)
  // Enquanto a pessoa paga na página do cartão, pergunta de tempo em tempo se já caiu.
  useEffect(() => { if (!esperando) return; const t = setInterval(() => chamar('POST', `pedidos/${p.id}/conferir`).catch(() => {}), 15000); const fim = setTimeout(() => setE(false), 10 * 6e4); return () => { clearInterval(t); clearTimeout(fim) } }, [esperando, p.id])
  const copiar = (t, ok) => navigator.clipboard.writeText(t).then(() => aviso(ok), () => aviso('Não consegui copiar.', true))
  if (!p.copia && !p.cartao && !p.pix) return null
  return <section className="pagar caixa">
    {p.copia ? <><div className="qrpix" dangerouslySetInnerHTML={{ __html: qrSvg(p.copia, `QR code Pix de ${reais(p.falta)}`) }} /><div><h3>Pix de {reais(p.falta)}</h3><p>{equipe ? 'Mostre ao cliente ou copie o código.' : 'Abra o app do seu banco e aponte a câmera.'}</p><button type="button" className="b" onClick={() => copiar(p.copia, 'Código Pix copiado')}><Copy size={17} />Copiar código Pix</button><small>{equipe ? 'Quando cair no banco, use Registrar pagamento.' : 'A gente confere no banco e marca como pago.'}</small></div></>
      : p.pix ? <p>Pix para pagar: <strong className="copiavel">{p.pix}</strong></p> : null}
    {p.cartao && <button type="button" className="b" disabled={ocupado} onClick={() => rodar(async () => { const { link } = await chamar('POST', `pedidos/${p.id}/cartao`); if (equipe) return copiar(link, 'Link do cartão copiado'); window.open(link, '_blank', 'noopener'); setE(true) })}><CreditCard size={18} />{equipe ? 'Copiar link do cartão' : 'Pagar com cartão'}</button>}
  </section>
}
/** Abre a conversa com a mensagem pronta. Quem manda é a pessoa. */
async function chamarCliente(p, empresa) {
  const { link } = await chamar('GET', `pedidos/${p.id}/link`); const ola = `Oi, ${p.cliente.split(' ')[0]}! `
  const t = { orcamento: `Sua proposta ficou em ${reais(p.total)}.`, aceito: `Seu pedido ${p.id} foi aprovado. O total é ${reais(p.total)}.`, imprimindo: `Seu pedido ${p.id} está sendo impresso.`, pronto: `Seu pedido ${p.id} está pronto.`, enviado: `Seu pedido ${p.id} foi enviado.${p.rastreio ? ` Rastreio: ${p.rastreio}.` : ''}`, cancelado: `Não vamos conseguir fazer o pedido ${p.id}.${p.motivo ? ` ${p.motivo}` : ''}` }[p.estado] || `Sobre o seu pedido ${p.id}:`
  const texto = ola + t + (link ? ` Acompanhe por aqui: ${link}` : p.copia && !p.pago ? ` Pix copia e cola: ${p.copia}` : ''); const n = p.contato.replace(/\D/g, '')
  if (/@/.test(p.contato)) window.open(`mailto:${p.contato}?subject=${encodeURIComponent(`Pedido ${p.id}, ${empresa || ''}`)}&body=${encodeURIComponent(texto)}`, '_blank')
  else if (n.length >= 10) window.open(`https://wa.me/${n.length <= 11 ? '55' + n : n}?text=${encodeURIComponent(texto)}`, '_blank', 'noopener')
  else { await navigator.clipboard.writeText(texto); aviso('Mensagem copiada') }
}

function Detalhe({ p, eu, fechar, ir }) {
  const [sub, setS] = useState(null); const [rodar, ocupado] = useAcao(); const equipe = eu.papel !== 'cliente'; const et = ETAPAS[p.estado]
  const etapa = (estado, ok) => rodar(() => chamar('POST', `pedidos/${p.id}/estado`, { estado }), ok)
  if (sub === 'editar') return <Editar p={p} fechar={() => setS(null)} />
  if (sub === 'aprovar' || sub === 'recusar') return <Responder p={p} recusar={sub === 'recusar'} fechar={() => setS(null)} />
  if (sub === 'pagar') return <Pagar p={p} eu={eu} fechar={() => setS(null)} />
  if (sub === 'rastreio' || sub === 'enviar') return <Rastreio p={p} enviar={sub === 'enviar'} fechar={() => setS(null)} />
  if (sub === 'avaliar') return <Avaliar p={p} fechar={() => setS(null)} />
  const semFil = equipe && !p.produzido && !p.do_estoque && p.itens.some((i) => !i.materiais.length)
  return <Folha titulo={`Pedido ${p.id}`} fechar={fechar}>
    <div className="resumo"><Etapa e={p.estado} /><span>{equipe ? p.cliente : `feito em ${data(p.criado)}`}</span>{p.entrega && <span>entrega até {data(p.entrega)}</span>}</div>
    {equipe && (p.contato || p.ficha) && <p>{p.contato && <>Contato: <strong className="copiavel">{p.contato}</strong> </>}{p.ficha && <button type="button" className="liga" onClick={() => ir('clientes', { id: p.ficha.id })}>{p.estado === 'novo' ? 'Já é cliente, ver cadastro' : 'Ver cadastro'}</button>}</p>}{equipe && p.ficha && p.envio && enderecoDe(p.ficha) ? <p>Entregar em: <strong className="copiavel">{enderecoDe(p.ficha)}</strong></p> : null}{p.recado && <blockquote>{p.recado}</blockquote>}
    <ul className="itens">{p.itens.map((i) => <li key={i.id}><span>{i.quantidade}x {i.nome}{equipe && i.minutos > 0 && <small>{tempo(i.minutos * i.quantidade)}</small>}</span><strong>{reais(i.preco * i.quantidade)}</strong></li>)}
      {p.desconto > 0 && <li><span>Desconto</span><strong>-{reais(p.desconto)}</strong></li>}{p.frete > 0 && <li><span>Frete</span><strong>{reais(p.frete)}</strong></li>}<li className="total"><span>Total</span><strong>{reais(p.total)}</strong></li>
      <li><span>Pago</span><strong>{reais(p.pago)}</strong></li>{p.falta > 0 && <li><span>Falta</span><strong className="neg">{reais(p.falta)}</strong></li>}</ul>
    {!equipe && p.estado === 'novo' && <p className="pix">Recebemos seu pedido. Assim que a gente confirmar que consegue fazer, o pagamento aparece aqui.</p>}
    {p.estado === 'cancelado' && p.motivo && <p className="pix">{p.motivo}</p>}
    <Pagamento p={p} equipe={equipe} />
    {eu.papel === 'dono' && !p.copia && p.falta > 0 && ['aceito', 'imprimindo', 'pronto'].includes(p.estado) && <p className="nota">Para gerar o QR code, <button type="button" className="liga" onClick={() => ir('ajustes', { aba: 'pagamentos' })}>complete seus dados do Pix</button>.</p>}
    {p.custo && <dl className="custo"><div><dt>Filamento</dt><dd>{reais(p.custo.material)}</dd></div><div><dt>Energia</dt><dd>{reais(p.custo.energia)}</dd></div><div><dt>Desgaste</dt><dd>{reais(p.custo.desgaste)}</dd></div>{p.custo.insumos > 0 && <div><dt>Insumos</dt><dd>{reais(p.custo.insumos)}</dd></div>}{p.taxa > 0 && <div><dt>Taxa {p.canal}</dt><dd>{reais(p.taxa)}</dd></div>}<div><dt>{p.produzido ? 'Lucro do pedido' : 'Lucro previsto'}</dt><dd className={p.lucro < 0 ? 'neg' : 'pos'}>{reais(p.lucro)}{p.total > 0 && ` (${Math.round((p.lucro / p.total) * 100)}%)`}</dd></div></dl>}
    {semFil && !['cancelado', 'entregue'].includes(p.estado) && <p className="nota">Tem peça sem filamento escolhido. Edite o pedido para o custo e o estoque ficarem certos.</p>}
    {p.envio ? <p>{p.rastreio ? <>{['Rastreio', p.transportadora].filter(Boolean).join(' ')}: <strong className="copiavel">{p.rastreio}</strong> <a href={linkRastreio(p)} target="_blank" rel="noreferrer">Consultar</a></> : equipe ? 'Vai por envio, ainda sem código de rastreio.' : 'O código de rastreio aparece aqui quando a gente postar.'}</p> : null}
    {p.estado === 'orcamento' && p.validade && <p className={p.validade < hojeISO() ? 'neg' : 'nota'}>Proposta {p.validade < hojeISO() ? 'venceu' : 'vale até'} {p.validade < hojeISO() ? 'em ' : ''}{data(p.validade)}.</p>}{equipe && p.externo && <p className="nota">Número no marketplace: <span className="copiavel">{p.externo}</span></p>}
    {equipe && p.impressora && <p>Impressora: {p.impressora}</p>}{equipe && p.notas && <p className="desc">{p.notas}</p>}
    <div className="acoes">
      {equipe ? <>{p.estado === 'pronto' && p.envio ? <button className="b forte" onClick={() => setS('enviar')}>Postar no correio</button> : p.estado === 'novo' ? <><button className="b forte" onClick={() => setS('aprovar')}>{p.subtotal ? 'Aprovar pedido' : 'Mandar proposta'}</button><button className="b neg" onClick={() => setS('recusar')}>Recusar</button></> : et.proxima && <button className="b forte" disabled={ocupado} onClick={() => etapa(et.proxima)}>{et.acao}</button>}{p.envio && ['enviado', 'entregue'].includes(p.estado) ? <button className="b" onClick={() => setS('rastreio')}>Rastreio</button> : null}<button className="b" disabled={ocupado} onClick={() => rodar(async () => { const a = await chamar('GET', `pedidos/${p.id}/pdf`); await entregar(a.nome, a.base64) })}><FileDown size={17} />{p.estado === 'orcamento' ? 'PDF da proposta' : 'PDF'}</button>{p.contato && p.estado !== 'novo' && <button className="b" disabled={ocupado} onClick={() => rodar(() => chamarCliente(p, eu.empresa))}><MessageCircle size={17} />Avisar cliente</button>}{!['cancelado', 'orcamento', 'novo'].includes(p.estado) && <button className="b" onClick={() => setS('pagar')}>Registrar pagamento</button>}<button className="b" onClick={() => setS('editar')}>Editar</button>
        {p.estado === 'cancelado' ? <button className="b" disabled={ocupado} onClick={() => etapa('aceito')}>Reabrir</button> : !['entregue', 'novo'].includes(p.estado) && <button className="b neg" disabled={ocupado} onClick={async () => (await perguntar('Cancelar este pedido?', p.pago > 0 ? `O cliente já pagou ${reais(p.pago)}. Se for devolver, registre a devolução em Registrar pagamento antes de cancelar.` : 'Ele sai da fila, mas continua no histórico.', 'Cancelar pedido', true)) && etapa('cancelado', 'Pedido cancelado')}>Cancelar pedido</button>}</>
        : <>{p.estado === 'orcamento' && <button className="b forte" disabled={ocupado} onClick={() => rodar(() => chamar('POST', `pedidos/${p.id}/aprovar`), 'Proposta aprovada. Obrigado!')}>Aprovar proposta</button>}{p.estado === 'entregue' && !p.avaliado && <button className="b forte" onClick={() => setS('avaliar')}>Avaliar</button>}<button className="b" onClick={() => ir('tickets', { novo: p.id })}>Falar sobre o pedido</button>{['novo', 'orcamento'].includes(p.estado) && <button className="b neg" disabled={ocupado} onClick={async () => (await perguntar('Cancelar este pedido?', 'A gente ainda não começou, então não tem custo.', 'Cancelar pedido', true)) && rodar(() => chamar('POST', `pedidos/${p.id}/cancelar`), 'Pedido cancelado')}>Cancelar</button>}</>}
    </div></Folha>
}

export function Pedidos({ eu, ir, tela }) {
  const { dados, erro, recarregar } = useDados('pedidos'); const [filtro, setF] = useState(tela.filtro || 'andamento'); const [aberto, setA] = useState(tela.id || null); const [novo, setN] = useState(!!tela.criar); const [imp, setImp] = useState(false); const [busca, setB] = useState(tela.busca || '')
  const { dados: doCliente } = useDados(tela.cliente ? `clientes/${tela.cliente}` : null)
  useEffect(() => { if (tela.id) setA(tela.id) }, [tela])
  if (!dados) return <Espera erro={erro} recarregar={recarregar} />
  const equipe = eu.papel !== 'cliente'; const fim = ['entregue', 'cancelado']; const q = (e) => dados.filter((p) => p.estado === e).length
  const SITU = { fila: (p) => ['aceito', 'imprimindo'].includes(p.estado), postar: (p) => p.envio && p.estado === 'pronto', enviado: (p) => p.estado === 'enviado', atrasado: (p) => p.entrega && p.entrega < hojeISO() && ['novo', 'aceito', 'imprimindo'].includes(p.estado) }; const conta = (k) => dados.filter(SITU[k]).length
  const lista = dados.filter((p) => (filtro === 'andamento' ? !fim.includes(p.estado) : SITU[filtro] ? SITU[filtro](p) : filtro === 'tudo' ? true : p.estado === filtro) && (!busca || `${p.id} ${p.cliente} ${p.itens.map((i) => i.nome).join(' ')}`.toLowerCase().includes(busca.toLowerCase())))
  const p = dados.find((x) => x.id === aberto)
  return <><Cabeca titulo={equipe ? 'Pedidos' : 'Meus pedidos'} sub={plural(dados.filter((x) => !fim.includes(x.estado)).length, 'em andamento', 'em andamento')}>{eu.papel === 'dono' && <button className="b" onClick={() => setImp(true)}><Upload size={18} />Importar vendas</button>}{equipe ? <button className="b forte" onClick={() => setN(true)}><Plus size={18} />Novo pedido</button> : <button className="b forte" onClick={() => ir('vitrine')}>Fazer um pedido</button>}</Cabeca>
    <div className="barra"><Filtros rotulo="Etapa" valor={filtro} mudar={setF} opcoes={[['andamento', 'Em andamento'], ...(equipe ? [['orcamento', 'Propostas', q('orcamento')], ['novo', 'Para responder', q('novo')], ...(conta('atrasado') || filtro === 'atrasado' ? [['atrasado', 'Atrasados', conta('atrasado')]] : []), ['fila', 'Na fila', conta('fila')], ['pronto', 'Prontos', q('pronto')], ['postar', 'A enviar', conta('postar')], ['enviado', 'Em trânsito', conta('enviado')]] : []), ['entregue', 'Entregues'], ['tudo', 'Tudo']]} />{equipe && <input type="search" placeholder="Buscar cliente ou peça" aria-label="Buscar" value={busca} onChange={(e) => setB(e.target.value)} />}</div>
    {lista.length ? <ul className="linhas grandes">{lista.map((x) => <li key={x.id}><button onClick={() => setA(x.id)}><small className="num">{x.id}</small><span className="cresce"><strong>{equipe ? x.cliente : x.itens.map((i) => i.nome).join(', ')}</strong><small>{equipe && x.canal ? `${x.canal}: ` : ''}{equipe ? x.itens.map((i) => `${i.quantidade}x ${i.nome}`).join(', ') : data(x.criado)}</small></span>{x.entrega && !fim.includes(x.estado) && <small className={x.entrega < hojeISO() && x.estado !== 'pronto' ? 'neg' : ''}>até {data(x.entrega)}</small>}<span className="valor"><strong>{reais(x.total)}</strong><small className={x.falta > 0 ? '' : 'pos'}>{['cancelado', 'orcamento'].includes(x.estado) ? '' : x.falta > 0 ? (x.pago ? `falta ${reais(x.falta)}` : 'a pagar') : 'pago'}</small></span><Etapa e={x.estado} /></button></li>)}</ul>
      : <Vazio titulo="Nada por aqui" acao={busca ? <button className="b" onClick={() => setB('')}>Limpar busca</button> : !dados.length || filtro === 'andamento' ? (equipe ? <button className="b forte" onClick={() => setN(true)}><Plus size={18} />Novo pedido</button> : <button className="b forte" onClick={() => ir('vitrine')}>Ver a loja</button>) : <button className="b" onClick={() => setF('tudo')}>Ver todos os pedidos</button>}>{busca ? 'Nenhum pedido combina com essa busca.' : 'Nenhum pedido nesta etapa.'}</Vazio>}
    {p && <Detalhe key={p.id} p={p} eu={eu} ir={ir} fechar={() => setA(null)} />}{novo && (!tela.cliente || doCliente) && <Editar key={doCliente?.id || 0} cliente={doCliente} nome={tela.nomeCliente} pecas={tela.itens} fechar={() => { setN(false); if (tela.cliente) ir('pedidos') }} />}{imp && <Importar fechar={() => setImp(false)} />}</>
}
