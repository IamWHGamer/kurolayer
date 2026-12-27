import { useEffect, useState } from 'react'
import { Plus, Smartphone } from 'lucide-react'
import { iphone } from '../aparelho.js'
import { chamar, useDados } from '../conexao.js'
import { Cabeca } from '../bento.jsx'
import { Campo, Chave, Espera, Filtros, Folha, aviso, data, perguntar, plural, useAcao, useForm } from '../ui.jsx'
import { Reservas } from './Acesso.jsx'
import { Operadores } from './Gestao.jsx'

const PAPEL = { dono: 'Dono', equipe: 'Equipe', cliente: 'Cliente' }
function FormUsuario({ u, fechar }) {
  const [f, mudar, c] = useForm(u ? { ...u, ativo: !!u.ativo, senha: '' } : { nome: '', usuario: '', senha: '', papel: 'equipe', contato: '', ativo: true }); const [rodar, ocupado] = useAcao()
  return <Folha titulo={u ? u.nome : 'Novo usuário'} fechar={fechar}><form className="pilha" onSubmit={(e) => { e.preventDefault(); rodar(async () => { await chamar(u ? 'PUT' : 'POST', u ? `usuarios/${u.id}` : 'usuarios', f); fechar() }, u ? 'Usuário atualizado' : 'Usuário criado') }}>
    {!u ? <p className="nota">Cuida de pedidos, clientes, filamentos, projetos e tickets. Não vê lucro, custos nem usuários. O login dos clientes você cria em Clientes.</p> : <><Filtros rotulo="Tipo de acesso" valor={f.papel} mudar={(v) => mudar({ papel: v })} opcoes={[['cliente', 'Cliente'], ['equipe', 'Equipe']]} /><p className="nota">{f.papel === 'cliente' ? 'Vê a vitrine e só os próprios pedidos, tickets e avaliações.' : 'Cuida de pedidos, clientes, filamentos, projetos e tickets. Não vê lucro, custos nem usuários.'}</p></>}
    <Campo nome="Nome"><input required {...c('nome')} /></Campo>{!u && <Campo nome="Nome de usuário" dica="Sem espaço nem acento."><input required autoCapitalize="none" {...c('usuario')} /></Campo>}<Campo nome="WhatsApp ou e-mail"><input {...c('contato')} /></Campo>
    <Campo nome={u ? 'Nova senha (deixe vazio para manter)' : 'Senha inicial'} dica={u ? 'Trocar a senha desconecta todos os aparelhos da pessoa.' : 'Pelo menos 8 caracteres. A pessoa pode trocar depois.'}><input type="text" autoComplete="off" minLength={8} required={!u} {...c('senha')} /></Campo>
    {u && <Chave ligada={f.ativo} mudar={(v) => mudar({ ativo: v })}>Pode entrar no app</Chave>}<button className="b forte" disabled={ocupado}>{u ? 'Salvar usuário' : 'Criar usuário'}</button></form></Folha>
}
export function Usuarios({ recarregar: abrirDeNovo }) {
  const { dados, erro, recarregar } = useDados('usuarios'); const [aberto, setA] = useState(null)
  if (!dados) return <Espera erro={erro} recarregar={recarregar} />
  return <><Cabeca titulo="Usuários"><button className="b forte" onClick={() => setA({})}><Plus size={18} />Novo usuário</button></Cabeca>
    <ul className="linhas grandes">{dados.map((u) => <li key={u.id}><button disabled={u.papel === 'dono'} onClick={() => setA(u)}><span className="cresce"><strong>{u.nome}</strong><small>{[u.usuario, u.contato, plural(u.aparelhos, 'aparelho conectado', 'aparelhos conectados'), u.pedidos > 0 && plural(u.pedidos, 'pedido', 'pedidos')].filter(Boolean).join(', ')}</small></span>{!u.ativo && <span className="etapa cancelado">Desativado</span>}<span className="etapa">{PAPEL[u.papel]}</span></button></li>)}</ul>
    <Operadores entrarNoBalcao={abrirDeNovo} />
    {aberto && <FormUsuario u={aberto.id ? aberto : null} fechar={() => setA(null)} />}</>
}

