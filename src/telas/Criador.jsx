import { useEffect, useMemo, useState } from 'react'
import { CalendarPlus, ChevronLeft, ChevronRight, ExternalLink, Lightbulb, Plus, RefreshCw, Search } from 'lucide-react'
import { chamar, useDados } from '../conexao.js'
import { BarraPerfis, usePerfil } from './Perfis.jsx'
import { DIAS, DICAS, ESTADOS_C, FORMATOS, MINIMO, PLATAFORMAS, datasProximas, localISO, meusResultados, notas, proximos, tabelaDe } from '../lib/criador.js'
import { Cabeca, Esqueleto } from '../bento.jsx'
import { hojeISO, Foto } from '../ui.jsx'
import { Campo, Chave, Espera, Filtros, Folha, Vazio, aviso, data, perguntar, plural, useAcao, useForm } from '../ui.jsx'

const dia = (iso) => iso.slice(0, 10); const hora = (iso) => { const [h, m] = iso.slice(11, 16).split(':'); return m === '00' ? `${Number(h)}h` : `${Number(h)}h${m}` }
export const curto = (n) => (n == null ? '' : n >= 1e6 ? `${(n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi` : n >= 1e4 ? `${Math.round(n / 1e3)} mil` : n.toLocaleString('pt-BR'))
export function quandoFala(iso) {
  const h = localISO(new Date()).slice(0, 10); const a = localISO(new Date(Date.now() + 864e5)).slice(0, 10); const d = dia(iso)
  return `${d === h ? 'hoje' : d === a ? 'amanhã' : `${DIAS[new Date(iso).getDay()]}, ${data(d)}`} às ${hora(iso)}`
}
export const nomeConta = (c) => (c ? `${c.nome}, ${PLATAFORMAS[c.plataforma].nome}` : '')
export const minhas = (d) => d.contas.filter((c) => c.uso !== 'referencia')
const Fora = ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}<ExternalLink size={14} aria-hidden /></a>

