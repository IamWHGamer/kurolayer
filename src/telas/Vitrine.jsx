import { useState } from 'react'
import { AtSign, Clock, Mail, MapPin, MessageCircle, Music2, Play, Search } from 'lucide-react'
import { chamar, fotoUrl, useDados } from '../conexao.js'
import { Campo, Espera, Camadas, Estrelas, Filtros, Fios, Folha, Garra, Vazio, pintura, plural, reais, useAcao, useForm } from '../ui.jsx'

function Pedir({ p, eu, fechar, ir }) {
  const [f, , c] = useForm({ quantidade: 1, nome: '', contato: '', recado: '' }); const [feito, setF] = useState(null); const [rodar, ocupado] = useAcao()
  if (feito) return <Folha titulo="Pedido enviado" fechar={fechar} estreita><p>Anotamos aqui como pedido {feito}. Primeiro a gente confirma que consegue fazer. Depois disso, o Pix e o cartão aparecem no pedido.</p>
    <div className="acoes">{eu ? <button className="b forte" onClick={() => ir('pedidos')}>Acompanhar pedido</button> : <button className="b forte" onClick={fechar}>Certo</button>}</div></Folha>
  return <Folha titulo={p.nome} fechar={fechar} larga><div className="produto">
    {p.foto ? <img src={fotoUrl(p.foto)} alt={p.nome} /> : <Camadas p={p} />}
    <form onSubmit={(e) => { e.preventDefault(); rodar(async () => setF((await chamar('POST', 'vitrine/pedido', { ...f, projeto_id: p.id })).id)) }}>
      <strong className="preco">{reais(p.preco)}</strong>{p.descricao && <p className="desc">{p.descricao}</p>}
      {p.cores.length > 0 && <p className="cores">{p.cores.map((x, i) => <span key={i}><i style={{ background: pintura(x) }} />{x.material} {x.cor}</span>)}</p>}
      <p className={p.pronta ? 'pos' : 'nota'}>{p.pronta ? 'Pronta entrega' : `Feita em até ${plural(p.prazo_dias, 'dia', 'dias')}`}</p>
      <Campo nome="Quantidade"><input type="number" min="1" max="500" required {...c('quantidade')} /></Campo>
      {!eu && <Campo nome="Seu nome"><input required autoComplete="name" {...c('nome')} /></Campo>}
      {!eu?.contato && <Campo nome="WhatsApp ou e-mail" dica="É por aqui que confirmamos o pedido."><input required {...c('contato')} /></Campo>}
      <Campo nome="Recado (opcional)"><textarea rows={2} placeholder="Outra cor, tamanho, um nome gravado…" {...c('recado')} /></Campo>
      <button className="b forte" disabled={ocupado}>Pedir por {reais(p.preco * (Number(f.quantidade) || 1))}</button>
    </form></div></Folha>
}

