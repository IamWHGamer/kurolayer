import { useEffect, useState } from 'react'
import { Camera, Plus, Scale } from 'lucide-react'
import { chamar, fotoUrl, useDados } from '../conexao.js'
import { CORES, MATERIAIS } from '../lib/filamento.js'
import { Cabeca } from '../bento.jsx'
import { Campo, Chave, Dinheiro, Espera, Filtros, CoresDoFio, Folha, Foto, Rolo, Vazio, data, perguntar, peso, pintura, plural, reais, useAcao, useForm } from '../ui.jsx'
import { Falha, ListaInsumos } from './Gestao.jsx'

export const ListaMateriais = () => <datalist id="materiais">{MATERIAIS.map((m) => <option key={m} value={m} />)}</datalist>
export const NOVO = { marca: '', material: '', cor: '', hex: '#1b1b1d', cores: [], efeito: '', diametro: 1.75, peso_rolo: 1000, preco_rolo: 0, fechados: 1, aberto_g: 0, tara: '', lote: '', minimo_g: 300, bico: '', mesa: '', local: '', notas: '', foto: null, comprado: false }

function Formulario({ f0, eu, fechar }) {
  const [f, mudar, c] = useForm(f0 || NOVO); const [rodar, ocupado] = useAcao(); const dono = eu.papel === 'dono'
  return <Folha titulo={f0 ? 'Editar filamento' : 'Novo filamento'} fechar={fechar} larga><form className="grade" onSubmit={(e) => { e.preventDefault(); rodar(async () => { await chamar(f0 ? 'PUT' : 'POST', f0 ? `filamentos/${f0.id}` : 'filamentos', f); fechar() }, 'Filamento guardado') }}>
    <ListaMateriais /><Campo nome="Material"><input required list="materiais" placeholder="PLA, PETG…" {...c('material')} /></Campo><Campo nome="Marca"><input {...c('marca')} /></Campo>
    <Campo nome="Nome da cor"><input required list="cores" {...c('cor')} onChange={(e) => { const x = CORES.find((k) => k[0].toLowerCase() === e.target.value.toLowerCase()); mudar({ cor: e.target.value, ...(x && { hex: x[1] }) }) }} /><datalist id="cores">{CORES.map((x) => <option key={x[0]} value={x[0]} />)}</datalist></Campo>
    <CoresDoFio v={f} mudar={mudar} />
    {!f0 && <><Campo nome="Peso de um rolo cheio (g)"><input type="number" min="50" required {...c('peso_rolo')} /></Campo><Campo nome="Rolos fechados"><input type="number" min="0" {...c('fechados')} /></Campo><Campo nome="Gramas no rolo aberto" dica="Zero se não tem nenhum aberto."><input type="number" min="0" {...c('aberto_g')} /></Campo></>}
    {dono && <Campo nome="Preço de um rolo"><Dinheiro valor={f.preco_rolo} mudar={(v) => mudar({ preco_rolo: v })} /></Campo>}
    <Campo nome="Avisar quando tiver menos de (g)"><input type="number" min="0" {...c('minimo_g')} /></Campo><Campo nome="Diâmetro (mm)"><input type="number" step="0.01" {...c('diametro')} /></Campo>
    <Campo nome="Peso do carretel vazio (g)" dica="A tara. Serve para pesar o rolo na balança."><input type="number" min="0" {...c('tara')} /></Campo>{!f0 && <Campo nome="Lote (opcional)"><input {...c('lote')} /></Campo>}
    <Campo nome="Temperatura do bico (°C)"><input placeholder="200-220" {...c('bico')} /></Campo><Campo nome="Temperatura da mesa (°C)"><input placeholder="50-60" {...c('mesa')} /></Campo><Campo nome="Onde fica guardado"><input placeholder="Caixa seca, prateleira 2…" {...c('local')} /></Campo>
    <Campo nome="Anotações" largo><textarea rows={2} {...c('notas')} /></Campo><div className="largo"><Foto foto={f.foto} mudar={(v) => mudar({ foto: v })} /></div>
    {!f0 && dono && f.fechados > 0 && <div className="largo"><Chave ligada={f.comprado} mudar={(v) => mudar({ comprado: v })}>Comprei agora: descontar {reais(f.preco_rolo * f.fechados)} do caixa</Chave></div>}
    <div className="rodape"><button className="b forte" disabled={ocupado}>Guardar filamento</button></div></form></Folha>
}

