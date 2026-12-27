import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Camera, Check, ChevronRight, Ellipsis, Layers, List, Pause, Pencil, Play, Plus, Settings2, Shapes, Thermometer, TriangleAlert, Video, Wrench } from 'lucide-react'
import { chamar, useDados } from '../conexao.js'
import { useCelular } from '../aparencia.js'
import { Anel, Cabeca, Cartao, Desenho, Esqueleto, Imagem, Menu, Progresso, Selo, juntar } from '../bento.jsx'
import { Campo, Chave, Espera, Folha, perguntar, peso, plural, reais, useAcao, useForm } from '../ui.jsx'

const relogio = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}h ${String(Math.round(m % 60)).padStart(2, '0')}m`
const FALA = { livre: ['Livre', 'verde'], preparando: ['Preparando', 'azul'], imprimindo: ['Imprimindo', 'azul'], pausada: ['Pausada', 'ambar'], terminou: ['Terminou', 'verde'], falhou: ['Falhou', 'vermelho'], manutencao: ['Em manutenção', 'ambar'] }
const STATUS = { novo: ['Aguardando aprovação', 'ambar'], aceito: ['Na fila', ''], imprimindo: ['Em produção', 'azul'], pronto: ['Concluído', 'verde'] }

function FormImpressora({ i, eu, fechar }) {
  const [f, mudar, c] = useForm({ nome: '', modelo: '', watts: 150, estado: 'livre', manutencao: '', notas: '', ip: '', codigo: '', serie: '', ...i }); const [rodar, ocupado] = useAcao(); const [liga, setL] = useState(!!i?.ip)
  return <Folha titulo={i ? 'Editar impressora' : 'Nova impressora'} fechar={fechar}><form className="grade" onSubmit={(e) => { e.preventDefault(); rodar(async () => { const { ip, codigo, serie, ...x } = f; await chamar(i ? 'PUT' : 'POST', i ? `impressoras/${i.id}` : 'impressoras', { ...x, ...(eu.papel === 'dono' && { ip: liga ? ip : '', codigo, serie }) }); fechar() }, 'Impressora salva') }}>
    <Campo nome="Nome"><input required placeholder="Bambu Lab A1" {...c('nome')} /></Campo><Campo nome="Modelo"><input {...c('modelo')} /></Campo><Campo nome="Consumo médio (watts)"><input type="number" min="1" {...c('watts')} /></Campo><Campo nome="Última manutenção"><input type="date" {...c('manutencao')} /></Campo><Campo nome="Anotações" largo><textarea rows={2} {...c('notas')} /></Campo>
    {eu.papel === 'dono' && <div className="largo junto"><Chave ligada={liga} mudar={setL}>Acompanhar ao vivo (Bambu Lab)</Chave>
      {liga && <><p className="nota">O app lê progresso, temperatura e câmera direto da impressora, pela sua rede. Na tela dela, abra Configurações e veja o endereço IP e o código de acesso. Para pausar e retomar por aqui, ligue também o Modo LAN e o Modo Desenvolvedor.</p><div className="grade2"><Campo nome="Endereço IP"><input required placeholder="192.168.0.20" {...c('ip')} /></Campo><Campo nome="Código de acesso"><input type="password" autoComplete="off" required={!i?.ip || i.ip !== f.ip} placeholder={i?.ip ? 'Já guardado' : ''} {...c('codigo')} /></Campo></div><Campo nome="Número de série (só se o app pedir)"><input {...c('serie')} /></Campo></>}</div>}
    <div className="largo"><Chave ligada={f.estado === 'manutencao'} mudar={(v) => mudar({ estado: v ? 'manutencao' : 'livre' })}>Está em manutenção</Chave></div>
    <div className="rodape">{i && <button type="button" className="liga neg" onClick={async () => (await perguntar('Tirar esta impressora?', 'O histórico dos pedidos continua.', 'Tirar', true)) && rodar(async () => { await chamar('DELETE', `impressoras/${i.id}`); fechar() })}>Tirar impressora</button>}<button className="b forte" disabled={ocupado}>Salvar</button></div></form></Folha>
}

/** Busca uma foto por vez. Só pede a próxima depois que a anterior chegou. */
function useCamera(id, ligada, espera) {
  const [s, setS] = useState({}); useEffect(() => {
    if (!ligada) return setS({}); let vivo = true; let t
    const ver = async () => { if (!document.hidden) { try { const r = await chamar('GET', `impressoras/${id}/camera`); if (vivo) setS({ src: `data:image/jpeg;base64,${r.jpeg}` }) } catch (e) { if (vivo) setS((a) => ({ ...a, erro: e.message, falhas: (a.falhas || 0) + 1 })) } } if (vivo) t = setTimeout(ver, espera) }
    ver(); return () => { vivo = false; clearTimeout(t) }
  }, [id, ligada, espera]); return s
}
function CameraAoVivo({ i, fechar }) {
  const s = useCamera(i.id, true, 700)
  return <Folha titulo={`Câmera da ${i.nome}`} fechar={fechar} larga>{s.src ? <img className="ao-vivo" src={s.src} alt={`Câmera da ${i.nome}`} /> : <div className="ao-vivo espera-c"><Desenho nome="impressora" /><p role="status">{s.erro || 'Abrindo a câmera…'}</p></div>}{s.src && s.erro && <p className="neg">{s.erro}</p>}</Folha>
}
function Miniatura({ i, abrir }) {
  const s = useCamera(i.id, !!i.conexao?.online, 6000)
  return i.conexao?.online ? <button className="miniatura" aria-label={`Ver câmera da ${i.nome}`} onClick={abrir}>{s.src ? <img src={s.src} alt="" /> : <Desenho nome="impressora" />}{s.src && <i className="gravando" />}</button> : <span className="miniatura"><Desenho nome="impressora" /></span>
}
function VerErro({ i, fechar, falha }) {
  const [rodar, ocupado] = useAcao(); const c = i.conexao || {}
  return <Folha titulo={i.nome} fechar={fechar} estreita><ul className="itens"><li><span>Situação</span><strong>{FALA[i.estado][0]}</strong></li>{c.peca && <li><span>Arquivo</span><strong>{c.peca}</strong></li>}{i.pct != null && <li><span>Parou em</span><strong>{i.pct}%</strong></li>}{c.camadas > 0 && <li><span>Camada</span><strong>{c.camada} de {c.camadas}</strong></li>}{c.codigo && <li><span>Código do erro</span><strong className="copiavel">{c.codigo}</strong></li>}</ul>
    <p>{c.codigo ? 'A tela da impressora explica esse código. Resolva por lá antes de retomar.' : 'A impressora não informou o motivo. Olhe a mesa, o bico e o filamento antes de continuar.'}</p>
    <div className="acoes"><button className="b" onClick={() => { fechar(); falha() }}>Registrar falha</button>{i.estado === 'pausada' && <button className="b perigo" disabled={ocupado} onClick={async () => (await perguntar('Cancelar esta impressão?', 'A impressora para e a peça não pode ser continuada.', 'Cancelar impressão', true)) && rodar(async () => { await chamar('POST', `impressoras/${i.id}/comando`, { comando: 'parar' }); fechar() }, 'Impressão cancelada')}>Cancelar impressão</button>}</div></Folha>
}

function Maquina({ i, fila, ir, editar, iniciar, falha }) {
  const [rodar, ocupado] = useAcao(); const [cam, setC] = useState(false); const [erro, setE] = useState(false); const celular = useCelular(); const c = i.conexao || {}; const p = i.pedido; const [nome, tom] = FALA[i.estado]; const alerta = ['pausada', 'falhou'].includes(i.estado)
  const ativa = ['imprimindo', 'preparando', 'pausada'].includes(i.estado); const fio = p?.fio; const mandar = (comando, ok) => rodar(() => chamar('POST', `impressoras/${i.id}/comando`, { comando }), ok); const prox = fila.find((x) => x.estado === 'aceito')
  const status = [nome, i.pct != null && ativa && `${i.pct}%${i.estimado ? (celular ? ' est.' : ' estimado') : ''}`]
  return <section className={`cartao maquina ${alerta ? 'em-alerta' : ''}`}><header><div><h2><span className="so-pc-i">{i.numero} — </span>{i.nome}<span className={`so-cel t-${ativa && !alerta ? 'verde' : tom}`}> — {alerta ? 'Alerta' : ativa ? 'Ativa' : nome}</span></h2><p className={`status t-${alerta && i.estado === 'falhou' ? 'vermelho' : tom}`}>{juntar(...status, !celular && (p || c.peca) && <span>{p ? <button className="liga" onClick={() => ir('pedidos', { id: p.id })}>{p.nome}</button> : c.peca}</span>)}</p></div><button className="icone" aria-label={`Editar ${i.nome}`} title="Editar impressora" onClick={editar}><Settings2 size={17} /></button><Miniatura i={i} abrir={() => setC(true)} /></header>
    {alerta && <div className="quadro-alerta"><p><TriangleAlert size={16} />{i.estado === 'falhou' ? 'A impressão falhou' : c.codigo ? `Falha detectada pela impressora, código ${c.codigo}` : 'Impressão em pausa'}</p><div className="acoes">{i.estado === 'pausada' ? <button className="b forte" disabled={ocupado} onClick={() => mandar('retomar', 'Impressão retomada')}><Play size={16} />Retomar</button> : <button className="b forte" onClick={() => falha()}>Registrar falha</button>}<button className="b" onClick={() => setE(true)}>Ver erro</button></div></div>}
    <div className="dentro-m">{!alerta && <Imagem foto={p?.foto} desenho={ativa || p ? 'peca' : 'mesa'} className={ativa || p ? '' : 'apagado'} />}
      <div className="fatos">
        {(p || c.peca) && <div className="f-peca"><dt>Peça</dt><dd>{p ? <button className="liga" onClick={() => ir('pedidos', { id: p.id })}>{p.nome}</button> : c.peca}</dd></div>}
        {fio && <div className="com-fio"><dt>Filamento</dt><dd className="com-pct"><span>{fio.nome} {i.pct != null ? `(${Math.round((fio.gramas * i.pct) / 100)}g / ${fio.gramas}g)` : `(${fio.gramas}g)`}{fio.cores > 1 && ` e mais ${fio.cores - 1}`}</span>{ativa && i.pct != null && <b>{i.pct}%</b>}</dd></div>}
        {ativa && i.pct != null && <div className="f-barra"><Progresso v={i.pct} rotulo={`Progresso da ${i.nome}`} /></div>}
        {ativa && i.restante != null && <div><dt>Tempo restante</dt><dd>{i.estimado && i.restante === 0 ? 'Já deve ter terminado' : relogio(i.restante)}</dd></div>}
        {c.online && <div><dt>Temperatura</dt><dd className="graus"><Thermometer size={15} /><span>Bico: <b>{c.bico ?? '?'}°C</b></span><i /><span>Mesa: <b>{c.mesa ?? '?'}°C</b></span></dd></div>}
        {!ativa && !p && !alerta && <p className="nota">{i.estado === 'manutencao' ? 'Volta para a fila quando você liberar.' : prox ? `Próximo da fila: ${prox.nome}` : 'Nada na fila para ela.'}</p>}
        {i.conexao && !c.online && <p className="nota">{c.erro}</p>}
      </div>
      <div className="acoes comandos">
        {i.estado === 'imprimindo' && c.online && <button className="b" disabled={ocupado} onClick={() => mandar('pausar', 'Impressão pausada')}><Pause size={16} />Pausar</button>}
        {c.online && !alerta && <button className="b" onClick={() => setC(true)}><Video size={16} />Ver câmera</button>}
        {p && (i.estimado || i.estado === 'terminou' || (!c.online && !i.estimado)) && <button className="b" disabled={ocupado} onClick={() => rodar(() => chamar('POST', `pedidos/${p.id}/estado`, { estado: 'pronto' }), 'Pedido pronto. O filamento já foi descontado.')}><Check size={16} />Ficou pronto</button>}
        {p && !c.online && <button className="b" onClick={() => falha()}><TriangleAlert size={16} />Falhou</button>}
        {i.estado === 'livre' && !p && prox && <button className="b forte" onClick={() => iniciar(prox, i)}><Play size={16} />Iniciar</button>}
        {i.estado === 'manutencao' && <button className="b" disabled={ocupado} onClick={() => rodar(() => chamar('PUT', `impressoras/${i.id}`, { ...i.crua, estado: 'livre' }), 'Impressora liberada')}><Wrench size={16} />Liberar</button>}</div></div>
    {cam && <CameraAoVivo i={i} fechar={() => setC(false)} />}{erro && <VerErro i={i} falha={falha} fechar={() => setE(false)} />}</section>
}

function Iniciar({ p, maquinas, fechar }) {
  const livres = maquinas.filter((i) => i.estado !== 'manutencao' && !i.pedido); const [m, setM] = useState(livres[0]?.id || ''); const [rodar, ocupado] = useAcao()
  return <Folha titulo={`Iniciar pedido ${p.id}`} fechar={fechar} estreita><form className="pilha" onSubmit={(e) => { e.preventDefault(); rodar(async () => { await chamar('POST', `pedidos/${p.id}/comecar`, { impressora_id: m || null }); fechar() }, 'Pedido em produção') }}><p>{p.nome}, {relogio(p.minutos)}.</p>
    <Campo nome="Em qual impressora"><select value={m} onChange={(e) => setM(Number(e.target.value) || '')}>{livres.map((i) => <option key={i.id} value={i.id}>{i.nome}</option>)}<option value="">Sem escolher</option></select></Campo><p className="nota">Mande o arquivo pela impressora ou pelo Bambu Studio. Aqui o pedido passa para produção e o tempo começa a contar.</p><button className="b forte" disabled={ocupado}><Play size={16} />Iniciar</button></form></Folha>
}

export function Oficina({ eu, ir, registrarFalha }) {
  const { dados: d, erro, recarregar } = useDados('oficina'); const { dados: cruas } = useDados('impressoras'); const { dados: fil } = useDados('filamentos'); const [form, setF] = useState(null); const [ini, setI] = useState(null); const [rodar] = useAcao(); const dono = eu.papel === 'dono'; const lista = useRef()
  // O tempo estimado anda sozinho, então confere de meio em meio minuto.
  useEffect(() => { const t = setInterval(() => !document.hidden && recarregar(), 30e3); return () => clearInterval(t) }, [recarregar])
  const titulo = <Cabeca titulo="Oficina de Impressão 3D" celular={false}><button className="b forte" onClick={() => ir('pedidos', { criar: true })}><Plus size={17} />Adicionar impressão</button>{dono && <button className="b" onClick={() => ir('calculadora')}><Layers size={17} />Fatiador integrado</button>}</Cabeca>
  if (!d || !cruas) return <>{titulo}{erro ? <Espera erro={erro} recarregar={recarregar} /> : <Esqueleto n={5} />}</>
  const maquinas = d.impressoras.map((i) => ({ ...i, crua: cruas.find((x) => x.id === i.id) })); const ativas = maquinas.filter((i) => ['imprimindo', 'preparando'].includes(i.estado)).length; const espera = d.fila.filter((p) => p.estado === 'aceito'); const iniciar = (p) => setI(p)
  const rolos = [...(fil || [])].filter((f) => f.total_g > 0 || f.baixo).sort((a, b) => Number(!!b.baixo) - Number(!!a.baixo) || b.aberto_g - a.aberto_g).slice(0, 4); const c = d.conta
  const mais = (p) => <Menu rotulo={`Ações do pedido ${p.id}`} botao={<Ellipsis size={18} />}>{p.estado === 'aceito' && <button onClick={() => iniciar(p)}><Play size={16} /><span>Iniciar impressão</span></button>}{p.estado === 'novo' && <button onClick={() => ir('pedidos', { id: p.id })}><Check size={16} /><span>Responder ao cliente</span></button>}{p.estado === 'imprimindo' && <button onClick={() => rodar(() => chamar('POST', `pedidos/${p.id}/estado`, { estado: 'pronto' }), 'Pedido pronto. O filamento já foi descontado.')}><Check size={16} /><span>Ficou pronto</span></button>}<button onClick={() => ir('pedidos', { id: p.id })}><Pencil size={16} /><span>Abrir pedido</span></button></Menu>
  return <div className="bento oficina">{titulo}
    <div className="sub-t so-pc"><div><h2>Oficina — Gerenciamento 3D</h2><p>{juntar(plural(ativas, 'impressora em atividade', 'impressoras em atividade'), plural(espera.length, 'pedido na fila', 'pedidos na fila'))}</p></div><div className="acoes">{d.alertas[0] && <button className="alerta" onClick={() => document.querySelector('.maquina.em-alerta, .maquina')?.scrollIntoView({ block: 'center' })}><TriangleAlert size={16} />Aviso: {d.alertas[0].texto}</button>}<button className="b" onClick={() => setF({})}><Plus size={16} />Impressora</button></div></div>
    {d.alertas.map((a) => <button key={a.texto} className="alerta so-cel" onClick={() => document.querySelector('.maquina.em-alerta, .maquina')?.scrollIntoView({ block: 'start' })}><TriangleAlert size={17} /><span>{a.texto}</span><ChevronRight size={18} /></button>)}
    {maquinas.length ? <div className="b2 maquinas-b">{maquinas.map((i) => <Maquina key={i.id} i={i} fila={d.fila} ir={ir} iniciar={iniciar} falha={registrarFalha} editar={() => setF(i.crua)} />)}</div>
      : <Cartao className="vazio-g"><Desenho nome="impressora" /><div><h2>Cadastre sua primeira impressora</h2><p>Com uma Bambu Lab na mesma rede, dá para ver progresso, temperatura e câmera aqui. As outras mostram o tempo estimado de cada pedido.</p><button className="b forte" onClick={() => setF({})}><Plus size={17} />Cadastrar impressora</button></div></Cartao>}
    <div className="pares so-cel"><button className="cartao" onClick={() => ir('filamentos')}><span><Shapes size={17} />Filamento<ChevronRight size={17} /></span><strong>{peso((fil || []).reduce((s, f) => s + f.total_g, 0))}</strong><small>{plural((fil || []).filter((f) => f.aberto_g > 0).length, 'rolo aberto', 'rolos abertos')}</small></button><button className="cartao" onClick={() => ir('pedidos', { filtro: 'fila' })}><span><List size={17} />Fila<ChevronRight size={17} /></span><strong>{plural(espera.length, 'pendente', 'pendentes')}</strong><small>Est. {relogio(espera.reduce((s, p) => s + p.minutos, 0))}</small></button></div>
    <div className={dono ? 'b2 so-pc' : 'so-pc'}><Cartao titulo="Estoque de Filamentos" acao={<button className="b" onClick={() => ir('leitor')}><Camera size={16} />Cadastrar rolo</button>}>
      {rolos.length ? <ul className="aneis">{rolos.map((f) => <li key={f.id}><button onClick={() => ir('filamentos', { id: f.id })}><Anel v={(f.aberto_g || (f.fechados ? f.peso_rolo : 0)) / f.peso_rolo} cor={f.hex} tamanho={58} grossura={14} rotulo={`${f.material} ${f.cor}`} /><strong>{f.material} {f.cor}</strong><small className={f.baixo ? 't-ambar' : ''}>{peso(f.total_g)}{f.baixo ? ', acabando' : ''}</small></button></li>)}</ul> : <p className="nota centro">Nenhum rolo na prateleira. Fotografe a etiqueta e o app preenche o resto.</p>}</Cartao>
      {dono && <Cartao titulo="Calculadora de Custos" className="conta-b">{c ? <><p className="peca-c"><Shapes size={17} />{c.nome}</p><dl><div><dt>Material</dt><dd>{reais(c.custo.material)}</dd></div><i>+</i><div><dt>Energia</dt><dd>{reais(c.custo.energia)}</dd></div><i>+</i><div><dt>Depreciação</dt><dd>{reais(c.custo.desgaste)}</dd></div>{c.custo.insumos > 0 && <><i>+</i><div><dt>Insumos</dt><dd>{reais(c.custo.insumos)}</dd></div></>}<i>=</i><div><dt>Custo total</dt><dd>{reais(c.custo.total)}</dd></div></dl><footer><button onClick={() => ir('calculadora')}>Margem {c.margem}% <ArrowRight size={15} /></button><strong>Preço sugerido: {reais(c.sugerido)}</strong></footer></> : <div className="centro"><p className="nota">Fatie uma peça ou digite peso e tempo, e o app calcula custo e preço.</p><button className="b forte" onClick={() => ir('calculadora')}>Fazer uma conta</button></div>}</Cartao>}</div>
    <Cartao titulo="Fila de Pedidos & Projetos" className="fila-b so-pc" acao={d.fila.length > 0 && <button className="liga" onClick={() => ir('pedidos')}>Ver todos</button>}>
      {d.fila.length ? <div className="rolar"><table ref={lista} className="tabela"><thead><tr><th>Pedido</th><th>Peça / Arquivo</th><th>Cliente</th><th>Tempo est.</th><th>Status</th><th>Ações</th></tr></thead><tbody>{d.fila.slice(0, 12).map((p) => <tr key={p.id}><td>#{p.id}</td><td>{p.nome}</td><td>{p.cliente}</td><td>{p.minutos ? relogio(p.minutos) : 'sem tempo'}</td><td><Selo tom={STATUS[p.estado][1]}>{STATUS[p.estado][0]}</Selo></td><td><div><button className="icone" aria-label={`Abrir pedido ${p.id}`} onClick={() => ir('pedidos', { id: p.id })}><Pencil size={16} /></button>{mais(p)}</div></td></tr>)}</tbody></table></div> : <div className="centro"><p className="nota">Nenhum pedido na fila.</p><button className="b" onClick={() => ir('pedidos', { criar: true })}><Plus size={16} />Novo pedido</button></div>}</Cartao>
    <section className="proximos so-cel"><h2>Próximos na fila ({espera.length})</h2>{espera.length ? <ul>{espera.slice(0, 6).map((p) => <li key={p.id}><button onClick={() => ir('pedidos', { id: p.id })}><strong>{juntar(`#${p.id}`, p.nome)}</strong><small>{juntar(relogio(p.minutos), p.fio?.nome)}</small></button><button className="b forte" onClick={() => iniciar(p)}>Iniciar</button></li>)}</ul> : <p className="nota">Nada esperando. Os pedidos aprovados aparecem aqui.</p>}<button className="b largo-c" onClick={() => setF({})}><Plus size={16} />Adicionar impressora</button></section>
    {form && <FormImpressora i={form.id ? form : null} eu={eu} fechar={() => setF(null)} />}{ini && <Iniciar p={ini} maquinas={maquinas} fechar={() => setI(null)} />}
  </div>
}
