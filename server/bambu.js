// Conversa com o Bambu Studio: fatia modelos sem abrir a tela dele e percebe o que você fatiou lá.
import { spawn } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { agora } from './banco.js'
import { Erro } from './seguranca.js'
import { abrirZip, semXml } from './zip.js'

// ---------- leitura de arquivos fatiados ----------
export function segundos(t) {
  let s = 0
  for (const [, n, u] of t.matchAll(/([\d.]+)\s*([dhms])/g)) s += Number(n) * { d: 86400, h: 3600, m: 60, s: 1 }[u]
  return s
}
const lista = (v) => (v || '').split(/[;,]/).map((x) => x.trim().replace(/^"|"$/g, ''))
/** Lê o começo e o fim de um G-code de Bambu, Orca, PrusaSlicer ou Cura. */
export function lerGcode(t) {
  const valor = (r) => t.match(r)?.[1]?.trim()
  const programa = /BambuStudio/.test(t) ? 'Bambu Studio' : /OrcaSlicer/.test(t) ? 'OrcaSlicer' : /PrusaSlicer/.test(t) ? 'PrusaSlicer' : /Cura_SteamEngine|;FLAVOR:/.test(t) ? 'Cura' : 'Outro fatiador'
  const cura = valor(/^;TIME:(\d+)/m); const tempo = valor(/total estimated time:\s*([^\n;]+)/) || valor(/estimated printing time \(normal mode\)\s*=\s*([^\n]+)/)
  const seg = cura ? Number(cura) : tempo ? segundos(tempo) : 0
  const tipos = lista(valor(/^; filament_type = (.*)$/m)); const cores = lista(valor(/^; filament_colou?r = (.*)$/m)); const cores2 = lista(valor(/^; extruder_colour = (.*)$/m))
  let gramas = []; let indices = []; let estimado = false
  const bambu = valor(/^; total filament weight \[g\]\s*:\s*(.*)$/m); const prusa = valor(/^; filament used \[g\]\s*=\s*(.*)$/m)
  if (bambu) { gramas = lista(bambu).map(Number); indices = lista(valor(/^; filament:\s*(.*)$/m)).map((x) => Number(x) - 1) }
  else if (prusa) gramas = lista(prusa).map(Number)
  else {
    const m = valor(/^;Filament used:\s*(.*)$/m)
    // O Cura só informa metros. Calcula o peso com densidade de PLA.
    if (m) { gramas = lista(m).map((x) => parseFloat(x) * 100 * Math.PI * 0.0875 ** 2 * 1.24); estimado = true }
  }
  const cor = (c) => (/^#[0-9a-f]{6}/i.test(c || '') ? c.slice(0, 7).toLowerCase() : null)
  const filamentos = gramas.map((g, k) => { const i = indices.length === gramas.length && indices[k] >= 0 ? indices[k] : k; return { tipo: (tipos[i] || tipos[0] || 'PLA').toUpperCase(), cor: cor(cores[i]) || cor(cores2[i]), gramas: Math.round(g * 100) / 100 } }).filter((f) => f.gramas > 0)
  if (!seg && !filamentos.length) return null
  return { programa, estimado, impressora: valor(/^; printer_(?:model|settings_id) = (.*)$/m) || '', placas: [{ minutos: Math.ceil(seg / 60), filamentos, objetos: [] }] }
}
/** Lê um .3mf já fatiado. Devolve null se ele ainda não passou pelo fatiador. */
export function ler3mf(b) {
  const z = abrirZip(b); const info = z.ler('Metadata/slice_info.config')?.toString('utf8') || ''; const placas = []
  for (const [, p] of info.matchAll(/<plate>([\s\S]*?)<\/plate>/g)) {
    const meta = (k) => p.match(new RegExp(`<metadata key="${k}" value="([^"]*)"`))?.[1]
    const filamentos = [...p.matchAll(/<filament ([^>]*)>/g)].map(([, a]) => { const v = (k) => a.match(new RegExp(`(?:^|\\s)${k}="([^"]*)"`))?.[1]; return { tipo: (v('type') || 'PLA').toUpperCase(), cor: /^#[0-9a-f]{6}/i.test(v('color') || '') ? v('color').slice(0, 7).toLowerCase() : null, gramas: Number(v('used_g')) || 0 } }).filter((f) => f.gramas > 0)
    if (!filamentos.length) continue
    const n = meta('index') || placas.length + 1; const png = z.ler(`Metadata/plate_${n}.png`)
    placas.push({ minutos: Math.ceil(Number(meta('prediction') || 0) / 60), filamentos, objetos: [...new Set([...p.matchAll(/<object [^>]*name="([^"]*)"/g)].map((m) => semXml(m[1])))].slice(0, 12), ...(png && png.length > 200 && png.length < 400e3 && { miniatura: `data:image/png;base64,${png.toString('base64')}` }) })
  }
  return placas.length ? { programa: 'Bambu Studio', estimado: false, impressora: '', placas } : null
}
async function pontas(arq) {
  const h = await fsp.open(arq)
  try {
    const { size } = await h.stat(); const n = 512 * 1024; const a = Buffer.alloc(Math.min(n, size)); await h.read(a, 0, a.length, 0)
    const c = Buffer.alloc(Math.min(n, Math.max(0, size - n))); if (c.length) await h.read(c, 0, c.length, size - c.length)
    return a.toString('utf8') + '\n' + c.toString('utf8')
  } finally { await h.close() }
}
export async function lerFatiado(arq) {
  if (/\.gcode$/i.test(arq)) return lerGcode(await pontas(arq))
  if (/\.3mf$/i.test(arq)) { try { return ler3mf(await fsp.readFile(arq)) } catch { throw new Erro(400, 'Esse arquivo 3MF está com defeito.') } }
  return null
}
export const nomeLimpo = (n) => path.basename(n).replace(/(\.gcode)?\.(3mf|gcode|stl|step|stp|obj)$/i, '').replace(/_?plate_?\d+$/i, '').replace(/[_]+/g, ' ').trim().slice(0, 100) || 'Peça'

// ---------- programa instalado ----------
export function criarBambu({ db, neg, pasta, mudou, vigiar = true }) {
  const exe = [process.env.CAMADA_BAMBU, 'C:/Program Files/Bambu Studio/bambu-studio.exe', path.join(os.homedir(), 'AppData/Local/Programs/Bambu Studio/bambu-studio.exe')].find((x) => x && fs.existsSync(x)) || null
  const raiz = exe && path.join(path.dirname(exe), 'resources/profiles/BBL'); const dele = path.join(process.env.APPDATA || '', 'BambuStudio'); const oficina = path.join(pasta, 'bambu')
  fs.rmSync(oficina, { recursive: true, force: true }); fs.mkdirSync(oficina, { recursive: true })
  const json = (a) => JSON.parse(fs.readFileSync(a, 'utf8'))

  /** O que está escolhido agora no Bambu Studio. */
  function escolhido() {
    try {
      const p = JSON.parse(fs.readFileSync(path.join(dele, 'BambuStudio.conf'), 'utf8').replace(/\n# MD5[\s\S]*$/, '')).presets || {}
      return { maquina: p.machine || '', processo: p.process || '', filamento: p.filaments?.[0] || '' }
    } catch { return { maquina: '', processo: '', filamento: '' } }
  }

  const cache = {}
  function perfis(tipo) {
    if (cache[tipo] && cache[tipo].quando > Date.now() - 60e3) return cache[tipo].m
    const m = new Map(); const pastas = raiz ? [path.join(raiz, tipo)] : []
    try { for (const u of fs.readdirSync(path.join(dele, 'user'))) pastas.push(path.join(dele, 'user', u, tipo)) } catch { /* sem perfis próprios */ }
    pastas.forEach((d, i) => { let nomes = []; try { nomes = fs.readdirSync(d) } catch { return } for (const n of nomes) if (n.endsWith('.json')) { try { const j = json(path.join(d, n)); m.set(j.name || n.slice(0, -5), { j, meu: i > 0 }) } catch { /* perfil ilegível: pula */ } } })
    cache[tipo] = { m, quando: Date.now() }
    return m
  }
  function completo(tipo, nome, vistos = 0) {
    const p = perfis(tipo).get(nome); if (!p || vistos > 12) throw new Erro(404, `Não achei o perfil "${nome}" no Bambu Studio.`)
    let r = p.j.inherits ? completo(tipo, p.j.inherits, vistos + 1) : {}
    for (const i of [].concat(p.j.include || [])) r = { ...r, ...completo(tipo, i, vistos + 1) }
    return { ...r, ...p.j }
  }
  const usavel = (p) => p.meu || p.j.instantiation === 'true'
  function opcoes(maquina) {
    const maquinas = [...perfis('machine')].filter(([, p]) => usavel(p)).map(([n]) => n).sort()
    const servem = (tipo) => [...perfis(tipo)].filter(([, p]) => usavel(p)).filter(([n]) => { try { return [].concat(completo(tipo, n).compatible_printers || []).includes(maquina) } catch { return false } }).map(([n]) => n).sort()
    return { maquinas, processos: servem('process'), filamentos: servem('filament') }
  }

  // ---------- fatiar ----------
  let fila = Promise.resolve(); const filhos = new Set()
  async function rodar(args, saida) {
    await new Promise((ok, falha) => {
      const f = spawn(exe, args, { windowsHide: true, stdio: 'ignore', cwd: saida }); filhos.add(f)
      const t = setTimeout(() => { f.kill(); falha(new Erro(504, 'O Bambu Studio demorou mais de 10 minutos. Fatie essa peça na tela dele.')) }, 600e3)
      f.on('error', (e) => { clearTimeout(t); filhos.delete(f); falha(e) }); f.on('exit', () => { clearTimeout(t); filhos.delete(f); ok() })
    })
    let r = null; try { r = json(path.join(saida, 'result.json')) } catch { /* sem resultado */ }
    if (!r || r.return_code !== 0) throw new Erro(422, `O Bambu Studio não conseguiu fatiar${r?.error_string ? `: ${String(r.error_string).slice(0, 200)}` : '. Abra a peça nele para ver o motivo.'}`)
  }
  async function fatiar(arq, { maquina, processo, filamento }) {
    if (!exe) throw new Erro(409, 'Não achei o Bambu Studio neste PC.')
    const saida = path.join(oficina, crypto.randomUUID()); await fsp.mkdir(saida)
    try {
      const args = ['--datadir', path.join(oficina, 'dados')]; const proprio = /\.3mf$/i.test(arq) && abrirZip(await fsp.readFile(arq)).nomes.includes('Metadata/project_settings.config')
      if (!proprio) {
        const grava = (tipo, nome) => { const j = completo(tipo, nome); delete j.inherits; delete j.include; j.from = 'system'; const a = path.join(saida, `${tipo}.json`); fs.writeFileSync(a, JSON.stringify(j)); return a }
        args.push('--load-settings', `${grava('machine', maquina)};${grava('process', processo)}`, '--load-filaments', grava('filament', filamento), '--arrange', '1', '--orient', '1')
      }
      args.push('--slice', '0', '--outputdir', saida, '--export-3mf', 'pronto.gcode.3mf', arq)
      await rodar(args, saida)
      const d = ler3mf(await fsp.readFile(path.join(saida, 'pronto.gcode.3mf')))
      if (!d) throw new Erro(422, 'O Bambu Studio fatiou, mas não informou o peso.')
      return { ...d, impressora: proprio ? '' : maquina }
    } finally { await fsp.rm(saida, { recursive: true, force: true }).catch(() => {}) }
  }

  const gravar = (id, d) => { db.mudar('fatias', id, d); mudou() }
  /** Recebe um arquivo enviado pela calculadora. Já fatiado: lê na hora. Modelo puro: manda para o Bambu. */
  async function receber(tmp, nome, escolha) {
    const ext = nome.toLowerCase().match(/\.(3mf|gcode|stl|step|stp|obj)$/)?.[0]
    if (!ext) throw new Erro(400, 'Use um arquivo 3MF, G-code, STL, STEP ou OBJ.')
    const dir = path.join(oficina, crypto.randomUUID()); await fsp.mkdir(dir); const arq = path.join(dir, `peca${ext}`); await fsp.rename(tmp, arq)
    const limpar = () => fsp.rm(dir, { recursive: true, force: true }).catch(() => {})
    try {
      const pronto = await lerFatiado(arq); const base = { chave: `envio:${crypto.randomUUID()}`, nome: nomeLimpo(nome), criado: agora() }
      if (pronto) { await limpar(); return { id: db.inserir('fatias', { ...base, dados: JSON.stringify({ ...pronto, origem: 'arquivo' }) }) } }
      if (ext === '.gcode') throw new Erro(400, 'Não achei tempo nem peso nesse G-code.')
      if (!exe) throw new Erro(409, 'Essa peça ainda não foi fatiada e não achei o Bambu Studio neste PC.')
      const id = db.inserir('fatias', base)
      fila = fila.then(() => fatiar(arq, escolha)).then((d) => gravar(id, { dados: JSON.stringify({ ...d, origem: 'fatiado' }) }), (e) => { if (!parado) gravar(id, { erro: e instanceof Erro ? e.message : 'Não consegui abrir o Bambu Studio.' }) }).finally(limpar)
      return { id }
    } catch (e) { await limpar(); throw e }
  }

  // ---------- vigiar ----------
  // O Bambu guarda na pasta temporária do Windows cada placa que você fatia na tela dele.
  const antes = new Map(); let parado = false; let relogio
  async function achar(dir, fundo, r, novo) {
    let l; try { l = await fsp.readdir(dir, { withFileTypes: true }) } catch { return }
    for (const e of l) {
      const a = path.join(dir, e.name)
      if (e.isDirectory()) { if (fundo > 0) await achar(a, fundo - 1, r, novo) }
      else if (/\.gcode(\.3mf)?$/i.test(e.name) || (novo && /\.3mf$/i.test(e.name))) { try { const s = await fsp.stat(a); if (Date.now() - s.mtimeMs < 3 * 864e5) r.push({ a, marca: `${s.mtimeMs}:${s.size}`, quando: s.mtimeMs }) } catch { /* sumiu no meio */ } }
    }
  }
  async function nomeDoProjeto(gcode) {
    // Metadata/.<n>.gcode fica ao lado da pasta 3D/Objects, que leva o nome das peças.
    try { const o = (await fsp.readdir(path.join(path.dirname(gcode), '..', '3D', 'Objects'))).find((n) => n.endsWith('.model')); return o ? nomeLimpo(o.replace(/(_\d+)?\.model$/, '')) : null } catch { return null }
  }
  async function olhar() {
    const achados = []; const temp = [path.join(os.tmpdir(), 'bamboo_model'), path.join(os.tmpdir(), 'orcaslicer_model')]
    for (const t of temp) await achar(t, 5, achados, false)
    const extra = neg.ajustes().bambu_pasta; if (extra) await achar(extra, 2, achados, true)
    for (const [i, x] of achados.sort((p, q) => q.quando - p.quando).slice(0, 60).entries()) {
      if (parado) return
      const estavel = antes.get(x.a) === x.marca; antes.set(x.a, x.marca)
      if (!estavel) continue
      const velho = db.um('SELECT id, dados FROM fatias WHERE chave=?', x.a)
      if (velho && JSON.parse(velho.dados).marca === x.marca) continue
      let d = null; try { d = await lerFatiado(x.a) } catch { /* ilegível: guarda a marca e não tenta de novo */ }
      const daTemp = temp.some((t) => x.a.startsWith(t)); const nome = d ? (daTemp ? (await nomeDoProjeto(x.a)) || 'Placa do Bambu Studio' : nomeLimpo(x.a)) : ''
      if (parado) return
      const linha = { nome, dados: JSON.stringify({ ...(d || {}), origem: daTemp ? 'bambu' : 'pasta', marca: x.marca }), erro: null, criado: agora() }
      if (velho) db.mudar('fatias', velho.id, linha); else db.inserir('fatias', { chave: x.a, ...linha })
      if (d) mudou()
    }
  }
  const ciclo = async () => { try { await olhar() } catch (e) { if (!parado) console.error('Vigia do Bambu:', e.message) } if (!parado) { relogio = setTimeout(ciclo, 3000); relogio.unref() } }
  // Sobra de quando o PC desligou no meio de um fatiamento.
  db.rodar("UPDATE fatias SET erro='O KuroLayer fechou antes de terminar. Envie de novo.' WHERE dados IS NULL AND erro IS NULL")
  db.rodar("DELETE FROM fatias WHERE criado<?", new Date(Date.now() - 60 * 864e5).toISOString())
  if (vigiar) ciclo()

  return { instalado: !!exe, exe, escolhido, opcoes, receber, olhar, parar() { parado = true; clearTimeout(relogio); for (const f of filhos) f.kill() } }
}
