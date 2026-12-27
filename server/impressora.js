// Fala direto com a impressora Bambu Lab pela rede de casa: progresso, temperatura, pausa e câmera.
// Nada passa pela nuvem. A impressora usa MQTT com senha (o "código de acesso" da tela dela).
import net from 'node:net'
import tls from 'node:tls'
import { Erro } from './seguranca.js'

const ESTADOS = { IDLE: 'livre', PREPARE: 'preparando', SLICING: 'preparando', RUNNING: 'imprimindo', PAUSE: 'pausada', FINISH: 'terminou', FAILED: 'falhou' }
const texto = (t) => { const b = Buffer.from(t); const n = Buffer.alloc(2); n.writeUInt16BE(b.length); return Buffer.concat([n, b]) }
export function pacote(tipo, corpo) { const t = []; let n = corpo.length; do { let b = n % 128; n = Math.floor(n / 128); if (n) b |= 128; t.push(b) } while (n); return Buffer.concat([Buffer.from([tipo, ...t]), corpo]) }
/** Separa os pacotes inteiros do que ainda está chegando. */
export function separar(b) {
  const l = []
  for (;;) {
    let n = 0; let m = 1; let i = 1
    for (;;) { if (i >= b.length || i > 5) return [l, i > 5 ? Buffer.alloc(0) : b]; const x = b[i++]; n += (x & 127) * m; m *= 128; if (!(x & 128)) break }
    if (b.length < i + n) return [l, b]
    l.push({ tipo: b[0], corpo: b.subarray(i, i + n) }); b = b.subarray(i + n)
  }
}
/** A impressora só manda o que mudou, então cada aviso entra por cima do anterior. */
export const juntar = (a, b) => { for (const [k, v] of Object.entries(b)) { if (k === '__proto__') continue; a[k] = v && typeof v === 'object' && !Array.isArray(v) ? juntar(a[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) ? a[k] : {}, v) : v } return a }
export const ipDeCasa = (ip) => net.isIPv4(ip) && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(ip)

