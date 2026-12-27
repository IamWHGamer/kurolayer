import { useEffect, useRef, useState } from 'react'
import { FileBox, RefreshCw, X } from 'lucide-react'
import { pc } from '../aparelho.js'
import { chamar, enviarArquivo, useDados } from '../conexao.js'
import { CamposCliente, semCliente } from './Clientes.jsx'
import { Cabeca } from '../bento.jsx'
import { Campo, Dinheiro, Folha, Insumos, Tempo, aviso, data, hojeISO, plural, reais, tempo, useAcao, useForm } from '../ui.jsx'
import { Materiais } from './Pedidos.jsx'

const ORIGEM = { bambu: 'fatiado no Bambu Studio', pasta: 'da sua pasta', fatiado: 'fatiado pelo KuroLayer', arquivo: 'arquivo enviado' }
const VAZIO = { nome: '', minutos: 0, materiais: [], insumos: [], trabalho_min: 0, impressora_id: '', margem: '', preco: 0, pecas: 1, miniatura: null, faltou: [] }

function Perfis({ b, fechar }) {
  const [f, mudar, c] = useForm({ maquina: b.maquina, processo: b.processo, pasta: b.pasta }); const { dados: o } = useDados(`bambu/perfis?maquina=${encodeURIComponent(f.maquina)}`); const [rodar, ocupado] = useAcao()
  return <Folha titulo="Ligação com o Bambu Studio" fechar={fechar}><form className="pilha" onSubmit={(e) => { e.preventDefault(); rodar(async () => { await chamar('PUT', 'ajustes', { bambu_maquina: f.maquina, bambu_processo: f.processo, bambu_pasta: f.pasta }); fechar() }, 'Ligação salva') }}>
    <p className="nota">Usado quando você manda um modelo que ainda não foi fatiado. Suas configurações no Bambu não mudam.</p>
    <Campo nome="Impressora"><select value={f.maquina} onChange={(e) => mudar({ maquina: e.target.value, processo: '' })}>{!f.maquina && <option value="">Escolha</option>}{(o?.maquinas || [f.maquina]).filter(Boolean).map((x) => <option key={x}>{x}</option>)}</select></Campo>
    <Campo nome="Qualidade"><select required {...c('processo')}><option value="">Escolha</option>{(o?.processos || [f.processo]).filter(Boolean).map((x) => <option key={x}>{x}</option>)}</select></Campo>
    <Campo nome="Pasta que o KuroLayer acompanha (opcional)" dica="Tudo que você exportar fatiado para esta pasta aparece na calculadora."><input placeholder="C:\Impressões" {...c('pasta')} /></Campo>
    <div className="acoes">{pc && <button type="button" className="b" onClick={async () => { const p = await window.camadaPC.escolherPasta(); if (p) mudar({ pasta: p }) }}>Escolher pasta</button>}<button className="b forte" disabled={ocupado}>Salvar opções</button></div></form></Folha>
}

