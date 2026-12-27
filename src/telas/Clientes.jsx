import { useEffect, useState } from 'react'
import { KeyRound, MessageCircle, Pencil, Plus } from 'lucide-react'
import { chamar, useDados } from '../conexao.js'
import { Cabeca } from '../bento.jsx'
import { Campo, Chave, Etapa, Espera, Folha, Vazio, data, perguntar, plural, reais, useAcao, useForm } from '../ui.jsx'
import { enderecoDe, foneCompleto, linkZap, mostraFone, separarContato, soFone } from '../lib/telefone.js'
import { acharNomes } from '../lib/kuro.js'

const LIMPA = { telefone: '', email: '', cep: '', endereco: '', bairro: '', cidade: '', uf: '' }
/** O pedaço "quem é o cliente" de um pedido. */
export const deCliente = (c) => ({ cliente_id: c.id, usuario_id: c.usuario_id || '', cliente: c.nome, ficha: { ...Object.fromEntries(Object.keys(LIMPA).map((k) => [k, c[k] || ''])), nome: c.nome, telefone: mostraFone(c.telefone) } })
export const semCliente = (p) => { const x = separarContato(p?.contato); return { cliente_id: null, usuario_id: p?.usuario_id || '', cliente: p?.cliente || '', ficha: { ...LIMPA, nome: p?.cliente || '', telefone: mostraFone(x.telefone), email: x.email } } }

/** Digitou um telefone já cadastrado, o resto se preenche. */
export function CamposCliente({ f, mudar, curto }) {
  const { dados } = useDados('clientes'); const atual = dados?.find((c) => c.id === f.cliente_id)
  const ficha = (d) => mudar((a) => ({ ficha: { ...a.ficha, ...d } })); const c = (k) => ({ value: f.ficha[k], onChange: (e) => ficha({ [k]: e.target.value }) })
  const procurar = (v) => {
    if (!dados || !foneCompleto(v)) return
    const x = dados.find((k) => k.telefone === soFone(v)); if (x) { if (x.id !== f.cliente_id) mudar(deCliente(x)) }
    else if (atual?.telefone) mudar({ ...semCliente(), ficha: { ...LIMPA, nome: '', telefone: v } }) // número de outra pessoa: começa um cadastro novo
  }
  // O celular tem 11 números. Com 10 pode faltar um, então espera sair do campo.
  const digitar = (v) => { ficha({ telefone: v }); if (v.replace(/\D/g, '').length >= 11) procurar(v) }
  return <>
    <Campo nome="Telefone (WhatsApp)" dica="Se já for cliente, o resto se preenche."><input type="tel" inputMode="tel" autoComplete="off" placeholder="(11) 90000-0000" value={f.ficha.telefone} onChange={(e) => digitar(e.target.value)} onBlur={(e) => procurar(e.target.value)} /></Campo>
    <Campo nome="Ou escolha na lista"><select value={f.cliente_id || ''} onChange={(e) => { const x = dados?.find((k) => k.id === Number(e.target.value)); mudar(x ? deCliente(x) : semCliente()) }}><option value="">Cliente novo</option>{[...(dados || [])].sort((a, b) => a.nome.localeCompare(b.nome)).map((x) => <option key={x.id} value={x.id}>{x.nome}{x.telefone ? `, ${mostraFone(x.telefone)}` : ''}</option>)}</select></Campo>
    {atual && <p className="ja-cliente largo" role="status"><strong>{atual.nome} já é cliente.</strong> {atual.pedidos ? `${plural(atual.pedidos, 'pedido', 'pedidos')} até agora. ` : ''}O que você mudar aqui também muda no cadastro.</p>}
    <Campo nome="Nome do cliente"><input required value={f.cliente} onChange={(e) => { const v = e.target.value; mudar((a) => ({ cliente: v, ficha: { ...a.ficha, nome: v } })) }} /></Campo><Campo nome="E-mail"><input type="email" autoComplete="off" {...c('email')} /></Campo>
    {!curto && <Endereco c={c} />}</>
}
const Endereco = ({ c }) => <><Campo nome="Endereço" dica="Rua, número e complemento." largo><input autoComplete="off" {...c('endereco')} /></Campo><Campo nome="Bairro"><input autoComplete="off" {...c('bairro')} /></Campo><Campo nome="CEP"><input inputMode="numeric" autoComplete="off" {...c('cep')} /></Campo><Campo nome="Cidade"><input autoComplete="off" {...c('cidade')} /></Campo><Campo nome="Estado"><input maxLength={2} placeholder="SP" autoComplete="off" {...c('uf')} /></Campo></>