function Rolos({ f }) {
  const { dados } = useDados(`filamentos/${f.id}/rolos`); const [qual, setQ] = useState(null); const [v, mudar, c] = useForm({}); const [rodar, ocupado] = useAcao()
  if (!dados?.length) return null
  const abrir = (r) => { mudar({ bruto: '', tara: r.tara || f.tara || '', lote: r.lote, notas: r.notas }); setQ(qual === r.id ? null : r.id) }; const liquido = v.bruto !== '' && v.tara !== '' ? Number(v.bruto) - Number(v.tara) : null
  return <><h3>Rolos</h3><ul className="itens">{dados.map((r) => <li key={r.id} className="rolo-l"><span>Rolo {r.id}{r.lote && `, lote ${r.lote}`}<small>{r.estado === 'fechado' ? 'fechado' : 'aberto'}{r.pesado_em && `, pesado em ${data(r.pesado_em)}`}{r.notas && `, ${r.notas}`}</small></span><strong>{peso(r.restante)}</strong><button className="b" aria-expanded={qual === r.id} onClick={() => abrir(r)}><Scale size={16} />Pesar</button>
    {qual === r.id && <form className="grade caixa" onSubmit={(e) => { e.preventDefault(); rodar(async () => { if (v.lote !== r.lote || v.notas !== r.notas || Number(v.tara) !== r.tara) await chamar('PUT', `rolos/${r.id}`, v); if (v.bruto !== '') await chamar('POST', `rolos/${r.id}/pesar`, v); setQ(null) }, 'Rolo atualizado') }}><Campo nome="Peso na balança (g)" dica={liquido == null ? 'O rolo inteiro, com carretel.' : liquido < 0 ? 'Menor que o carretel vazio. Confira.' : `Sobram ${peso(liquido)} de filamento.`}><input type="number" min="0" step="any" autoFocus {...c('bruto')} /></Campo><Campo nome="Carretel vazio (g)"><input type="number" min="0" step="any" {...c('tara')} /></Campo><Campo nome="Lote"><input {...c('lote')} /></Campo><Campo nome="Anotação"><input {...c('notas')} /></Campo><div className="rodape">{r.estado === 'fechado' && <button type="button" className="b" disabled={ocupado} onClick={() => rodar(async () => { await chamar('POST', `rolos/${r.id}/abrir`); setQ(null) }, 'Rolo aberto')}>Abrir este rolo</button>}<button className="b forte" disabled={ocupado || liquido < 0}>Salvar rolo</button></div></form>}</li>)}</ul></>
}