function Catalogo({ f, valores, fechar, ir }) {
  const { dados: projetos } = useDados('projetos'); const [id, setId] = useState(''); const [rodar, ocupado] = useAcao()
  return <Folha titulo="Salvar no catálogo" fechar={fechar} estreita><form className="pilha" onSubmit={(e) => { e.preventDefault(); rodar(async () => {
    const p = projetos.find((x) => x.id === Number(id)); let foto = p?.foto || null
    if (!foto && f.miniatura) foto = (await chamar('POST', 'fotos', { base64: f.miniatura })).foto
    const d = { ...(p || { descricao: '', categoria: '', prazo_dias: 7, publicado: false }), nome: p?.nome || f.nome || 'Peça nova', ...valores, preco: valores.preco || p?.preco || 0, foto }
    await chamar(p ? 'PUT' : 'POST', p ? `projetos/${p.id}` : 'projetos', d); fechar(); ir('projetos')
  }, 'Catálogo atualizado') }}>
    <Campo nome="Onde salvar"><select value={id} onChange={(e) => setId(e.target.value)}><option value="">Criar projeto novo: {f.nome || 'Peça nova'}</option>{projetos?.map((p) => <option key={p.id} value={p.id}>Atualizar {p.nome}</option>)}</select></Campo>
    <p className="nota">{id ? 'Muda peso, tempo, insumos e preço. Foto, descrição e pedidos antigos ficam como estão.' : 'Entra guardado, fora da vitrine, até você colocar foto e descrição.'}</p><button className="b forte" disabled={ocupado || !projetos}>Salvar no catálogo</button></form></Folha>
}
function Proposta({ f, valores, canal, fechar, ir }) {
  const [v, mudar, c] = useForm({ ...semCliente(), quantidade: 1, validade: hojeISO(new Date(Date.now() + 15 * 864e5)) }); const [rodar, ocupado] = useAcao()
  return <Folha titulo="Virar proposta" fechar={fechar} estreita><form className="pilha" onSubmit={(e) => { e.preventDefault(); rodar(async () => {
    const r = await chamar('POST', 'pedidos', { estado: 'orcamento', cliente: v.cliente, cliente_id: v.cliente_id, ficha: v.ficha, validade: v.validade, canal_id: canal || null, impressora_id: f.impressora_id || null, itens: [{ nome: f.nome || 'Peça sob medida', quantidade: v.quantidade, ...valores }] }); ir('pedidos', { id: r.id })
  }, 'Proposta criada') }}>
    <CamposCliente f={v} mudar={mudar} curto /><Campo nome="Quantidade"><input type="number" min="1" required {...c('quantidade')} /></Campo><Campo nome="Válida até"><input type="date" required {...c('validade')} /></Campo>
    <p>{reais(valores.preco)} cada, total de <strong>{reais(valores.preco * (Number(v.quantidade) || 0))}</strong>.</p><button className="b forte" disabled={ocupado}>Criar proposta</button></form></Folha>
}