export function criarImpressoras({ db, segredos, mudou, ligado = true, portas = {} }) {
  const { mqtt = 8883, camera = 6000 } = portas; const vivas = new Map(); let parado = false
  const senha = (id) => segredos.ler(`impressora-${id}`)

  function situacao(id) {
    const c = vivas.get(id); if (!c) return null
    const p = c.dados; const n = (v) => (Number.isFinite(Number(v)) && v !== '' && v != null ? Math.round(Number(v)) : null)
    const erro = Number(p.print_error) || 0
    return {
      online: c.online, erro: c.online ? '' : c.erro, estado: c.online ? ESTADOS[p.gcode_state] || 'livre' : null, pct: n(p.mc_percent), restante: n(p.mc_remaining_time), bico: n(p.nozzle_temper), mesa: n(p.bed_temper),
      peca: String(p.subtask_name || '').slice(0, 120), camada: n(p.layer_num), camadas: n(p.total_layer_num), codigo: erro ? erro.toString(16).toUpperCase().padStart(8, '0').replace(/(.{4})(.{4})/, '$1-$2') : '',
    }
  }
  const resumo = (id) => { const s = situacao(id); return JSON.stringify([s.online, s.erro, s.estado, s.pct, s.codigo, s.peca, Math.round((s.bico || 0) / 5), Math.round((s.mesa || 0) / 5)]) }

  function abrir(i) {
    const seg = senha(i.id); if (!seg || parado) return
    const c = { ip: i.ip, dados: {}, online: false, erro: 'Procurando a impressora…', visto: '', esperando: new Set(), fim: false }; vivas.set(i.id, c)
    const avisar = () => { const r = resumo(i.id); for (const f of c.esperando) f(); if (r !== c.visto) { c.visto = r; mudou() } }
    const tentar = () => {
      if (c.fim) return
      let resto = Buffer.alloc(0); let ping; let motivo = 'Não achei a impressora. Veja se ela está ligada e na mesma rede.'; let serie
      // O certificado é da própria impressora, não de uma autoridade. Por isso a conferência é pela digital guardada na primeira vez.
      const s = tls.connect({ host: i.ip, port: mqtt, rejectUnauthorized: false, timeout: 45e3 }); c.s = s
      s.on('secureConnect', () => {
        const cert = s.getPeerCertificate(); const digital = cert?.fingerprint256 || ''; const atual = senha(i.id)
        if (atual?.digital && atual.digital !== digital) { motivo = 'Outro aparelho respondeu nesse endereço. Se você trocou de impressora, conecte de novo.'; return s.destroy() }
        serie = atual?.serie || String(cert?.subject?.CN || ''); if (!/^[\w-]{6,40}$/.test(serie)) { motivo = 'Não consegui ler o número de série. Digite ele na conexão da impressora.'; return s.destroy() }
        if (!atual.digital) segredos.guardar(`impressora-${i.id}`, { ...atual, digital })
        c.serie = serie
        s.write(pacote(0x10, Buffer.concat([texto('MQTT'), Buffer.from([4, 0xc2, 0, 60]), texto(`camada-${process.pid}-${i.id}`), texto('bblp'), texto(atual.codigo)])))
      })
      s.on('data', (d) => {
        const [l, r] = separar(Buffer.concat([resto, d])); resto = Buffer.from(r); if (resto.length > 4e6) return s.destroy()
        for (const { tipo, corpo } of l) {
          if (tipo >> 4 === 2) {
            if (corpo[1]) { motivo = 'A impressora recusou o código de acesso. Confira na tela dela.'; return s.destroy() }
            s.write(pacote(0x82, Buffer.concat([Buffer.from([0, 1]), texto(`device/${serie}/report`), Buffer.from([0])])))
            c.mandar = (o) => s.write(pacote(0x30, Buffer.concat([texto(`device/${serie}/request`), Buffer.from(JSON.stringify(o))])))
            c.mandar({ pushing: { sequence_id: '1', command: 'pushall' } }); ping = setInterval(() => s.write(Buffer.from([0xc0, 0])), 25e3)
          } else if (tipo >> 4 === 3) {
            const n = corpo.readUInt16BE(0); try { const m = JSON.parse(corpo.subarray(2 + n + (tipo & 6 ? 2 : 0)).toString('utf8')); if (m.print && typeof m.print === 'object') { juntar(c.dados, m.print); if (c.dados.gcode_state) c.online = true; avisar() } } catch { /* pedaço que não interessa */ }
          }
        }
      })
      s.on('timeout', () => s.destroy()); s.on('error', () => {})
      s.on('close', () => { clearInterval(ping); c.mandar = null; c.online = false; c.erro = motivo; if (c.fim) return; avisar(); c.t = setTimeout(tentar, 20e3); c.t.unref?.() })
    }
    tentar()
  }
  function fechar(id) { const c = vivas.get(id); if (!c) return; c.fim = true; clearTimeout(c.t); c.s?.destroy(); fecharCamera(c); vivas.delete(id) }
  /** Liga as que têm endereço e desliga as que saíram. */
  function sincronizar(id) { if (!ligado) return; if (id) fechar(id); const l = db.todos("SELECT id, ip FROM impressoras WHERE arquivado=0 AND ip<>''"); for (const k of [...vivas.keys()]) if (!l.some((i) => i.id === k)) fechar(k); for (const i of l) if (!vivas.has(i.id)) abrir(i) }
  function conectar(id, { ip, codigo, serie }) {
    if (!ip) { segredos.guardar(`impressora-${id}`, null); return }
    segredos.guardar(`impressora-${id}`, { codigo, serie: serie || '' })
  }

  const ORDENS = { pausar: ['pause', 'pausada'], retomar: ['resume', 'imprimindo'], parar: ['stop', null] }
  async function comandar(id, qual) {
    const o = ORDENS[qual]; if (!o) throw new Erro(400, 'Comando desconhecido.')
    const c = vivas.get(id); if (!c?.online || !c.mandar) throw new Erro(409, 'A impressora não está conectada agora.')
    const antes = c.dados.gcode_state; c.mandar({ print: { sequence_id: '2', command: o[0], param: '' } })
    const certo = () => (o[1] ? ESTADOS[c.dados.gcode_state] === o[1] : c.dados.gcode_state !== antes)
    // Só diz que deu certo quando a própria impressora confirma.
    const ok = await new Promise((r) => { const f = () => certo() && fim(true); const t = setTimeout(() => fim(false), portas.espera || 12e3); const fim = (v) => { clearTimeout(t); c.esperando.delete(f); r(v) }; c.esperando.add(f); f() })
    if (!ok) throw new Erro(409, 'A impressora não obedeceu. Na tela dela, ligue o Modo LAN e o Modo Desenvolvedor, ou use a tela da impressora.')
  }

  // ---------- câmera (A1 e P1): uma foto atrás da outra pela porta 6000 ----------
  function fecharCamera(c) { clearTimeout(c.camT); c.cam?.destroy(); c.cam = null; c.quadro = null }
  async function quadro(id) {
    const c = vivas.get(id); if (!c?.online) throw new Erro(409, 'A impressora não está conectada agora.')
    clearTimeout(c.camT); c.camT = setTimeout(() => fecharCamera(c), 12e3); c.camT.unref?.()
    if (!c.cam) {
      const s = tls.connect({ host: c.ip, port: camera, rejectUnauthorized: false, timeout: 15e3 }); c.cam = s; let b = Buffer.alloc(0)
      s.on('secureConnect', () => {
        const atual = senha(id); if (atual?.digital && s.getPeerCertificate()?.fingerprint256 !== atual.digital) return s.destroy()
        const a = Buffer.alloc(80); a.writeUInt32LE(0x40, 0); a.writeUInt32LE(0x3000, 4); a.write('bblp', 16); a.write(atual.codigo, 48, 32); s.write(a)
      })
      s.on('data', (d) => { b = Buffer.concat([b, d]); while (b.length >= 16) { const n = b.readUInt32LE(0); if (n > 8e6) return s.destroy(); if (b.length < 16 + n) break; const q = b.subarray(16, 16 + n); if (q[0] === 0xff && q[1] === 0xd8) c.quadro = Buffer.from(q); b = Buffer.from(b.subarray(16 + n)) } })
      s.on('timeout', () => s.destroy()); s.on('error', () => {}); s.on('close', () => { if (c.cam === s) { c.cam = null; c.quadro = null } })
    }
    for (let n = 0; !c.quadro && c.cam && n < 80; n++) await new Promise((r) => setTimeout(r, 100))
    if (!c.quadro) throw new Erro(502, 'A câmera não respondeu. Esta tela funciona com as linhas A1 e P1. Na X1, use o Bambu Studio.')
    return c.quadro
  }
  sincronizar()
  return { situacao, sincronizar, conectar, comandar, quadro, parar() { parado = true; for (const k of [...vivas.keys()]) fechar(k) } }
}