const HIST = { compra: 'Entrada', uso: 'Usado', perda: 'Perdido', ajuste: 'Contagem', abriu: 'Abriu rolo' }
function Detalhe({ f, eu, fechar }) {
  const [sub, setS] = useState(null); const { dados: hist } = useDados(`filamentos/${f.id}/historico`); const [rodar, ocupado] = useAcao(); const dono = eu.papel === 'dono'
  const [v, mudar, c] = useForm({ rolos: 1, preco_rolo: f.preco_rolo || 0, lote: '', gramas: '', motivo: '', aberto_g: Math.round(f.aberto_g), fechados: f.fechados })
  if (sub === 'editar') return <Formulario f0={f} eu={eu} fechar={() => setS(null)} />
  if (sub === 'perda') return <Falha filamento={f.id} fechar={() => setS(null)} />
  const enviar = (rota, ok) => (e) => { e.preventDefault(); rodar(async () => { await chamar('POST', `filamentos/${f.id}/${rota}`, v); setS(null) }, ok) }
  const troca = (s) => { mudar({ aberto_g: Math.round(f.aberto_g), fechados: f.fechados, gramas: '', motivo: '' }); setS(sub === s ? null : s) }
  return <Folha titulo={`${f.material} ${f.cor}`} fechar={fechar}>
    <div className="fila"><Rolo f={f} cheio={f.aberto_g > 0 ? f.aberto_g / f.peso_rolo : f.fechados ? 1 : 0} tamanho={120} /><dl className="numeros"><div><dt>No total</dt><dd>{peso(f.total_g)}</dd></div><div><dt>Rolo aberto</dt><dd>{f.aberto_g > 0 ? peso(f.aberto_g) : 'nenhum'}</dd></div><div><dt>Fechados</dt><dd>{f.fechados}</dd></div><div><dt>Prometido em pedidos</dt><dd>{peso(f.reservado_g)}</dd></div><div><dt>Usado em 30 dias</dt><dd>{peso(f.uso_30d)}</dd></div><div><dt>Deve durar</dt><dd>{f.dias == null ? 'sem uso ainda' : plural(f.dias, 'dia', 'dias')}</dd></div>{dono && <><div><dt>Preço médio do rolo</dt><dd>{reais(f.preco_rolo)}</dd></div><div><dt>Valor em estoque</dt><dd>{reais(f.valor)}</dd></div></>}</dl></div>
    <p className="nota">{[f.marca, `${f.diametro.toLocaleString('pt-BR')} mm`, `rolo de ${peso(f.peso_rolo)}`, f.bico && `bico ${f.bico} °C`, f.mesa && `mesa ${f.mesa} °C`, f.local && `guardado em ${f.local}`].filter(Boolean).join(', ')}</p>{f.notas && <p className="desc">{f.notas}</p>}{f.foto && <img className="fotinha" src={fotoUrl(f.foto)} alt="Foto do rolo" />}
    <div className="acoes"><button className="b" aria-expanded={sub === 'entrada'} onClick={() => troca('entrada')}>Chegaram rolos</button>{f.fechados > 0 && <button className="b" disabled={ocupado} onClick={() => rodar(() => chamar('POST', `filamentos/${f.id}/abrir`), 'Rolo aberto')}>Abrir um rolo</button>}<button className="b" aria-expanded={sub === 'perda'} onClick={() => troca('perda')}>Perdi filamento</button><button className="b" aria-expanded={sub === 'acertar'} onClick={() => troca('acertar')}>Corrigir contagem</button><button className="b" onClick={() => setS('editar')}>Editar</button></div>
    {sub === 'entrada' && <form className="grade caixa" onSubmit={enviar('entrada', 'Entrada registrada')}><Campo nome="Quantos rolos"><input type="number" min="1" required {...c('rolos')} /></Campo><Campo nome="Lote (opcional)"><input {...c('lote')} /></Campo>{dono && <Campo nome="Preço de cada" dica={`Sai ${reais(v.preco_rolo * v.rolos)} do caixa.`}><Dinheiro valor={v.preco_rolo} mudar={(x) => mudar({ preco_rolo: x })} /></Campo>}<div className="rodape"><button className="b forte" disabled={ocupado}>Dar entrada</button></div></form>}
    {sub === 'acertar' && <form className="grade caixa" onSubmit={enviar('acertar', 'Contagem corrigida')}><Campo nome="Gramas no rolo aberto" dica="Pese o rolo e desconte o carretel vazio."><input type="number" min="0" required {...c('aberto_g')} /></Campo><Campo nome="Rolos fechados"><input type="number" min="0" required {...c('fechados')} /></Campo><div className="rodape"><button className="b forte" disabled={ocupado}>Corrigir</button></div></form>}
    <Rolos f={f} />
    {hist?.length > 0 && <><h3>Histórico</h3><ul className="itens">{hist.map((m) => <li key={m.id}><span>{HIST[m.tipo]}{m.motivo && m.tipo !== 'abriu' && <small>{m.motivo}</small>}</span><small>{data(m.dia)}</small><strong className={m.gramas < 0 ? '' : 'pos'}>{m.gramas ? `${m.gramas > 0 ? '+' : '-'}${peso(Math.abs(m.gramas))}` : ''}</strong></li>)}</ul></>}
    <button className="liga neg" onClick={async () => (await perguntar('Tirar da prateleira?', 'O histórico e os custos antigos continuam guardados.', 'Tirar', true)) && rodar(async () => { await chamar('DELETE', `filamentos/${f.id}`); fechar() }, 'Filamento tirado da prateleira')}>Tirar da prateleira</button>
  </Folha>
}