export function Calculadora({ ir }) {
  const { dados: b } = useDados('bambu'); const { dados: fatias, recarregar } = useDados('fatias'); const { dados: impressoras } = useDados('impressoras')
  const [f, mudar, c] = useForm(VAZIO); const [r, setR] = useState(null); const [fonte, setFonte] = useState(null); const [placa, setPlaca] = useState('todas'); const [sub, setS] = useState(null); const [canal, setCanal] = useState(null); const [sobre, setSobre] = useState(false)
  const [rodar, ocupado] = useAcao(); const visto = useRef(null); const sujo = useRef(false); const espero = useRef(null)
  const editar = (d) => { sujo.current = true; mudar(d) }

  function usar(x, qual = 'todas') {
    const ps = qual === 'todas' ? x.placas : [x.placas[qual]]; const soma = new Map(); const faltou = new Set()
    for (const p of ps) for (const m of p.filamentos) { if (m.filamento_id) soma.set(m.filamento_id, (soma.get(m.filamento_id) || 0) + m.gramas); else faltou.add(m.tipo) }
    mudar({ nome: x.nome, minutos: ps.reduce((s, p) => s + p.minutos, 0), materiais: [...soma].map(([filamento_id, g]) => ({ filamento_id, gramas: Math.round(g * 100) / 100 })), miniatura: ps.find((p) => p.miniatura)?.miniatura || null, faltou: [...faltou], pecas: 1, preco: 0 })
    setFonte(x); setPlaca(qual); sujo.current = false
  }
  // Fatiou no Bambu? A conta aparece sozinha, desde que você não esteja no meio de outra.
  useEffect(() => {
    if (!fatias) return
    const meu = espero.current && fatias.find((x) => x.id === espero.current)
    if (meu?.pronto) { espero.current = null; usar(meu) } else if (meu?.erro) { espero.current = null; aviso(meu.erro, true) }
    const novo = fatias.find((x) => x.pronto && ['bambu', 'pasta'].includes(x.origem)); const k = novo ? `${novo.id}|${novo.criado}` : ''
    if (visto.current != null && k && k !== visto.current && !espero.current) { if (sujo.current) aviso(`${novo.nome} acabou de ser fatiado. Está na lista.`); else { usar(novo); aviso(`${novo.nome} chegou do Bambu Studio`) } }
    visto.current = k
  }, [fatias])
  useEffect(() => { if (!fatias?.some((x) => !x.pronto && !x.erro)) return; const t = setInterval(recarregar, 1500); return () => clearInterval(t) }, [fatias, recarregar])

  const n = Math.max(1, Number(f.pecas) || 1)
  const porPeca = { minutos: Math.round(f.minutos / n), materiais: f.materiais.map((m) => ({ ...m, gramas: Math.round((m.gramas / n) * 1000) / 1000 })), insumos: f.insumos, trabalho_min: Number(f.trabalho_min) || 0 }
  const pedido = JSON.stringify({ ...porPeca, minutos: f.minutos / n, impressora_id: f.impressora_id || null, margem: f.margem === '' ? null : Number(f.margem), preco: f.preco })
  useEffect(() => { let vivo = true; const t = setTimeout(() => chamar('POST', 'projetos/calcular', JSON.parse(pedido)).then((x) => vivo && setR(x), () => {}), 250); return () => { vivo = false; clearTimeout(t) } }, [pedido])

  const mandar = (a) => a && rodar(async () => { const x = await enviarArquivo(`bambu/arquivo?${new URLSearchParams({ nome: a.name, maquina: b.maquina, processo: b.processo, filamento: b.filamento })}`, a); espero.current = x.id; recarregar() })
  const k = r?.custo; const escolhido = r?.canais.find((x) => x.id === canal) || r?.canais[0]; const valores = { ...porPeca, preco: f.preco || escolhido?.sugerido || 0 }; const temConta = k?.total > 0
  return <div className="calc"><Cabeca titulo="Calculadora" sub={b && (b.instalado ? 'Fatie no Bambu Studio e a conta aparece aqui sozinha.' : 'Não achei o Bambu Studio neste PC. Dá para enviar arquivos já fatiados.')}>{b?.instalado && <button className="b" onClick={() => setS('perfis')}>Ligação com o Bambu</button>}</Cabeca>
    <div className="calcular"><div>
      <label className={`soltar ${sobre ? 'sobre' : ''}`} onDragOver={(e) => { e.preventDefault(); setSobre(true) }} onDragLeave={() => setSobre(false)} onDrop={(e) => { e.preventDefault(); setSobre(false); mandar(e.dataTransfer.files[0]) }}><FileBox size={26} /><span><strong>{ocupado ? 'Enviando…' : 'Solte um arquivo ou clique para escolher'}</strong><small>STL, STEP, 3MF ou G-code do Bambu, Orca, PrusaSlicer e Cura</small></span><input type="file" accept=".3mf,.gcode,.stl,.step,.stp,.obj" disabled={!b || ocupado} onChange={(e) => { mandar(e.target.files[0]); e.target.value = '' }} /></label>
      {fatias?.length > 0 && <ul className="linhas fatias">{fatias.slice(0, 6).map((x) => <li key={x.id} className={fonte?.id === x.id ? 'ativo' : ''}><button disabled={!x.pronto} onClick={() => usar(x)}>{x.placas?.[0]?.miniatura ? <img src={x.placas[0].miniatura} alt="" /> : <i className="quadro">{!x.pronto && !x.erro && <RefreshCw size={18} className="gira" />}</i>}<span className="cresce"><strong>{x.nome}</strong><small className={x.erro ? 'neg' : ''}>{x.erro || (x.pronto ? `${ORIGEM[x.origem]}, ${data(x.criado)}` : 'O Bambu Studio está fatiando…')}</small></span>{x.pronto && <span className="valor"><strong>{(Math.round(x.placas.reduce((s, p) => s + p.filamentos.reduce((a, m) => a + m.gramas, 0), 0) * 10) / 10).toLocaleString('pt-BR')} g</strong><small>{tempo(x.placas.reduce((s, p) => s + p.minutos, 0))}</small></span>}</button><button className="icone" aria-label={`Tirar ${x.nome} da lista`} onClick={() => rodar(() => chamar('DELETE', `fatias/${x.id}`))}><X size={17} /></button></li>)}</ul>}
      <div className="grade">
        {fonte?.placas.length > 1 && <Campo nome="Qual placa" largo><select value={placa} onChange={(e) => usar(fonte, e.target.value === 'todas' ? 'todas' : Number(e.target.value))}><option value="todas">Todas as {fonte.placas.length} placas</option>{fonte.placas.map((p, i) => <option key={i} value={i}>Placa {i + 1}{p.objetos.length ? `: ${p.objetos.slice(0, 2).join(', ')}` : ''}</option>)}</select></Campo>}
        <Campo nome="Nome da peça"><input {...c('nome')} /></Campo><Campo nome="Peças iguais nesta placa" dica={n > 1 ? 'Peso e tempo abaixo são da placa toda. A conta é por peça.' : null}><input type="number" min="1" {...c('pecas')} /></Campo>
        <div className="campo"><span>Tempo de impressão</span><Tempo minutos={f.minutos} mudar={(v) => editar({ minutos: v })} /></div><Campo nome="Impressora"><select {...c('impressora_id')}><option value="">Consumo padrão</option>{impressoras?.map((i) => <option key={i.id} value={i.id}>{i.nome}, {i.watts} W</option>)}</select></Campo>
        <div className="campo largo"><span>Filamento</span>{f.faltou.length > 0 && <p className="nota neg">Não achei {f.faltou.join(' nem ')} na sua prateleira. Escolha o rolo e o peso aqui, senão a conta sai menor.</p>}<Materiais lista={f.materiais} mudar={(v) => editar({ materiais: v, faltou: [] })} />{fonte?.estimado && <small>O Cura só informa metros. Calculei o peso como se fosse PLA.</small>}</div>
        <div className="campo largo"><span>Embalagem, tinta e outros insumos, por peça</span><Insumos lista={f.insumos} mudar={(v) => editar({ insumos: v })} ir={ir} /></div>
        <Campo nome="Seu tempo por peça (min)" dica="Limpar, lixar, pintar, embalar."><input type="number" min="0" placeholder="0" {...c('trabalho_min')} /></Campo><Campo nome="Margem desejada (%)"><input type="number" min="0" placeholder={r ? String(r.margem) : ''} {...c('margem')} /></Campo>
      </div></div>
      <aside className="caixa resultado" aria-live="polite">
        <h2>{canal ? `Preço na ${escolhido?.nome}` : 'Preço sugerido'}</h2>{temConta && <strong className="grandao">{reais(escolhido.sugerido)}</strong>}
        {temConta ? <><ul className="itens"><li><span>Filamento</span><strong>{reais(k.material)}</strong></li><li><span>Energia</span><strong>{reais(k.energia)}</strong></li><li><span>Desgaste</span><strong>{reais(k.desgaste)}</strong></li>{k.insumos > 0 && <li><span>Insumos</span><strong>{reais(k.insumos)}</strong></li>}<li className="total"><span>Custa por peça</span><strong>{reais(k.total)}</strong></li>{k.trabalho > 0 && <li><span>Seu tempo<small>entra só no preço</small></span><strong>{reais(k.trabalho)}</strong></li>}{k.falhas > 0 && <li><span>Reserva para falhas<small>entra só no preço</small></span><strong>{reais(k.falhas)}</strong></li>}</ul>
          {n > 1 && <p className="nota">A placa com {plural(n, 'peça', 'peças')} custa {reais(k.total * n)}.</p>}
          <Campo nome="Testar outro preço"><Dinheiro valor={f.preco} mudar={(v) => mudar({ preco: v })} /></Campo>
          <h3>Onde vender</h3><ul className="canais">{r.canais.map((x) => <li key={x.id || 0}><button aria-pressed={x.id === canal} onClick={() => setCanal(x.id)}><span><strong>{x.nome}</strong><small>{x.conferido ? `por ${reais(x.venda)}${x.taxa ? `, taxa de ${reais(x.taxa)}` : ''}` : 'falta informar a taxa'}</small></span><span className="valor"><strong className={x.sobra < 0 ? 'neg' : 'pos'}>{x.sobra < 0 ? 'perde ' : 'sobra '}{reais(Math.abs(x.sobra))}</strong><small>{x.venda > 0 ? `${Math.round((x.sobra / x.venda) * 100)}% do preço` : ''}</small></span></button></li>)}</ul>{r.canais.some((x) => !x.conferido) && <button className="liga" onClick={() => ir('financas', { aba: 'canais' })}>Informar as taxas</button>}
          <div className="acoes"><button className="b forte" onClick={() => setS('catalogo')}>Salvar no catálogo</button><button className="b" onClick={() => setS('proposta')}>Virar proposta</button></div></> : <><p>Falta o tempo de impressão ou o filamento. Escolha um arquivo e o app preenche os dois.</p><button className="b forte" disabled={!b || ocupado} onClick={() => document.querySelector('.soltar input').click()}>Escolher arquivo</button></>}
      </aside></div>
    {sub === 'perfis' && <Perfis b={b} fechar={() => setS(null)} />}{sub === 'catalogo' && <Catalogo f={f} valores={valores} ir={ir} fechar={() => setS(null)} />}{sub === 'proposta' && <Proposta f={f} valores={valores} canal={canal} ir={ir} fechar={() => setS(null)} />}</div>
}