// ---------- janelas ----------
export function Postagem({ d, p = {}, fechar }) {
  const contas = minhas(d); const novo = !p.id
  const [f, mudar, c] = useForm({ conta_id: contas[0]?.id || '', conteudo_id: '', titulo: '', formato: 'curto', quando: '', feito: false, link: '', views: '', curtidas: '', comentarios: '', ...p }); const [rodar, ocupado] = useAcao()
  const conta = contas.find((x) => x.id === Number(f.conta_id)); const livres = useMemo(() => (conta && !f.feito ? proximos({ plataforma: conta.plataforma, formato: f.formato, postagens: d.postagens.filter((x) => x.conta_id === conta.id && x.id !== p.id) }) : []), [conta, f.formato, f.feito, d.postagens, p.id])
  if (!contas.length) return <Folha titulo="Nenhuma conta ainda" fechar={fechar} estreita><p>Cadastre um canal de {d.perfil.nome} em Contas para agendar.</p></Folha>
  const trava = !!p.externo
  return <Folha titulo={novo ? 'Agendar post' : 'Post'} fechar={fechar}><form className="grade" onSubmit={(e) => { e.preventDefault(); rodar(async () => { await chamar(novo ? 'POST' : 'PUT', novo ? 'criador/postagens' : `criador/postagens/${p.id}`, f); fechar() }, novo && !f.feito ? 'Post agendado. O KuroLayer avisa na hora.' : 'Post salvo') }}>
    <Campo nome="Conta"><select {...c('conta_id')} disabled={trava}>{contas.map((x) => <option key={x.id} value={x.id}>{nomeConta(x)}</option>)}</select></Campo>
    <Campo nome="Formato"><select {...c('formato')} disabled={trava}>{Object.entries(FORMATOS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Campo>
    <Campo nome="Ideia"><select value={f.conteudo_id || ''} onChange={(e) => { const x = d.conteudos.find((y) => y.id === Number(e.target.value)); mudar({ conteudo_id: x?.id || '', ...(x && !trava && { titulo: x.titulo, formato: x.formato }) }) }}><option value="">Nenhuma</option>{d.conteudos.map((x) => <option key={x.id} value={x.id}>{x.titulo}</option>)}</select></Campo>
    <Campo nome="Dia e hora"><input type="datetime-local" required {...c('quando')} disabled={trava} /></Campo>
    {livres.length > 0 && <div className="campo largo"><span>Bons horários livres</span><div className="filtros">{livres.map((x) => <button type="button" key={x.quando} aria-pressed={f.quando === x.quando} onClick={() => mudar({ quando: x.quando })}>{quandoFala(x.quando)}</button>)}</div></div>}
    <Campo nome="Título" largo><input required maxLength={200} {...c('titulo')} disabled={trava} /></Campo>
    {!trava && <div className="largo"><Chave ligada={f.feito} mudar={(v) => mudar({ feito: v, ...(v && !f.quando && { quando: localISO(new Date()) }) })}>Já foi postado</Chave></div>}
    {f.feito && !trava ? <><Campo nome="Link" largo><input inputMode="url" {...c('link')} /></Campo><Campo nome="Visualizações"><input type="number" min="0" {...c('views')} /></Campo><Campo nome="Curtidas"><input type="number" min="0" {...c('curtidas')} /></Campo><Campo nome="Comentários"><input type="number" min="0" {...c('comentarios')} /></Campo></> : null}
    {trava && <p className="largo nota">{curto(p.views)} visualizações. Os números vêm do canal. <Fora href={p.link}>Abrir vídeo</Fora></p>}
    <div className="rodape">{!novo && !trava && <button type="button" className="liga neg" onClick={async () => (await perguntar('Apagar este post?', 'Ele some do calendário e do desempenho. O vídeo na plataforma continua lá.', 'Apagar', true)) && rodar(async () => { await chamar('DELETE', `criador/postagens/${p.id}`); fechar() })}>Apagar post</button>}<button className="b forte" disabled={ocupado}>{novo && !f.feito ? 'Agendar post' : 'Salvar post'}</button></div></form></Folha>
}

export function Conteudo({ x = {}, d, fechar }) {
  const { dados: projetos } = useDados('projetos'); const [f, mudar, c] = useForm({ titulo: '', gancho: '', roteiro: '', legenda: '', formato: 'curto', perfil_id: d.perfil.id, estado: 'ideia', projeto_id: '', prazo: '', progresso: 0, falta: '', foto: '', ...x }); const [rodar, ocupado] = useAcao(); const [agendar, setAg] = useState(false)
  const salvar = async () => (f.id ? (await chamar('PUT', `criador/conteudos/${f.id}`, f), f.id) : (await chamar('POST', 'criador/conteudos', f)).id)
  if (agendar) return <Postagem d={{ ...d, conteudos: [{ ...f, id: agendar }, ...d.conteudos.filter((y) => y.id !== agendar)] }} p={{ conteudo_id: agendar, titulo: f.titulo, formato: f.formato, conta_id: minhas(d)[0]?.id }} fechar={fechar} />
  return <Folha titulo={f.id ? (['ideia', 'roteiro'].includes(x.estado) ? 'Ideia' : `Vídeo #${f.id}`) : 'Novo conteúdo'} fechar={fechar} larga><form className="grade" onSubmit={(e) => { e.preventDefault(); rodar(async () => { await salvar(); fechar() }, 'Salvo') }}>
    <Campo nome="Título" largo><input required autoFocus={!x.titulo && !x.foco} maxLength={200} {...c('titulo')} /></Campo>
    <Campo nome="Primeiros segundos" largo><textarea rows={2} placeholder="O que aparece antes de a pessoa pensar em passar o vídeo" {...c('gancho')} /></Campo>
    <Campo nome="Roteiro" largo><textarea rows={x.foco === 'roteiro' ? 16 : 7} autoFocus={x.foco === 'roteiro'} {...c('roteiro')} /></Campo><Campo nome="Legenda e hashtags" largo><textarea rows={3} {...c('legenda')} /></Campo>
    <Campo nome="Etapa"><select {...c('estado')}>{Object.entries(ESTADOS_C).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Campo><Campo nome="Formato"><select {...c('formato')}>{Object.entries(FORMATOS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Campo>
    {f.estado !== 'ideia' && <><Campo nome="Prazo"><input type="date" min={f.id ? undefined : hojeISO()} {...c('prazo')} /></Campo><Campo nome="O que falta"><input maxLength={200} placeholder="Finalizar render" {...c('falta')} /></Campo></>}
    {f.estado === 'editar' && <Campo nome={`Edição: ${f.progresso}%`} largo><input className="faixa-n" type="range" min="0" max="100" step="1" value={f.progresso} onChange={(e) => mudar({ progresso: Number(e.target.value) })} /></Campo>}
    {d.perfis.length > 1 && <Campo nome="Perfil"><select {...c('perfil_id')}>{d.perfis.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Campo>}{!!d.perfis.find((p) => p.id === Number(f.perfil_id))?.loja && <Campo nome="Peça"><select value={f.projeto_id || ''} onChange={(e) => mudar({ projeto_id: Number(e.target.value) || '' })}><option value="">Nenhuma</option>{projetos?.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Campo>}
    {f.estado !== 'ideia' && <div className="campo largo"><span>Imagem do vídeo (opcional)</span><Foto foto={f.foto} mudar={(v) => mudar({ foto: v })} vazio="Escolher imagem" /></div>}
    <div className="rodape">{f.id && <button type="button" className="liga neg" onClick={async () => (await perguntar('Apagar esta ideia?', 'O que está agendado com ela também sai do calendário.', 'Apagar', true)) && rodar(async () => { await chamar('DELETE', `criador/conteudos/${f.id}`); fechar() }, 'Ideia apagada')}>Apagar</button>}{f.legenda && <button type="button" className="b" onClick={() => navigator.clipboard.writeText(f.legenda).then(() => aviso('Legenda copiada'))}>Copiar legenda</button>}<button type="button" className="b" disabled={ocupado || !f.titulo.trim()} onClick={() => rodar(async () => { const id = await salvar(); mudar({ id }); setAg(id) })}><CalendarPlus size={17} />Agendar</button><button className="b forte" disabled={ocupado}>Salvar</button></div></form></Folha>
}

export function Gerador({ d, fechar }) {
  const perfil_id = d.perfil.id; const [formato, setF] = useState(''); const [semente, setS] = useState(() => 1 + Math.floor(Math.random() * 1e8)); const [r, setR] = useState(null); const [feitas, setFeitas] = useState([]); const [rodar, ocupado] = useAcao(); const [abrir, setA] = useState(null)
  useEffect(() => { let vivo = true; chamar('POST', 'criador/ideias', { perfil_id, formato, semente }).then((x) => vivo && setR(x), (e) => aviso(e.message, true)); return () => { vivo = false } }, [perfil_id, formato, semente])
  if (abrir) return <Conteudo d={d} x={abrir} fechar={() => setA(null)} />
  return <Folha titulo={`Ideias para ${d.perfil.nome}`} fechar={fechar} larga>
    <div className="barra"><select aria-label="Formato" value={formato} onChange={(e) => setF(e.target.value)} style={{ width: 'auto' }}><option value="">Todos os formatos</option>{Object.entries(FORMATOS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></div>
    {!d.perfil.loja && r && !r.tem_tema && <p className="pix">Em Editar perfis, escreva os assuntos de {d.perfil.nome}. As ideias passam a falar deles.</p>}
    {!r ? <Espera /> : r.lista.length ? <ul className="ideias">{r.lista.map((i) => <li key={i.titulo + i.modelo}><strong>{i.titulo}</strong><p>{i.gancho}</p><small>{FORMATOS[i.formato]}. {i.motivo}</small><div className="acoes">{feitas.includes(i.titulo) ? <span className="pos">Guardada</span> : <button className="b" disabled={ocupado} onClick={() => rodar(async () => { await chamar('POST', 'criador/conteudos', { ...i, perfil_id, estado: 'ideia' }); setFeitas([...feitas, i.titulo]) })}>Guardar ideia</button>}<button className="liga" onClick={() => setA(i)}>Ver roteiro</button></div></li>)}</ul> : <p className="nota">Nenhum modelo desse formato. Tente outro.</p>}
    <button className="b forte" onClick={() => { setR(null); setS((s) => s + 1) }}><RefreshCw size={17} />Outras ideias</button></Folha>
}

export function JaPostei({ p, conta, fechar }) {
  const [link, setL] = useState(''); const [rodar, ocupado] = useAcao(); const pl = PLATAFORMAS[conta.plataforma]
  return <Folha titulo={p.titulo} fechar={fechar} estreita><form className="pilha" onSubmit={(e) => { e.preventDefault(); rodar(async () => { await chamar('POST', `criador/postagens/${p.id}/feito`, { link, agora: true }); fechar() }, 'Marcado como postado') }}>
    <p>{nomeConta(conta)}, {quandoFala(p.quando)}.</p>{pl.enviar && <p><Fora href={pl.enviar}>Abrir {pl.nome} para enviar</Fora></p>}<Campo nome="Link do post (opcional)"><input inputMode="url" value={link} onChange={(e) => setL(e.target.value)} /></Campo><button className="b forte" disabled={ocupado}>Já postei</button></form></Folha>
}

// ---------- telas ----------
/** Cada tela recebe só o que é do perfil aberto. */
export const comDados = (Tela, rotulo) => function ComDados(p) {
  const { dados, erro, recarregar } = useDados('criador'); const id = usePerfil()
  const d = useMemo(() => { const perfil = dados && (dados.perfis.find((x) => x.id === id) || dados.perfis[0]); if (!perfil) return null; const contas = dados.contas.filter((c) => c.perfil_id === perfil.id); const ids = new Set(contas.map((c) => c.id)); return { ...dados, perfil, contas, conteudos: dados.conteudos.filter((c) => c.perfil_id === perfil.id), postagens: dados.postagens.filter((x) => ids.has(x.conta_id)) } }, [dados, id])
  if (!dados) return erro ? <Espera erro={erro} recarregar={recarregar} /> : <Esqueleto n={5} />
  if (!d) return <><Cabeca titulo="Criador de Conteúdo" /><Vazio titulo="Nenhum perfil ainda" acao={<button className="b forte" onClick={() => p.ir('c_perfis')}><Plus size={18} />Criar perfil</button>}>Crie um para cada canal ou marca. Cada um tem as próprias contas, ideias, calendário e números.</Vazio></>
  return <><BarraPerfis perfis={d.perfis} perfil={d.perfil} pulso={p.pulso} ir={p.ir} rotulo={rotulo} /><Tela key={d.perfil.id} {...p} d={d} /></>
}

export const Ideias = comDados(({ d, tela }) => {
  const [estado, setE] = useState(''); const [abrir, setA] = useState(() => (tela.id && d.conteudos.find((x) => x.id === tela.id)) || (tela.nova ? { titulo: tela.nova === true ? '' : tela.nova } : null)); const [gerar, setG] = useState(false); const [rodar, ocupado] = useAcao(); const ordem = Object.keys(ESTADOS_C)
  const doUso = d.conteudos; const lista = doUso.filter((x) => (estado ? x.estado === estado : x.estado !== 'postado'))
  return <><Cabeca titulo="Roteiros & Ideias"><button className="b" onClick={() => setA({})}><Plus size={18} />Escrever ideia</button><button className="b forte" onClick={() => setG(true)}><Lightbulb size={18} />Gerar ideias</button></Cabeca>
    <div className="barra"><Filtros rotulo="Etapa" valor={estado} mudar={setE} opcoes={[['', 'Em produção'], ...ordem.map((k) => [k, ESTADOS_C[k], doUso.filter((x) => x.estado === k).length])]} /></div>
    {lista.length ? <ul className="linhas grandes">{lista.map((x) => { const prox = ordem[ordem.indexOf(x.estado) + 1]; return <li key={x.id} className="com-acao"><button onClick={() => setA(x)}><span className="cresce"><strong>{x.titulo}</strong><small>{FORMATOS[x.formato]}</small></span><span className={`etapa ${x.estado === 'pronto' ? 'pronto' : ''}`}>{ESTADOS_C[x.estado]}</span></button>{prox && prox !== 'postado' && <button className="b" disabled={ocupado} onClick={() => rodar(() => chamar('POST', `criador/conteudos/${x.id}/etapa`, { estado: prox }))}>Passar para {ESTADOS_C[prox].toLowerCase()}</button>}</li> })}</ul>
      : <Vazio titulo="Nenhuma ideia aqui" acao={<button className="b" onClick={() => setG(true)}>Gerar ideias</button>} />}
    {abrir && <Conteudo key={abrir.id || 'nova'} d={d} x={abrir} fechar={() => setA(null)} />}{gerar && <Gerador d={d} fechar={() => setG(false)} />}</>
})

export const Calendario = comDados(({ d }) => {
  const [mes, setM] = useState(() => { const x = new Date(); return new Date(x.getFullYear(), x.getMonth(), 1) }); const [abrir, setA] = useState(null); const hoje = localISO(new Date()).slice(0, 10)
  const ini = new Date(mes); ini.setDate(1 - ini.getDay()); const dias = Array.from({ length: 42 }, (_, i) => { const x = new Date(ini); x.setDate(x.getDate() + i); return x }); const semanas = dias[35].getMonth() === mes.getMonth() ? dias : dias.slice(0, 35)
  const datas = Object.fromEntries(datasProximas(ini, 45).map((x) => [x.dia, x.nome])); const ids = new Set(minhas(d).map((c) => c.id)); const conta = (id) => d.contas.find((c) => c.id === id)
  useEffect(() => { if (innerWidth <= 760) document.querySelector('.calendario .hoje')?.scrollIntoView({ block: 'center' }) }, [])
  const anda = (n) => setM(new Date(mes.getFullYear(), mes.getMonth() + n, 1))
  return <><Cabeca titulo="Cronograma"><button className="b forte" onClick={() => setA({})}><CalendarPlus size={18} />Agendar post</button></Cabeca>
    <div className="mes-nav"><button className="icone" aria-label="Mês anterior" onClick={() => anda(-1)}><ChevronLeft size={22} /></button><h2>{mes.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</h2><button className="icone" aria-label="Próximo mês" onClick={() => anda(1)}><ChevronRight size={22} /></button></div>
    <div className="calendario">{DIAS.map((x) => <b key={x}>{x.slice(0, 3)}</b>)}{semanas.map((x) => { const k = localISO(x).slice(0, 10); const l = d.postagens.filter((p) => ids.has(p.conta_id) && dia(p.quando) === k).sort((a, b) => a.quando.localeCompare(b.quando)); return <div key={k} className={`${x.getMonth() !== mes.getMonth() ? 'fora' : ''} ${k === hoje ? 'hoje' : ''} ${l.length || datas[k] ? 'tem' : ''}`}>
      <button className="num" aria-label={`Agendar em ${data(k)}`} onClick={() => setA({ quando: `${k}T19:00` })}>{x.getDate()}<span>{DIAS[x.getDay()].slice(0, 3)}</span></button>{datas[k] && <small>{datas[k]}</small>}
      {l.slice(0, 4).map((p) => <button key={p.id} className={`ev ${p.feito ? 'feito' : ''}`} title={`${p.titulo}, ${nomeConta(conta(p.conta_id))}`} onClick={() => setA(p)}>{hora(p.quando)} {p.titulo}</button>)}{l.length > 4 && <small>e mais {l.length - 4}</small>}</div> })}</div>
    {abrir && <Postagem d={d} p={abrir} fechar={() => setA(null)} />}</>
})

export const Horarios = comDados(({ d }) => {
  const opcoes = [['tiktok', 'curto', 'TikTok'], ['instagram', 'curto', 'Instagram'], ['youtube', 'curto', 'YouTube Shorts'], ['youtube', 'longo', 'YouTube longo'], ['twitch', 'live', 'Lives']]; const [k, setK] = useState(0); const [plataforma, formato] = opcoes[k]; const [foco, setFoco] = useState(null); const [abrir, setA] = useState(null)
  const ids = minhas(d).filter((c) => c.plataforma === plataforma).map((c) => c.id); const posts = d.postagens.filter((p) => ids.includes(p.conta_id)); const meus = meusResultados(posts.filter((p) => p.formato === formato)); const g = notas(plataforma, formato, meus); const t = tabelaDe(plataforma, formato)
  const max = Math.max(...g.flat()); const min = Math.min(...g.flat()); const forca = (n) => Math.round(((n - min) / (max - min || 1)) * 100); const livres = proximos({ plataforma, formato, postagens: posts, quantos: 4 }); const ordem = [1, 2, 3, 4, 5, 6, 0]
  return <><Cabeca titulo="Melhores horários" /><div className="abas"><Filtros rotulo="Plataforma" valor={k} mudar={(v) => { setK(v); setFoco(null) }} opcoes={opcoes.map((o, i) => [i, o[2]])} /></div>
    <section className="junto"><div className="calor" onMouseLeave={() => setFoco(null)}><div className="linha-h"><span />{Array.from({ length: 24 }, (_, h) => <span key={h}>{h % 3 ? '' : `${h}h`}</span>)}</div>
      {ordem.map((x) => <div key={x} className="linha-h"><span>{DIAS[x].slice(0, 3)}</span>{g[x].map((n, h) => { const top = t?.horas[x].indexOf(h); return <button key={h} style={{ '--q': `${forca(n)}%`, color: forca(n) > 50 ? undefined : 'var(--tinta)' }} aria-label={`${DIAS[x]} às ${h}h, ${forca(n)} de 100`} onMouseEnter={() => setFoco([x, h])} onFocus={() => setFoco([x, h])} onClick={() => setFoco([x, h])}>{top === 0 ? '1' : ''}</button> })}</div>)}</div>
      <div className="legenda-calor"><span>pior</span><i /><span>melhor</span><strong role="status">{foco ? `${DIAS[foco[0]]} às ${foco[1]}h: ${forca(g[foco[0]][foco[1]])} de 100` : 'O número 1 marca a melhor hora de cada dia.'}</strong></div></section>
    <section className="duas"><div><h2>Próximos bons horários</h2>{ids.length ? <ul className="itens">{livres.map((x) => <li key={x.quando}><span>{quandoFala(x.quando)}</span><button className="liga" onClick={() => setA({ conta_id: ids[0], formato, quando: x.quando })}>Agendar</button></li>)}</ul> : <p className="nota">Cadastre uma conta dessa plataforma em Contas para agendar por aqui.</p>}
      <details><summary>Ver em tabela</summary><table><thead><tr><th>Dia</th><th>Melhor</th><th>Segunda</th><th>Terceira</th></tr></thead><tbody>{ordem.map((x) => <tr key={x}><td>{DIAS[x]}</td>{t.horas[x].map((h, i) => <td key={i}>{h}h</td>)}</tr>)}</tbody></table></details></div>
      <div><h2>De onde vem</h2><p>{t.fraca ? 'Não existe um estudo grande sobre lives. São sugestões de ' : 'Estudo da '}<Fora href={t.link}>{t.fonte}</Fora>{t.fraca ? '.' : ', em hora local.'}</p><p>{meus.basta ? `Já ajustado com os seus ${meus.total} posts.` : `Com ${MINIMO} posts seus o mapa começa a seguir o seu público. Você tem ${meus.total}.`}</p>
        {DICAS[plataforma].map(([a, b, l]) => <div key={a} className="dica-c"><h3>{a}</h3><p>{b} <Fora href={l}>Fonte</Fora></p></div>)}</div></section>
    {abrir && <Postagem d={d} p={abrir} fechar={() => setA(null)} />}</>
})

export const EmAlta = comDados(({ d, ir, tela }) => {
  const { dados: a, erro, recarregar } = useDados(`criador/alta?perfil=${d.perfil.id}`); const [aba, setAba] = useState(tela.aba || 'google'); const [abrir, setA] = useState(null); const [termo, setT] = useState(d.perfil.tema.split(/[,;]/)[0].trim() || (d.perfil.loja ? 'impressão 3d' : '')); const [nicho, setN] = useState(null); const [rodar, ocupado] = useAcao()
  if (!a) return <Espera erro={erro} recarregar={recarregar} />
  const ideia = (titulo) => setA({ titulo, estado: 'ideia' }); const falha = (x) => x?.erro && <p className="pix">{x.erro}{x.itens.length > 0 && ' Mostrando o que tinha antes.'}</p>
  const videos = (l) => <ul className="itens">{l.map((v) => <li key={v.id}><span><Fora href={`https://www.youtube.com/watch?v=${v.id}`}>{v.titulo}</Fora><small>{v.canal}, {data(v.quando)}</small></span><strong>{curto(v.views)}</strong><button className="liga" onClick={() => ideia(v.titulo)}>Criar ideia</button></li>)}</ul>
  const semChave = (s) => <Vazio titulo={`Falta a chave da ${s}`} acao={<button className="b" onClick={() => ir('c_contas')}>Colocar a chave</button>}>É grátis e o passo a passo está em Contas.</Vazio>
  return <><Cabeca titulo="Em alta"><button className="b" onClick={recarregar}><RefreshCw size={17} />Atualizar</button></Cabeca>
    <div className="abas"><Filtros rotulo="Onde" valor={aba} mudar={setAba} opcoes={[['google', 'Brasil agora'], ['nicho', 'Seu assunto'], ['acomp', 'Canais que acompanho'], ['youtube', 'YouTube'], ['twitch', 'Twitch'], ['tiktok', 'TikTok e Instagram']]} /></div>
    {aba === 'google' && <>{falha(a.google)}<ul className="itens">{a.google.itens.map((x) => <li key={x.termo}><span><strong>{x.termo}</strong>{x.noticia && <small>{x.link ? <Fora href={x.link}>{x.noticia}</Fora> : x.noticia}</small>}</span><small>{x.buscas && `${x.buscas.replace('+', '')}+ buscas`}</small><button className="liga" onClick={() => ideia(x.termo)}>Criar ideia</button></li>)}</ul><p className="nota">Google Trends do Brasil.</p></>}
    {aba === 'nicho' && (d.chaves.youtube ? <><form className="leitor" onSubmit={(e) => { e.preventDefault(); rodar(async () => setN(await chamar('GET', `criador/nicho?termo=${encodeURIComponent(termo)}`))) }}><Search size={20} /><input aria-label="Assunto" value={termo} onChange={(e) => setT(e.target.value)} /><button className="b" disabled={ocupado || !termo.trim()}>Buscar vídeos</button></form>{nicho && <>{falha(nicho)}{nicho.itens.length ? <><h2>Mais vistos em 14 dias</h2>{videos(nicho.itens)}</> : !nicho.erro && <p>Nenhum vídeo recente sobre isso.</p>}</>}</> : semChave('YouTube'))}
    {aba === 'acomp' && (a.acompanhados.length ? <ul className="itens">{a.acompanhados.map((v) => <li key={v.id}><span><Fora href={v.link}>{v.titulo}</Fora><small>{v.conta}, {FORMATOS[v.formato].toLowerCase()}, {data(v.quando)}</small></span><span className="valor"><strong>{curto(v.views)}</strong><small>{curto(v.por_dia)} por dia</small></span><button className="liga" onClick={() => ideia(v.titulo)}>Criar ideia</button></li>)}</ul> : <Vazio titulo="Nenhum canal acompanhado" acao={<button className="b" onClick={() => ir('c_contas')}>Adicionar canal</button>}>Escolha canais de YouTube do seu assunto. Os vídeos deles que mais crescem aparecem aqui, sem precisar de chave.</Vazio>)}
    {aba === 'youtube' && (a.youtube ? <>{falha(a.youtube)}{videos(a.youtube.itens)}<p className="nota">Lista oficial de mais vistos do YouTube no Brasil. Hoje ela puxa mais música, filmes e jogos.</p></> : semChave('YouTube'))}
    {aba === 'twitch' && (a.twitch ? <>{falha(a.twitch)}<ul className="itens">{a.twitch.itens.map((x) => <li key={x.nome}><span>{x.nome}<small>{plural(x.canais, 'canal', 'canais')} entre os 100 maiores em português</small></span><strong>{curto(x.publico)}</strong><button className="liga" onClick={() => ideia(`Live de ${x.nome}`)}>Criar ideia</button></li>)}</ul></> : semChave('Twitch'))}
    {aba === 'tiktok' && <><p>O TikTok e o Instagram não liberam a lista de tendências para programas. Veja direto na página oficial e traga a ideia para cá.</p><ul className="itens">{[['Hashtags em alta no TikTok', 'https://ads.tiktok.com/business/creativecenter/inspiration/popular/hashtag/pc/pt'], ['Músicas em alta no TikTok', 'https://ads.tiktok.com/business/creativecenter/inspiration/popular/music/pc/pt'], ['Reels do Instagram', 'https://www.instagram.com/reels/'], ['Conta @creators do Instagram', 'https://www.instagram.com/creators/']].map(([n, l]) => <li key={l}><span><Fora href={l}>{n}</Fora></span></li>)}</ul><button className="b" onClick={() => ideia('')}><Plus size={17} />Escrever ideia</button></>}
    {abrir && <Conteudo d={d} x={abrir} fechar={() => setA(null)} />}</>
})

function Barras({ l, abrir }) {
  const max = Math.max(1, ...l.map((p) => p.views)); const [f, setF] = useState(null); const p = f != null && l[f]
  return <figure className="barras-v" style={{ maxWidth: Math.max(280, 52 + l.length * 48) }} onMouseLeave={() => setF(null)}><ol className="eixo-v" aria-hidden><li>{curto(max)}</li><li>{curto(Math.round(max / 2))}</li><li>0</li></ol><div>{l.map((x, i) => <button key={x.id} aria-label={`${x.titulo}, ${curto(x.views)} visualizações`} onMouseEnter={() => setF(i)} onFocus={() => setF(i)} onClick={() => abrir(x)} aria-pressed={f === i}><i style={{ height: `${Math.max(1, (x.views / max) * 100)}%` }} /></button>)}{p && <div className="dicag" style={{ left: `${((f + 0.5) / l.length) * 100}%`, transform: `translateX(-${((f + 0.5) / l.length) * 100}%)` }}><strong>{curto(p.views)} visualizações</strong><span>{p.titulo}</span><span>{data(p.quando)}</span></div>}</div><figcaption><span>{data(l[0].quando)}</span><span>{data(l.at(-1).quando)}</span></figcaption></figure>
}
const Numeros = (titulo, redes, nada) => comDados(({ d, ir }) => {
  const contas = minhas(d).filter((c) => !redes || redes.includes(c.plataforma)); const [id, setId] = useState(contas[0]?.id); const [abrir, setA] = useState(null); const [ordem, setO] = useState('data'); const [rodar, ocupado] = useAcao(); const c = contas.find((x) => x.id === id) || contas[0]
  if (!c) return <><Cabeca titulo={titulo} /><Vazio titulo={nada} acao={<button className="b forte" onClick={() => ir('c_contas')}>Cadastrar contas</button>} /></>
  const l = d.postagens.filter((p) => p.conta_id === c.id && p.feito); const com = l.filter((p) => p.views != null); const auto = c.plataforma === 'youtube' ? !!c.externo : c.plataforma === 'twitch' && d.chaves.twitch; const m = c.medidas; const cresceu = m.length > 1 ? m.at(-1).seguidores - m[0].seguidores : null
  const media = (x) => (x.length ? Math.round(x.reduce((s, p) => s + p.views, 0) / x.length) : 0); const formatos = Object.keys(FORMATOS).map((k) => [k, com.filter((p) => p.formato === k)]).filter(([, x]) => x.length)
  const tabela = [...l].sort((a, b) => (ordem === 'views' ? (b.views || 0) - (a.views || 0) : b.quando.localeCompare(a.quando))).slice(0, 60)
  return <><Cabeca titulo={titulo}>{auto && <button className="b" disabled={ocupado} onClick={() => rodar(() => chamar('POST', `criador/contas/${c.id}/atualizar`), 'Números atualizados')}><RefreshCw size={17} />Atualizar números</button>}<button className="b forte" onClick={() => setA({ conta_id: c.id, feito: true, quando: localISO(new Date()) })}><Plus size={18} />Anotar post</button></Cabeca>
    <div className="abas"><Filtros rotulo="Conta" valor={c.id} mudar={setId} opcoes={contas.map((x) => [x.id, nomeConta(x)])} /></div>
    {c.erro && <p className="faixa"><span>{c.erro}</span><button className="liga" onClick={() => ir('c_contas')}>Corrigir em Contas</button></p>}
    {(l.length > 0 || c.seguidores != null) && <dl className="numeros grandes">{c.seguidores != null && <div><dt>Seguidores</dt><dd>{curto(c.seguidores)}</dd></div>}{cresceu != null && <div><dt>Desde {data(m[0].dia)}</dt><dd className={cresceu < 0 ? 'neg' : 'pos'}>{cresceu > 0 ? '+' : ''}{cresceu.toLocaleString('pt-BR')}</dd></div>}<div><dt>Posts</dt><dd>{l.length}</dd></div>{com.length > 0 && <div><dt>Média de visualizações</dt><dd>{curto(media(com))}</dd></div>}{formatos.length > 1 && formatos.map(([k, x]) => <div key={k}><dt>Média, {FORMATOS[k].toLowerCase()}</dt><dd>{curto(media(x))}</dd></div>)}</dl>}
    {com.length > 1 && <section><h2>Visualizações por post</h2><Barras l={[...com].sort((a, b) => a.quando.localeCompare(b.quando)).slice(-24)} abrir={setA} /></section>}
    {tabela.length ? <section><div className="tit"><h2>Posts</h2><Filtros rotulo="Ordem" valor={ordem} mudar={setO} opcoes={[['data', 'Mais novos'], ['views', 'Mais vistos']]} /></div><ul className="linhas grandes">{tabela.map((p) => <li key={p.id}><button onClick={() => setA(p)}><span className="cresce"><strong>{p.titulo}</strong><small>{FORMATOS[p.formato]}, {quandoFala(p.quando)}</small></span><span className="valor"><strong>{p.views == null ? 'anotar' : curto(p.views)}</strong>{p.curtidas != null && <small>{plural(p.curtidas, 'curtida', 'curtidas')}</small>}</span></button></li>)}</ul></section> : <Vazio titulo="Nenhum post ainda" acao={<button className="b" onClick={() => setA({ conta_id: c.id, feito: true, quando: localISO(new Date()) })}><Plus size={18} />Anotar post</button>}>{auto ? 'Assim que o canal tiver vídeos, eles aparecem aqui sozinhos.' : 'Essa plataforma não entrega os números para programas. Anote as visualizações dos seus posts e o app compara.'}</Vazio>}
    {PLATAFORMAS[c.plataforma].dados && <p><Fora href={PLATAFORMAS[c.plataforma].dados}>Abrir estatísticas do {PLATAFORMAS[c.plataforma].nome}</Fora></p>}
    {abrir && <Postagem d={d} p={abrir} fechar={() => setA(null)} />}</>
})
export const Desempenho = Numeros('Analytics', null, 'Nenhuma conta ainda')
export const YouTube = Numeros('YouTube', ['youtube'], 'Nenhum canal do YouTube ainda')
export const Redes = Numeros('Instagram & TikTok', ['tiktok', 'instagram'], 'Nenhuma conta do Instagram ou TikTok ainda')

function FormConta({ x, d, fechar }) {
  const [f, , c] = useForm({ plataforma: 'youtube', nome: '', endereco: '', uso: 'propria', perfil_id: d.perfil.id, seguidores: '', meta_semana: 3, ...x }); const [rodar, ocupado] = useAcao(); const ref = f.uso === 'referencia'
  return <Folha titulo={x.id ? x.nome : 'Nova conta'} fechar={fechar}><form className="grade" onSubmit={(e) => { e.preventDefault(); rodar(async () => { await chamar(x.id ? 'PUT' : 'POST', x.id ? `criador/contas/${x.id}` : 'criador/contas', f); fechar() }, 'Conta salva') }}>
    <Campo nome="Plataforma"><select {...c('plataforma')} disabled={!!x.id}>{Object.entries(PLATAFORMAS).map(([k, p]) => <option key={k} value={k}>{p.nome}</option>)}</select></Campo><Campo nome="De quem é"><select {...c('uso')}><option value="propria">Minha</option><option value="referencia">De outra pessoa, para acompanhar</option></select></Campo>
    <Campo nome="Endereço ou @" largo><input required={f.plataforma === 'youtube'} placeholder={{ youtube: 'youtube.com/@seucanal', tiktok: '@seuperfil', instagram: '@seuperfil', twitch: 'twitch.tv/seucanal' }[f.plataforma]} {...c('endereco')} /></Campo><Campo nome="Nome para mostrar"><input {...c('nome')} /></Campo>{d.perfis.length > 1 && <Campo nome="Perfil"><select {...c('perfil_id')}>{d.perfis.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Campo>}
    {!ref && <><Campo nome="Meta de posts por semana"><input type="number" min="0" max="50" {...c('meta_semana')} /></Campo><Campo nome="Seguidores hoje"><input type="number" min="0" {...c('seguidores')} /></Campo></>}
    <div className="rodape">{x.id && <button type="button" className="liga neg" onClick={async () => (await perguntar(`Tirar ${x.nome}?`, 'Os posts dela saem do calendário e do desempenho. Nada muda na plataforma.', 'Tirar', true)) && rodar(async () => { await chamar('DELETE', `criador/contas/${x.id}`); fechar() })}>Tirar conta</button>}<button className="b forte" disabled={ocupado}>{ocupado ? 'Procurando canal…' : 'Salvar conta'}</button></div></form></Folha>
}
function Chaves({ d }) {
  const [f, mudar, c] = useForm({ youtube: '', twitch_id: '', twitch_segredo: '' }); const [rodar, ocupado] = useAcao(); const salvar = (x, ok) => rodar(async () => { await chamar('PUT', 'criador/chaves', x); mudar({ youtube: '', twitch_id: '', twitch_segredo: '' }) }, ok)
  return <section className="duas"><div className="junto"><h2>Chave do YouTube</h2><p className="nota">Vale para todos os perfis.</p>{d.chaves.youtube ? <><p className="pos">Ligada. Inscritos e buscas por assunto liberados.</p><button className="liga neg" onClick={() => salvar({ youtube: '' }, 'Chave tirada')}>Tirar chave</button></> : <><p>Seus vídeos já aparecem sem ela. Com a chave grátis, você vê inscritos, comentários e o que está em alta no seu assunto.</p><ol className="passo-a-passo"><li>Abra o <Fora href="https://console.cloud.google.com/apis/library/youtube.googleapis.com">Google Cloud</Fora> e crie um projeto.</li><li>Ative a YouTube Data API v3.</li><li>Em Credenciais, crie uma chave de API e cole aqui.</li></ol><Campo nome="Chave de API"><input type="password" autoComplete="off" {...c('youtube')} /></Campo><button className="b" disabled={ocupado || !f.youtube} onClick={() => salvar({ youtube: f.youtube }, 'Chave ligada')}>Ligar YouTube</button></>}</div>
    <div className="junto"><h2>Chaves da Twitch</h2>{d.chaves.twitch ? <><p className="pos">Ligadas. Suas lives gravadas e os jogos em alta aparecem sozinhos.</p><button className="liga neg" onClick={() => salvar({ twitch_id: '' }, 'Chaves tiradas')}>Tirar chaves</button></> : <><ol className="passo-a-passo"><li>Abra o <Fora href="https://dev.twitch.tv/console/apps/create">painel da Twitch</Fora> e registre um aplicativo. No endereço, use http://localhost.</li><li>Copie o ID do cliente e gere o segredo.</li></ol><Campo nome="ID do cliente"><input autoComplete="off" {...c('twitch_id')} /></Campo><Campo nome="Segredo do cliente"><input type="password" autoComplete="off" {...c('twitch_segredo')} /></Campo><button className="b" disabled={ocupado || !f.twitch_id || !f.twitch_segredo} onClick={() => salvar({ twitch_id: f.twitch_id, twitch_segredo: f.twitch_segredo }, 'Twitch ligada')}>Ligar Twitch</button></>}</div></section>
}
export const Contas = comDados(({ d }) => {
  const [abrir, setA] = useState(null); const grupo = (uso, t) => { const l = d.contas.filter((c) => (c.uso === 'referencia') === (uso === 'referencia')); return l.length > 0 && <section><h2>{t}</h2><ul className="linhas grandes">{l.map((c) => <li key={c.id}><button onClick={() => setA(c)}><span className="cresce"><strong>{c.nome}</strong><small className={c.erro ? 'neg' : ''}>{c.erro || PLATAFORMAS[c.plataforma].nome}</small></span>{c.seguidores != null && <span className="valor"><strong>{curto(c.seguidores)}</strong><small>seguidores</small></span>}</button></li>)}</ul></section> }
  return <><Cabeca titulo="Contas"><button className="b forte" onClick={() => setA({})}><Plus size={18} />Nova conta</button></Cabeca>
    {!d.contas.length && <Vazio titulo={`${d.perfil.nome} ainda não tem contas`} acao={<button className="b" onClick={() => setA({})}>Adicionar YouTube, TikTok, Instagram ou Twitch</button>} />}
    {grupo('propria', `Contas de ${d.perfil.nome}`)}{grupo('referencia', 'Que acompanho')}<Chaves d={d} />{abrir && <FormConta x={abrir} d={d} fechar={() => setA(null)} />}</>
})