export function Filamentos({ eu, ir, tela }) {
  const { dados, erro, recarregar } = useDados('filamentos'); const [mat, setM] = useState(tela.mat || ''); const [busca, setB] = useState(''); const [aberto, setA] = useState(tela.id || null); const [novo, setN] = useState(false); const [aba, setAba] = useState(tela.aba || 'filamentos')
  useEffect(() => { if (tela.id) setA(tela.id) }, [tela])
  const abas = <div className="abas"><Filtros rotulo="Estoque" valor={aba} mudar={(v) => { setAba(v); setN(false) }} opcoes={[['filamentos', 'Filamentos'], ['insumos', 'Insumos']]} /></div>
  if (aba === 'insumos') return <><Cabeca titulo="Estoque"><button className="b forte" onClick={() => setN(true)}><Plus size={18} />Novo insumo</button></Cabeca>{abas}<ListaInsumos eu={eu} novo={novo} abrirNovo={() => setN(true)} fecharNovo={() => setN(false)} /></>
  if (!dados) return <Espera erro={erro} recarregar={recarregar} />
  const mats = [...new Set(dados.map((f) => f.material))]; const baixos = dados.filter((f) => f.baixo).length
  const lista = dados.filter((f) => (mat === '' || (mat === '!' ? f.baixo : mat === '*' ? f.efeito : f.material === mat)) && `${f.material} ${f.cor} ${f.marca} ${f.local}`.toLowerCase().includes(busca.toLowerCase())); const f = dados.find((x) => x.id === aberto)
  return <><Cabeca titulo="Estoque" sub={dados.length ? `${peso(dados.reduce((s, x) => s + x.total_g, 0))} disponíveis, ${plural(dados.reduce((s, x) => s + x.fechados, 0), 'rolo fechado', 'rolos fechados')}` : null}><button className="b" onClick={() => setN(true)}><Plus size={18} />Digitar</button><button className="b forte" onClick={() => ir('leitor')}><Camera size={18} />Ler por foto</button></Cabeca>{abas}
    {dados.length > 0 && <div className="barra"><Filtros rotulo="Material" valor={mat} mudar={setM} opcoes={[['', 'Todos'], ...mats.map((m) => [m, m]), ...(dados.some((f) => f.efeito) ? [['*', 'Multicoloridos']] : []), ...(baixos ? [['!', 'Acabando', baixos]] : [])]} /><input type="search" aria-label="Buscar filamento" placeholder="Buscar cor ou marca" value={busca} onChange={(e) => setB(e.target.value)} /></div>}
    {lista.length ? <ul className="prateleira">{lista.map((x) => <li key={x.id}><button onClick={() => setA(x.id)}><Rolo f={x} cheio={x.aberto_g > 0 ? x.aberto_g / x.peso_rolo : x.fechados ? 1 : 0} tamanho={112} />
      <span className="caixas" aria-hidden>{Array.from({ length: Math.min(6, x.fechados) }, (_, i) => <i key={i} style={{ background: pintura(x) }} />)}{x.fechados > 6 && <small>+{x.fechados - 6}</small>}</span>
      <strong>{x.material} {x.cor}</strong><small>{x.marca || 'Sem marca'}</small><span className="qtd">{peso(x.total_g)}</span><small>{x.fechados ? plural(x.fechados, 'fechado', 'fechados') : 'nenhum fechado'}</small>{x.baixo && <em>acabando</em>}</button></li>)}</ul>
      : <Vazio titulo={dados.length ? 'Nenhum rolo assim' : 'Sua prateleira está vazia'} acao={dados.length ? <button className="b" onClick={() => { setM(''); setB('') }}>Ver todos os rolos</button> : <button className="b forte" onClick={() => ir('leitor')}><Camera size={18} />Ler meus rolos por foto</button>}>{dados.length ? 'Tente outro material ou outra busca.' : 'Tire uma foto da etiqueta de cada rolo. O app lê marca, material, cor e peso.'}</Vazio>}
    {f && <Detalhe key={f.id} f={f} eu={eu} fechar={() => setA(null)} />}{novo && <Formulario eu={eu} fechar={() => setN(false)} />}</>
}