function PedirSenha({ titulo, texto, acao, fechar, children }) {
  const [senha, setS] = useState(''); const [r, setR] = useState(null); const [rodar, ocupado] = useAcao()
  return <Folha titulo={titulo} fechar={fechar} estreita>{r ? children(r) : <form className="pilha" onSubmit={(e) => { e.preventDefault(); rodar(async () => setR(await acao(senha))) }}><p>{texto}</p><Campo nome="Sua senha"><input type="password" required autoFocus autoComplete="current-password" value={senha} onChange={(e) => setS(e.target.value)} /></Campo><button className="b forte" disabled={ocupado}>Confirmar senha</button></form>}</Folha>
}
function QR({ p, fechar, celulares }) {
  const [img, setI] = useState(null); const { dados } = useDados('eu')
  useEffect(() => { import('qrcode').then((q) => q.toDataURL(`camada://parear?t=${p.token}&e=${p.enderecos.join(',')}`, { width: 520, margin: 2, color: { dark: '#000000' } })).then(setI) }, [p])
  const chegou = dados && dados.sessoes.filter((s) => s.tipo === 'iphone').length > celulares
  if (chegou) return <><p>iPhone conectado. Os próximos códigos de login aparecem nele.</p><button className="b forte" onClick={fechar}>Fechar</button></>
  return <div className="qr">{img && <img src={img} alt="QR code para conectar o iPhone" />}<p>Abra o KuroLayer no iPhone e toque em Ler QR code. {p.fora ? 'Com o Tailscale ligado nos dois, funciona de qualquer lugar.' : 'Os dois precisam estar no mesmo Wi-Fi.'}</p><p className="nota">Vale por 5 minutos e uma vez só. Endereço deste PC: {p.enderecos[0]?.replace('http://', '')}</p></div>
}
function Senha({ fechar }) {
  const [f, , c] = useForm({ atual: '', nova: '', repetir: '' }); const [rodar, ocupado] = useAcao()
  return <Folha titulo="Trocar senha" fechar={fechar} estreita><form className="pilha" onSubmit={(e) => { e.preventDefault(); if (f.nova !== f.repetir) return aviso('As duas senhas novas estão diferentes.', true); rodar(async () => { await chamar('POST', 'eu/senha', f); fechar() }, 'Senha trocada. Os outros aparelhos foram desconectados.') }}><Campo nome="Senha atual"><input type="password" required autoComplete="current-password" {...c('atual')} /></Campo><Campo nome="Senha nova"><input type="password" minLength={8} required autoComplete="new-password" {...c('nova')} /></Campo><Campo nome="Repita a senha nova"><input type="password" required autoComplete="new-password" {...c('repetir')} /></Campo><button className="b forte" disabled={ocupado}>Trocar senha</button></form></Folha>
}

/** Mostra se o PC já pode ser alcançado de fora e, se não, como resolver. */
function ForaDeCasa() {
  const { dados: d, recarregar } = useDados('eu/enderecos'); if (!d) return null
  return <section><h2>Usar o iPhone fora de casa</h2>
    {d.fora ? <><p className="pos" role="status">Pronto neste PC.</p><p>No iPhone, deixe o Tailscale ligado com a mesma conta daqui. O KuroLayer escolhe o caminho sozinho.</p><p className="nota">Antes de sair, abra o KuroLayer do iPhone uma vez no Wi-Fi de casa para ele aprender o caminho.</p></>
      : <><p>O Tailscale cria uma ligação particular e criptografada entre o iPhone e este PC, pelo 4G ou por outro Wi-Fi.</p><ol className="passos-t"><li>Instale o Tailscale neste PC e entre com uma conta sua.</li><li>Instale o Tailscale no iPhone, pela App Store, e entre com a mesma conta.</li><li>Abra o KuroLayer do iPhone uma vez no Wi-Fi de casa.</li></ol><p className="nota">O plano grátis é para uso não comercial. Para empresa, veja os planos no site deles.</p><div className="acoes"><a className="b forte" href="https://tailscale.com/download/windows" target="_blank" rel="noreferrer">Baixar o Tailscale</a><button className="b" onClick={recarregar}>Já liguei, conferir</button></div></>}
  </section>
}

