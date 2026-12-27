import { useRef, useState } from 'react'
import { Camera, Images, Trash2 } from 'lucide-react'
import { abrirFoto, iphone, lerTexto, reduzir } from '../aparelho.js'
import { chamar } from '../conexao.js'
import { coresDaFoto, lerEtiqueta, nomeDaCor, paraHex } from '../lib/filamento.js'
import { Cabeca } from '../bento.jsx'
import { Campo, Chave, CoresDoFio, Dinheiro, Rolo, aviso, plural, reais, useAcao } from '../ui.jsx'
import { ListaMateriais, NOVO } from './Filamentos.jsx'

let conta = 0
export function Leitor({ eu, ir }) {
  const [lista, setL] = useState([]); const [comprado, setC] = useState(false); const [rodar, ocupado] = useAcao(); const fila = useRef(Promise.resolve()); const dono = eu.papel === 'dono'
  const mudar = (k, d) => setL((l) => l.map((x) => (x.k === k ? { ...x, ...(typeof d === 'function' ? d(x) : d) } : x)))

  async function ler(k, arquivo) {
    let canvas
    try { canvas = reduzir(await abrirFoto(arquivo), 1600) } catch (e) { aviso(e.message, true); return setL((l) => l.filter((x) => x.k !== k)) }
    const mini = reduzir(canvas, 120); const px = mini.getContext('2d').getImageData(0, 0, mini.width, mini.height)
    const cores = coresDaFoto(px.data, mini.width, mini.height); const tela = reduzir(canvas, 900)
    mudar(k, { imagem: tela.toDataURL('image/jpeg', 0.82), tela, cores, hex: cores[0], cor: nomeDaCor(cores[0]) })
    let r = {}
    try { r = lerEtiqueta(await lerTexto(canvas)) } catch { /* segue só com a cor */ }
    const achou = ['marca', 'material', 'peso_rolo'].filter((c) => r[c])
    // O que a pessoa já digitou enquanto o app lia tem preferência. A cor da etiqueta dá o nome; a da foto, o tom.
    mudar(k, (x) => ({ lendo: false, achou, marca: x.marca || r.marca || '', material: x.material || r.material || '', ...(!x.mexeuCor && r.cor && { cor: r.cor, hex: r.hex, ...(r.efeito && { efeito: r.efeito, cores_fio: r.cores }) }), ...(r.peso_rolo && !x.mexeuPeso && { peso_rolo: r.peso_rolo }), ...(r.diametro && { diametro: r.diametro }), bico: r.bico || '', mesa: r.mesa || '' }))
  }
  const receber = (e) => {
    for (const a of [...e.target.files]) { const k = ++conta; setL((l) => [{ ...NOVO, k, lendo: true, achou: [], cores: [], cores_fio: [], cor: '', aberto: false }, ...l]); fila.current = fila.current.then(() => ler(k, a)) }
    e.target.value = ''
  }
  /** Num rolo de várias cores, cada toque soma um tom. Tocar de novo tira. */
  function tom(x, h) {
    if (!x.efeito) return mudar(x.k, { hex: h, cor: nomeDaCor(h), mexeuCor: true })
    const l = x.cores_fio.includes(h) ? x.cores_fio.filter((c) => c !== h) : [...x.cores_fio, h].slice(-8); if (l.length > 1) mudar(x.k, { cores_fio: l, hex: l[0], mexeuCor: true })
  }
  const pegarCor = (x) => (e) => {
    const r = e.currentTarget.getBoundingClientRect(); const px = Math.floor(((e.clientX - r.left) / r.width) * x.tela.width); const py = Math.floor(((e.clientY - r.top) / r.height) * x.tela.height)
    const d = x.tela.getContext('2d').getImageData(Math.max(0, px - 4), Math.max(0, py - 4), 9, 9).data; let s = [0, 0, 0]; let n = 0
    for (let i = 0; i < d.length; i += 4) if (d[i + 3]) { s = s.map((v, j) => v + d[i + j]); n++ }
    if (n) { const hex = paraHex(...s.map((v) => v / n)); tom(x, hex) }
  }
  const salvar = () => {
    const falta = lista.find((x) => !x.material.trim() || !x.cor.trim())
    if (falta) return aviso('Tem rolo sem material ou cor. Complete antes de guardar.', true)
    rodar(async () => {
      const prontos = []
      for (const x of lista) {
        const { k: _k, imagem, tela: _t, cores: _c, cores_fio, achou: _a, lendo: _l, aberto, ...f } = x
        const { foto } = imagem ? await chamar('POST', 'fotos', { base64: imagem }) : {}
        prontos.push({ ...f, cores: cores_fio, foto, comprado, fechados: aberto ? 0 : f.fechados, aberto_g: aberto ? f.aberto_g : 0 })
      }
      await chamar('POST', 'filamentos/lote', { lista: prontos }); setL([]); ir('filamentos')
    }, `${plural(lista.length, 'rolo guardado', 'rolos guardados')} na prateleira`)
  }
  const lendo = lista.some((x) => x.lendo); const rolos = lista.reduce((s, x) => s + (x.aberto ? 0 : Number(x.fechados) || 0), 0); const valor = lista.reduce((s, x) => s + (x.aberto ? 0 : x.preco_rolo * (Number(x.fechados) || 0)), 0)
  return <><Cabeca titulo="Ler rolos por foto" sub="Fotografe a etiqueta de perto, com a cor do filamento aparecendo. Pode fazer vários de uma vez." />
    <div className="capturar">{iphone && <label className="b forte"><Camera size={20} />{lista.length ? 'Fotografar o próximo' : 'Tirar foto'}<input type="file" accept="image/*" capture="environment" hidden onChange={receber} /></label>}<label className={`b ${iphone ? '' : 'forte'}`}><Images size={20} />Escolher fotos<input type="file" accept="image/*" multiple hidden onChange={receber} /></label></div>
    <ListaMateriais />
    <ul className="lidos">{lista.map((x) => <li key={x.k}>
      <div className="ladofoto">{x.imagem ? <button type="button" onClick={pegarCor(x)} aria-label="Toque na cor do filamento na foto"><img src={x.imagem} alt="" /></button> : <div className="semfoto">Abrindo…</div>}<small>Cor errada? Toque nela na foto.</small></div>
      <div className="grade"><p className="achado largo" role="status"><Rolo f={{ ...x, cores: x.cores_fio }} tamanho={40} />{x.lendo ? 'Lendo a etiqueta…' : x.achou.length ? 'Confira o que eu li e complete o resto.' : 'Só consegui ver a cor. Preencha o resto.'}</p>
        <Campo nome="Material"><input list="materiais" value={x.material} onChange={(e) => mudar(x.k, { material: e.target.value })} /></Campo><Campo nome="Marca"><input value={x.marca} onChange={(e) => mudar(x.k, { marca: e.target.value })} /></Campo>
        <Campo nome="Cor"><input value={x.cor} onChange={(e) => mudar(x.k, { cor: e.target.value, mexeuCor: true })} /></Campo>
        <div className="campo"><span>Tons da foto</span><div className="tons">{x.cores.map((h) => <button type="button" key={h} aria-label={nomeDaCor(h)} aria-pressed={x.efeito ? x.cores_fio.includes(h) : h === x.hex} style={{ background: h }} onClick={() => tom(x, h)} />)}</div></div>
        <CoresDoFio v={{ ...x, cores: x.cores_fio }} mudar={({ cores, ...d }) => mudar(x.k, { ...d, ...(cores && { cores_fio: cores }), mexeuCor: true })} />
        <Campo nome="Peso do rolo (g)"><input type="number" min="50" value={x.peso_rolo} onChange={(e) => mudar(x.k, { peso_rolo: e.target.value, mexeuPeso: true })} /></Campo>
        {x.aberto ? <Campo nome="Quanto resta (g)"><input type="number" min="0" value={x.aberto_g || ''} onChange={(e) => mudar(x.k, { aberto_g: e.target.value })} /></Campo> : <Campo nome="Rolos iguais"><input type="number" min="1" value={x.fechados} onChange={(e) => mudar(x.k, { fechados: e.target.value })} /></Campo>}
        {dono && <Campo nome="Preço do rolo"><Dinheiro valor={x.preco_rolo} mudar={(v) => mudar(x.k, { preco_rolo: v })} /></Campo>}
        <div className="largo entre"><Chave ligada={x.aberto} mudar={(v) => mudar(x.k, { aberto: v })}>Já está aberto</Chave><button className="icone" aria-label="Descartar esta foto" onClick={() => setL((l) => l.filter((y) => y.k !== x.k))}><Trash2 size={18} /></button></div></div>
    </li>)}</ul>
    {lista.length > 0 && <div className="salvar">{dono && rolos > 0 && valor > 0 && <Chave ligada={comprado} mudar={setC}>Compra nova: descontar {reais(valor)} do caixa</Chave>}<button className="b forte" disabled={ocupado || lendo} onClick={salvar}>{lendo ? 'Lendo…' : ocupado ? 'Guardando…' : `Guardar ${plural(lista.length, 'filamento', 'filamentos')}`}</button></div>}</>
}