function FormCliente({ x, nome = '', fechar, pronto }) {
  const [f, , c] = useForm(x ? { ...x, telefone: mostraFone(x.telefone) } : { ...LIMPA, nome, notas: '' }); const [rodar, ocupado] = useAcao()
  const enviar = (e) => { e.preventDefault(); rodar(async () => { const d = Object.fromEntries(['nome', 'notas', ...Object.keys(LIMPA)].map((k) => [k, f[k]])); const r = await chamar(x ? 'PUT' : 'POST', x ? `clientes/${x.id}` : 'clientes', d); pronto(x?.id || r.id) }, x ? 'Cadastro salvo' : 'Cliente cadastrado') }
  return <Folha titulo={x ? `Editar ${x.nome}` : 'Novo cliente'} fechar={fechar} larga><form className="grade" onSubmit={enviar}>
    <Campo nome="Nome"><input required autoFocus {...c('nome')} /></Campo><Campo nome="Telefone (WhatsApp)" dica="É por ele que o app reconhece a pessoa."><input type="tel" autoComplete="off" placeholder="(11) 90000-0000" {...c('telefone')} /></Campo><Campo nome="E-mail"><input type="email" autoComplete="off" {...c('email')} /></Campo><Endereco c={c} />
    <Campo nome="Anotações" dica="O cliente não vê." largo><textarea rows={2} {...c('notas')} /></Campo><div className="rodape"><button className="b forte" disabled={ocupado}>{x ? 'Salvar cadastro' : 'Cadastrar cliente'}</button></div></form></Folha>
}

const sugestao = (n) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, '').trim().split(/\s+/).slice(0, 2).join('.')
function Login({ x, fechar }) {
  const [f, mudar, c] = useForm({ usuario: sugestao(x.nome), senha: '', ativo: x.login?.ativo ?? true }); const [rodar, ocupado] = useAcao()
  return <Folha titulo={x.login ? `Login de ${x.nome}` : `Criar login para ${x.nome}`} fechar={fechar} estreita><form className="pilha" onSubmit={(e) => { e.preventDefault(); rodar(async () => { await chamar('POST', `clientes/${x.id}/login`, f); fechar() }, x.login ? 'Login atualizado' : 'Login criado. Passe o usuário e a senha para o cliente.') }}>
    {x.login ? <p>Usuário: <strong className="copiavel">{x.login.usuario}</strong></p> : <><p className="nota">Com o login, a pessoa vê só os próprios pedidos, tickets e avaliações.</p><Campo nome="Nome de usuário" dica="Sem espaço nem acento."><input required autoCapitalize="none" autoComplete="off" {...c('usuario')} /></Campo></>}
    <Campo nome={x.login ? 'Senha nova (deixe vazio para manter)' : 'Senha inicial'} dica={x.login ? 'Trocar a senha desconecta os aparelhos da pessoa.' : 'Pelo menos 8 caracteres. A pessoa pode trocar depois.'}><input type="text" autoComplete="off" minLength={8} required={!x.login} {...c('senha')} /></Campo>
    {x.login && <Chave ligada={f.ativo} mudar={(v) => mudar({ ativo: v })}>Pode entrar no app</Chave>}<button className="b forte" disabled={ocupado}>{x.login ? 'Salvar login' : 'Criar login'}</button></form></Folha>
}