function Dados({ u, recarregar }) {
  const [f, , c] = useForm({ nome: u.nome, contato: u.contato }); const [rodar, ocupado] = useAcao()
  return <form className="grade" onSubmit={(e) => { e.preventDefault(); rodar(async () => { await chamar('PUT', 'eu', f); recarregar() }, 'Dados salvos') }}><Campo nome="Nome"><input required {...c('nome')} /></Campo><Campo nome="WhatsApp ou e-mail"><input {...c('contato')} /></Campo><div className="rodape"><button className="b" disabled={ocupado}>Salvar dados</button></div></form>
}
export function Conta({ eu, sair, recarregar: abrirDeNovo }) {
  const { dados: d, erro, recarregar } = useDados('eu'); const [sub, setS] = useState(null); const [rodar] = useAcao(); const [nCel, setN] = useState(0)
  if (!d) return <Espera erro={erro} recarregar={recarregar} />
  const unico = eu.papel === 'dono' && d.sessoes.length === 1
  return <div className="estreito"><Cabeca titulo="Minha conta" sub={`${eu.usuario}, ${PAPEL[eu.papel].toLowerCase()}`} />
    <Dados u={d.usuario} recarregar={abrirDeNovo} />
    {!iphone && <section className="caixa celular"><Smartphone size={26} /><div><h2>{d.sessoes.some((s) => s.tipo === 'iphone') ? 'Seu iPhone está conectado' : 'Conecte seu iPhone'}</h2><p>{eu.papel === 'dono' ? 'Todo login novo pede um código que aparece no seu iPhone, protegido por Face ID ou pela senha do aparelho.' : 'Com o app no iPhone, você vê seus próprios códigos de login.'}</p><button className="b forte" onClick={() => { setN(d.sessoes.filter((s) => s.tipo === 'iphone').length); setS('qr') }}>{d.sessoes.some((s) => s.tipo === 'iphone') ? 'Conectar outro iPhone' : 'Conectar iPhone'}</button></div></section>}
    {!iphone && eu.papel === 'dono' && <ForaDeCasa />}
    <section><h2>Onde você está conectado</h2><ul className="itens">{d.sessoes.map((s) => <li key={s.id}><span>{s.aparelho}<small>{s.id === d.sessao ? 'este aparelho' : `usado em ${data(s.visto)}`}</small></span>{s.id !== d.sessao && <button className="liga neg" onClick={() => rodar(() => chamar('DELETE', `eu/sessoes/${s.id}`), 'Aparelho desconectado')}>Desconectar</button>}</li>)}</ul></section>
    <section><h2>Segurança</h2><p>{plural(d.reservas, 'código reserva disponível', 'códigos reserva disponíveis')} para entrar sem o celular.</p><div className="acoes"><button className="b" onClick={() => setS('reservas')}>Gerar códigos reserva</button><button className="b" onClick={() => setS('senha')}>Trocar senha</button><button className="b neg" onClick={async () => (await perguntar('Sair da conta?', unico ? `Este é o único aparelho conectado. Para voltar, você vai precisar de um código reserva, e ${d.reservas ? `restam ${d.reservas}` : 'não resta nenhum. Gere novos antes de sair'}.` : 'Para voltar, vai precisar da senha e do código do celular.', 'Sair', true)) && sair()}>Sair</button></div></section>
    {sub === 'senha' && <Senha fechar={() => setS(null)} />}
    {sub === 'reservas' && <PedirSenha titulo="Códigos reserva" texto="Os códigos antigos deixam de valer." acao={(senha) => chamar('POST', 'eu/reservas', { senha })} fechar={() => setS(null)}>{(r) => <Reservas codigos={r.reservas} pronto={() => setS(null)} />}</PedirSenha>}
    {sub === 'qr' && <PedirSenha titulo="Conectar iPhone" texto="Confirme que é você para mostrar o QR code." acao={(senha) => chamar('POST', 'eu/parear', { senha })} fechar={() => setS(null)}>{(r) => <QR p={r} celulares={nCel} fechar={() => setS(null)} />}</PedirSenha>}
  </div>
}
