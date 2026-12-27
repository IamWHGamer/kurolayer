import { useState, useSyncExternalStore } from 'react'
import { Plus, SlidersHorizontal } from 'lucide-react'
import { chamar, fotoUrl, useDados } from '../conexao.js'
import { textoSobre } from '../lib/tema.js'
import { Cabeca } from '../bento.jsx'
import { Campo, Chave, Espera, Folha, Foto, perguntar, plural, useAcao, useForm } from '../ui.jsx'

// Qual perfil está aberto. Fica guardado neste aparelho.
let atual = Number(localStorage.getItem('perfil')) || 0; const ouvindo = new Set()
export function escolherPerfil(id) { atual = id; try { localStorage.setItem('perfil', id) } catch { /* vale só até fechar */ } ouvindo.forEach((f) => f()) }
export const usePerfil = () => useSyncExternalStore((f) => { ouvindo.add(f); return () => ouvindo.delete(f) }, () => atual)

export const Avatar = ({ p, tamanho = 32 }) => <i className="avatar" aria-hidden style={{ width: tamanho, height: tamanho, fontSize: tamanho * 0.5, background: p.cor, color: textoSobre(p.cor) }}>{p.foto ? <img src={fotoUrl(p.foto)} alt="" /> : p.nome.trim()[0]?.toUpperCase()}</i>

export function BarraPerfis({ perfis, perfil, pulso, ir, rotulo }) {
  return <div className="barra-perfis">{rotulo && <h2>{rotulo}</h2>}<div role="group" aria-label="Perfil">{perfis.map((p) => { const n = pulso?.postar?.filter((x) => x.perfil_id === p.id).length; return <button key={p.id} aria-pressed={p.id === perfil.id} onClick={() => escolherPerfil(p.id)}><Avatar p={p} tamanho={20} /><span>{p.nome}</span>{n > 0 && <b aria-label={`${plural(n, 'post', 'posts')} na hora`}>{n}</b>}</button> })}</div>
    <button className="icone" aria-label="Editar perfis" title="Editar perfis" onClick={() => ir('c_perfis')}><SlidersHorizontal size={16} /></button></div>
}

function FormPerfil({ x, d, fechar, criado }) {
  const [f, mudar, c] = useForm({ nome: '', foto: '', cor: d.perfis.length ? '#c2410c' : '#1e66ff', tema: '', loja: false, ...x, ...(x.id && { loja: !!x.loja }) }); const [rodar, ocupado] = useAcao()
  const contas = d.contas.filter((k) => k.perfil_id === x.id).length; const ideias = d.conteudos.filter((k) => k.perfil_id === x.id).length
  const remover = async () => {
    const leva = [contas && plural(contas, 'conta', 'contas'), ideias && plural(ideias, 'ideia', 'ideias')].filter(Boolean).join(' e ')
    if (await perguntar(`Remover ${x.nome}?`, `${leva ? `${leva} e a agenda saem da tela junto com ele.` : 'Ele sai da tela.'} Nada muda nas redes, e você pode restaurar depois.`, 'Remover perfil', true)) rodar(async () => { await chamar('DELETE', `criador/perfis/${x.id}`); fechar() }, 'Perfil removido')
  }
  return <Folha titulo={x.id ? `Editar ${x.nome}` : 'Criar perfil'} fechar={fechar}><form className="grade" onSubmit={(e) => { e.preventDefault(); rodar(async () => { const r = await chamar(x.id ? 'PUT' : 'POST', x.id ? `criador/perfis/${x.id}` : 'criador/perfis', f); fechar(); if (!x.id) criado(r.id) }, x.id ? 'Perfil salvo' : 'Perfil criado. Agora adicione as contas dele.') }}>
    <Campo nome="Nome"><input required autoFocus={!x.id} maxLength={60} placeholder="Ashiko Toquinho" {...c('nome')} /></Campo><Campo nome="Cor"><input type="color" {...c('cor')} /></Campo>
    <div className="campo largo"><span>Foto (opcional)</span><Foto logo foto={f.foto} mudar={(v) => mudar({ foto: v })} vazio="Escolher foto" />{f.foto && <button type="button" className="liga" onClick={() => mudar({ foto: '' })}>Tirar foto</button>}</div>
    <Campo nome="Assuntos" dica="Separe com vírgula. O gerador de ideias fala deles." largo><input maxLength={300} placeholder="Minecraft, tecnologia, viagens" {...c('tema')} /></Campo>
    <div className="largo"><Chave ligada={f.loja} mudar={(v) => mudar({ loja: v })}>Usar as peças e filamentos da loja nas ideias</Chave></div>
    <div className="rodape">{x.id && <button type="button" className="liga neg" onClick={remover}>Remover perfil</button>}<button className="b forte" disabled={ocupado}>{x.id ? 'Salvar perfil' : 'Criar perfil'}</button></div></form></Folha>
}

export function Perfis({ ir }) {
  const { dados: d, erro, recarregar } = useDados('criador'); const [abrir, setA] = useState(null); const [rodar, ocupado] = useAcao()
  if (!d) return <Espera erro={erro} recarregar={recarregar} />
  const entrar = (id, tela) => { escolherPerfil(id); ir(tela) }
  return <><Cabeca titulo="Perfis"><button className="b forte" onClick={() => setA({})}><Plus size={18} />Criar perfil</button></Cabeca>
    {d.perfis.length ? <ul className="perfis">{d.perfis.map((p) => { const contas = d.contas.filter((c) => c.perfil_id === p.id && c.uso !== 'referencia').length; const ideias = d.conteudos.filter((c) => c.perfil_id === p.id && c.estado !== 'postado').length; return <li key={p.id} style={{ '--p': p.cor }}><Avatar p={p} tamanho={72} /><div><h2>{p.nome}</h2><p>{plural(contas, 'conta', 'contas')}, {plural(ideias, 'ideia em produção', 'ideias em produção')}</p>{p.tema && <p>{p.tema}</p>}</div><div className="acoes"><button className="b" onClick={() => entrar(p.id, 'c_hoje')}>Abrir perfil</button><button className="liga" onClick={() => setA(p)}>Editar</button></div></li> })}</ul>
      : <p className="semperfil">Crie um perfil para cada canal ou marca. Cada um tem as próprias contas, ideias, calendário e números.</p>}
    {d.removidos.length > 0 && <section><h2>Removidos</h2><ul className="itens">{d.removidos.map((p) => <li key={p.id}><Avatar p={p} /><span>{p.nome}</span><button className="liga" disabled={ocupado} onClick={() => rodar(() => chamar('POST', `criador/perfis/${p.id}/voltar`), 'Perfil restaurado')}>Restaurar</button></li>)}</ul></section>}
    {abrir && <FormPerfil x={abrir} d={d} fechar={() => setA(null)} criado={(id) => entrar(id, 'c_contas')} />}</>
}