function Perfil({ id, eu, ir, fechar }) {
  const { dados: x, erro, recarregar } = useDados(`clientes/${id}`); const [sub, setS] = useState(null); const [rodar, ocupado] = useAcao(); const dono = eu.papel === 'dono'
  const voltar = () => { setS(null); recarregar() }
  if (!x) return <Folha titulo="Cliente" fechar={fechar}><Espera erro={erro} recarregar={recarregar} /></Folha>
  if (sub === 'editar') return <FormCliente x={x} fechar={() => setS(null)} pronto={voltar} />
  if (sub === 'login') return <Login x={x} fechar={voltar} />
  const linhas = [['Telefone', mostraFone(x.telefone)], ['E-mail', x.email], ['Endereço', enderecoDe(x)], ['Anotações', x.notas]]; const zap = linkZap(x.telefone)
  return <Folha titulo={x.nome} fechar={fechar} larga>
    <ul className="itens ficha">{linhas.map(([n, v]) => <li key={n}><span>{n}</span>{v ? <strong className="copiavel">{v}</strong> : <button type="button" className="liga" onClick={() => setS('editar')}>Adicionar</button>}</li>)}
      <li><span>Login no app</span>{x.login ? <strong>{x.login.usuario}{!x.login.ativo && ' (bloqueado)'}</strong> : <span>Sem login</span>}</li>
      <li className="total"><span>Comprou</span><strong>{reais(x.total)}</strong></li>{x.falta > 0 && <li><span>Falta pagar</span><strong className="neg">{reais(x.falta)}</strong></li>}</ul>
    <div className="acoes"><button className="b forte" onClick={() => ir('pedidos', { criar: true, cliente: x.id })}><Plus size={17} />Novo pedido</button><button className="b" onClick={() => setS('editar')}><Pencil size={16} />Editar cadastro</button>{dono && <button className="b" onClick={() => setS('login')}><KeyRound size={16} />{x.login ? 'Senha e acesso' : 'Criar login'}</button>}{zap && <a className="b" href={zap} target="_blank" rel="noreferrer"><MessageCircle size={17} />WhatsApp</a>}
      {dono && !x.login && !x.lista.length && <button className="b neg" disabled={ocupado} onClick={async () => (await perguntar(`Apagar ${x.nome}?`, 'O cadastro não tem pedidos e não dá para recuperar depois.', 'Apagar cliente', true)) && rodar(async () => { await chamar('DELETE', `clientes/${x.id}`); fechar() }, 'Cliente apagado')}>Apagar</button>}</div>
    <h3>{x.lista.length ? plural(x.lista.length, 'pedido', 'pedidos') : 'Pedidos'}</h3>
    {x.lista.length ? <ul className="linhas">{x.lista.map((p) => <li key={p.id}><button onClick={() => ir('pedidos', { id: p.id })}><small className="num">{p.id}</small><span className="cresce"><strong>{p.nome}</strong><small>{data(p.criado)}{p.falta > 0 && `, falta ${reais(p.falta)}`}</small></span><strong>{reais(p.total)}</strong><Etapa e={p.estado} /></button></li>)}</ul> : <p className="nota">Nenhum pedido ainda. O primeiro aparece aqui.</p>}</Folha>
}

/** Todos os clientes. O telefone identifica cada um. */
export function Clientes({ eu, ir, tela }) {
  const { dados, erro, recarregar } = useDados('clientes'); const [busca, setB] = useState(tela.busca || ''); const [ver, setV] = useState(tela.id || null); const [novo, setN] = useState(!!tela.criar)
  useEffect(() => { if (tela.id) setV(tela.id) }, [tela])
  if (!dados) return <Espera erro={erro} recarregar={recarregar} />
  const sem = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); const q = sem(busca.trim()); const n = q.replace(/\D/g, ''); const parecidos = tela.busca && busca === tela.busca ? new Set(acharNomes(dados, busca).map((c) => c.id)) : null
  const l = dados.filter((c) => parecidos?.has(c.id) || sem(`${c.nome} ${c.email} ${c.cidade}`).includes(q) || (n.length > 2 && !/[a-z]/.test(q) && c.telefone.includes(n)))
  const botao = <button className="b forte" onClick={() => setN(true)}><Plus size={17} />Novo cliente</button>
  return <><Cabeca titulo="Clientes" sub={dados.length ? plural(dados.length, 'cliente', 'clientes') : null}>{botao}</Cabeca>
    {dados.length > 0 && <div className="barra"><input type="search" autoFocus={!!tela.busca} aria-label="Buscar cliente" placeholder="Nome ou telefone" value={busca} onChange={(e) => setB(e.target.value)} /></div>}
    {l.length ? <ul className="linhas grandes">{l.map((c) => <li key={c.id}><button onClick={() => setV(c.id)}><i className="iniciais" aria-hidden>{c.nome.trim()[0]?.toUpperCase()}</i><span className="cresce"><strong>{c.nome}</strong><small>{[mostraFone(c.telefone) || c.email || 'sem telefone', c.cidade, c.conta && 'tem login'].filter(Boolean).join(', ')}</small></span>{c.ultimo && <small>último em {data(c.ultimo)}</small>}<span className="valor"><strong>{reais(c.total)}</strong><small>{plural(c.pedidos, 'pedido', 'pedidos')}</small></span></button></li>)}</ul>
      : <Vazio titulo={busca ? 'Ninguém com esses dados' : 'Nenhum cliente ainda'} acao={busca ? <button className="b" onClick={() => setB('')}>Limpar busca</button> : botao}>{!busca && 'Cadastre aqui ou crie um pedido: o cliente entra na lista junto.'}</Vazio>}
    {novo && <FormCliente nome={tela.nomeCliente} fechar={() => setN(false)} pronto={(id) => { setN(false); recarregar(); setV(id) }} />}
    {ver && <Perfil key={ver} id={ver} eu={eu} ir={ir} fechar={() => { setV(null); if (tela.id) ir('clientes'); recarregar() }} />}</>
}