export function Vitrine({ eu, ir }) {
  const { dados: d, erro, recarregar } = useDados('vitrine'); const [cat, setC] = useState(''); const [busca, setB] = useState(''); const [ordem, setO] = useState(''); const [aberto, setA] = useState(null)
  if (!d) return <Espera erro={erro} recarregar={recarregar} />
  const cats = [...new Set(d.projetos.map((p) => p.categoria).filter(Boolean))]; const sem = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); const termos = sem(busca).split(/\s+/).filter(Boolean)
  const lista = d.projetos.filter((p) => (!cat || p.categoria === cat) && termos.every((t) => sem(`${p.nome} ${p.descricao} ${p.categoria} ${p.cores.map((x) => `${x.cor} ${x.material}`).join(' ')}`).includes(t))).sort((a, b) => (ordem === 'menor' ? a.preco - b.preco : ordem === 'maior' ? b.preco - a.preco : ordem === 'pronta' ? b.pronta - a.pronta : 0)); const k = d.contato
  const zap = k.whatsapp.replace(/\D/g, ''); const insta = k.instagram.replace(/^@|.*instagram\.com\//g, '').replace(/\/.*$/, '')
  const tk = (k.tiktok || '').replace(/.*tiktok\.com\//, '').replace(/^@/, '').replace(/[/?].*$/, ''); const yt = (k.youtube || '').replace(/^https?:\/\/(www\.)?youtube\.com\//, '').replace(/^@/, '')
  const rolar = (id) => document.getElementById(id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  const temContato = Object.values(k).some(Boolean)
  return <div className="vitrine">
    <header className="fachada"><i className="selo-area" aria-hidden><Garra /></i><div><h1>{d.frase || d.empresa}</h1>{d.nota.total > 0 && <p className="media"><Estrelas n={Math.round(d.nota.media)} /> {String(d.nota.media).replace('.', ',')} em {plural(d.nota.total, 'avaliação', 'avaliações')}</p>}<div className="acoes">{temContato && <button className="b forte" onClick={() => rolar('contato')}>Falar com a gente</button>}</div></div></header>
    {d.projetos.length > 0 && <div className="leitor"><Search size={20} /><input type="search" aria-label="Buscar peças" placeholder="Buscar peças" value={busca} onChange={(e) => setB(e.target.value)} /><select aria-label="Ordem" value={ordem} onChange={(e) => setO(e.target.value)}><option value="">Mais novas</option><option value="pronta">Pronta entrega</option><option value="menor">Menor preço</option><option value="maior">Maior preço</option></select></div>}
    {cats.length > 1 && <Filtros rotulo="Categoria" valor={cat} mudar={setC} opcoes={[['', 'Tudo'], ...cats.map((x) => [x, x])]} />}
    {lista.length ? <ul className="produtos" id="pecas">{lista.map((p) => <li key={p.id}><button onClick={() => setA(p)}>{p.foto ? <img src={fotoUrl(p.foto)} alt="" loading="lazy" /> : <Camadas p={p} />}<Fios cores={p.cores} /><strong>{reais(p.preco)}</strong><span className="nome">{p.nome}</span><small className={p.pronta ? 'pos' : ''}>{p.pronta ? 'Pronta entrega' : `Feita em até ${plural(p.prazo_dias, 'dia', 'dias')}`}</small></button></li>)}</ul>
      : d.projetos.length ? <Vazio titulo="Nenhuma peça combina" acao={<button className="b" onClick={() => { setB(''); setC('') }}>Ver todas as peças</button>}>Tente outra palavra ou outra categoria.</Vazio> : <Vazio titulo="A loja ainda está vazia" acao={eu && eu.papel !== 'cliente' && <button className="b forte" onClick={() => ir('projetos')}>Publicar um projeto</button>}>Os projetos publicados aparecem aqui com foto e preço.</Vazio>}
    {d.avaliacoes.length > 0 && <section><h2>Quem já comprou</h2><ul className="falas">{d.avaliacoes.map((a) => <li key={a.id}><Estrelas n={a.estrelas} />{a.texto && <p>{a.texto}</p>}<small>{a.nome}</small>{a.resposta && <blockquote>{a.resposta}<small>{d.empresa}</small></blockquote>}</li>)}</ul></section>}
    <section className="contato" id="contato"><h2>Fale com a gente</h2>{temContato ? <ul>
      {zap && <li><MessageCircle size={19} /><a href={`https://wa.me/${zap.length <= 11 ? '55' + zap : zap}`} target="_blank" rel="noreferrer">WhatsApp {k.whatsapp}</a></li>}
      {k.email && <li><Mail size={19} /><a href={`mailto:${k.email}`}>{k.email}</a></li>}
      {insta && <li><AtSign size={19} /><a href={`https://instagram.com/${encodeURIComponent(insta)}`} target="_blank" rel="noreferrer">Instagram @{insta}</a></li>}
      {tk && <li><Music2 size={19} /><a href={`https://www.tiktok.com/@${encodeURIComponent(tk)}`} target="_blank" rel="noreferrer">TikTok @{tk}</a></li>}
      {yt && <li><Play size={19} /><a href={`https://www.youtube.com/${/^(channel|c|user)\//.test(yt) ? yt : `@${encodeURIComponent(yt)}`}`} target="_blank" rel="noreferrer">YouTube {yt.replace(/^channel\//, '')}</a></li>}
      {k.endereco && <li><MapPin size={19} />{k.endereco}</li>}{k.horario && <li><Clock size={19} />{k.horario}</li>}
    </ul> : <p>{eu?.papel === 'dono' ? <button className="liga" onClick={() => ir('ajustes')}>Coloque seus contatos em Configurações</button> : 'Os contatos ainda não foram cadastrados.'}</p>}</section>
    {aberto && <Pedir p={aberto} eu={eu} ir={ir} fechar={() => setA(null)} />}
  </div>
}
