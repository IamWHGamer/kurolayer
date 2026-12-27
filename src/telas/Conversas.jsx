import { useEffect, useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import { chamar, useDados } from '../conexao.js'
import { Cabeca } from '../bento.jsx'
import { Campo, Chave, Espera, Estrelas, Folha, Vazio, data, useAcao, useForm } from '../ui.jsx'

function Novo({ pedido, fechar, abriu }) {
  const { dados: pedidos } = useDados('pedidos'); const [f, , c] = useForm({ assunto: pedido ? `Sobre o pedido ${pedido}` : '', texto: '', pedido_id: pedido || '' }); const [rodar, ocupado] = useAcao()
  return <Folha titulo="Abrir ticket" fechar={fechar}><form className="pilha" onSubmit={(e) => { e.preventDefault(); rodar(async () => { const r = await chamar('POST', 'tickets', f); fechar(); abriu(r.id) }) }}>
    <Campo nome="Assunto"><input required {...c('assunto')} /></Campo>{pedidos?.length > 0 && <Campo nome="Pedido (opcional)"><select {...c('pedido_id')}><option value="">Nenhum</option>{pedidos.map((p) => <option key={p.id} value={p.id}>{p.id}, {p.itens.map((i) => i.nome).join(', ')}</option>)}</select></Campo>}
    <Campo nome="Mensagem"><textarea required rows={5} {...c('texto')} /></Campo><button className="b forte" disabled={ocupado}>Abrir ticket</button></form></Folha>
}
function Conversa({ id, eu, fechar, ir }) {
  const { dados: t, erro, recarregar } = useDados(`tickets/${id}`); const [texto, setT] = useState(''); const [rodar, ocupado] = useAcao(); const fim = useRef()
  useEffect(() => { fim.current?.scrollIntoView({ block: 'end' }) }, [t?.mensagens.length])
  return <Folha titulo={t?.assunto || 'Ticket'} fechar={fechar}>{!t ? <Espera erro={erro} recarregar={recarregar} /> : <>
    {t.pedido_id && <button className="liga" onClick={() => ir('pedidos', { id: t.pedido_id })}>Ver pedido {t.pedido_id}</button>}
    <ol className="conversa">{t.mensagens.map((m) => <li key={m.id} className={m.usuario_id === eu.id ? 'eu' : ''}><p>{m.texto}</p><small>{m.usuario_id === eu.id ? 'Você' : m.nome}, {new Date(m.criado).toLocaleString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small></li>)}<li ref={fim} aria-hidden /></ol>
    <form className="responder" onSubmit={(e) => { e.preventDefault(); if (texto.trim()) rodar(async () => { await chamar('POST', `tickets/${id}/mensagens`, { texto }); setT('') }) }}><textarea rows={2} aria-label="Mensagem" placeholder={t.estado === 'fechado' ? 'Escreva para reabrir a conversa' : 'Escreva sua mensagem'} value={texto} onChange={(e) => setT(e.target.value)} /><button className="b forte" disabled={ocupado || !texto.trim()}>Enviar mensagem</button></form>
    {t.estado !== 'fechado' && <button className="liga" onClick={() => rodar(async () => { await chamar('POST', `tickets/${id}/fechar`); fechar() }, 'Ticket resolvido')}>Marcar como resolvido</button>}</>}</Folha>
}
export function Tickets({ eu, ir, tela }) {
  const { dados, erro, recarregar } = useDados('tickets'); const [aberto, setA] = useState(null); const [novo, setN] = useState(!!tela.novo); const cliente = eu.papel === 'cliente'
  if (!dados) return <Espera erro={erro} recarregar={recarregar} />
  const nome = (t) => (t.estado === 'fechado' ? 'Resolvido' : (t.estado === 'aberto') === !cliente ? 'Sua vez' : 'Aguardando')
  return <><Cabeca titulo={cliente ? 'Meus tickets' : 'Tickets'} sub={cliente ? 'Dúvidas, ajustes ou problemas com um pedido.' : null}><button className="b forte" onClick={() => setN(true)}><Plus size={18} />Abrir ticket</button></Cabeca>
    {dados.length ? <ul className="linhas grandes">{dados.map((t) => <li key={t.id}><button onClick={() => setA(t.id)}><span className="cresce"><strong>{t.assunto}</strong><small>{[!cliente && t.nome, t.pedido_id && `pedido ${t.pedido_id}`, data(t.atualizado)].filter(Boolean).join(', ')}</small></span><span className={`etapa ${nome(t) === 'Sua vez' ? 'novo' : ''}`}>{nome(t)}</span></button></li>)}</ul> : <Vazio titulo="Nenhuma conversa" acao={<button className="b" onClick={() => setN(true)}><Plus size={18} />Abrir ticket</button>}>{cliente ? 'Precisa de algo? Abra um ticket e a resposta chega aqui.' : 'As mensagens dos clientes aparecem aqui.'}</Vazio>}
    {aberto && <Conversa id={aberto} eu={eu} ir={ir} fechar={() => setA(null)} />}{novo && <Novo pedido={tela.novo} fechar={() => setN(false)} abriu={setA} />}</>
}

function Cuidar({ a, fechar }) {
  const [f, mudar, c] = useForm({ resposta: a.resposta, visivel: !!a.visivel }); const [rodar, ocupado] = useAcao()
  return <Folha titulo={`Avaliação de ${a.nome}`} fechar={fechar} estreita><form className="pilha" onSubmit={(e) => { e.preventDefault(); rodar(async () => { await chamar('PUT', `avaliacoes/${a.id}`, f); fechar() }, 'Salvo') }}><Estrelas n={a.estrelas} /><p>{a.texto || 'Sem comentário.'}</p><Campo nome="Sua resposta"><textarea rows={3} {...c('resposta')} /></Campo><Chave ligada={f.visivel} mudar={(v) => mudar({ visivel: v })}>Mostrar na vitrine</Chave><button className="b forte" disabled={ocupado}>Salvar resposta</button></form></Folha>
}
export function Avaliacoes({ eu, ir }) {
  const { dados, erro, recarregar } = useDados('avaliacoes'); const [aberto, setA] = useState(null); const cliente = eu.papel === 'cliente'
  if (!dados) return <Espera erro={erro} recarregar={recarregar} />
  const media = dados.length && dados.reduce((s, a) => s + a.estrelas, 0) / dados.length
  return <><Cabeca titulo={cliente ? 'Minhas avaliações' : 'Avaliações'} sub={!cliente && media ? `Média ${media.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} de 5` : null} />
    {dados.length ? <ul className="falas">{dados.map((a) => <li key={a.id}><Estrelas n={a.estrelas} />{a.texto && <p>{a.texto}</p>}<small>{[!cliente && a.nome, `pedido ${a.pedido_id}`, data(a.criado), !cliente && !a.visivel && 'escondida'].filter(Boolean).join(', ')}</small>{a.resposta && <blockquote>{a.resposta}</blockquote>}{!cliente && <button className="liga" onClick={() => setA(a)}>{a.resposta ? 'Editar resposta' : 'Responder'}</button>}</li>)}</ul> : <Vazio titulo="Nenhuma avaliação ainda" acao={<button className="b" onClick={() => ir('pedidos', { filtro: 'entregue' })}>{cliente ? 'Ver meus pedidos' : 'Ver pedidos entregues'}</button>}>{cliente ? 'Quando um pedido for entregue, você pode avaliar por lá.' : 'Quem tem conta pode avaliar depois da entrega.'}</Vazio>}
    {aberto && <Cuidar a={aberto} fechar={() => setA(null)} />}</>
}
