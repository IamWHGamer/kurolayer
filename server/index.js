// O "coração" que roda dentro do app do PC. O iPhone se conecta a ele.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'
import { abrirBanco, copiaDiaria } from './banco.js'
import { Erro, criarSeguranca, redeParticular } from './seguranca.js'
import { criarNegocio } from './negocio.js'
import { criarApi, enderecoDeFora } from './api.js'
import { criarBambu } from './bambu.js'
import { criarSite } from './site.js'
import { criarMercadoPago } from './mercadopago.js'
import { criarRede } from './rede.js'

const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist')
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.gz': 'application/octet-stream', '.json': 'application/json' }
const ORIGENS = new Set(['capacitor://localhost', 'http://localhost:5173'])
const LIMITE = 12 * 1024 * 1024
const LIMITE_ENVIO = 400 * 1024 * 1024
const LIMITE_VIDEO = 4 * 1024 ** 3
const ENVIOS = ['bambu/arquivo', 'planilha']; const ehArquivo = (c) => /^criador\/arquivos\/[a-z]+$/.test(c)

export async function iniciarServidor({ pasta, porta = 4780, portaSite = 4800, vigiar = true, aoMudarMarca, enderecosDeTeste = {} }) {
  const db = abrirBanco(pasta)
  const seg = criarSeguranca(db)
  const neg = criarNegocio(db)
  const segredos = {
    ler: (k) => { const l = db.um('SELECT valor FROM segredos WHERE chave=?', k); return l ? JSON.parse(l.valor) : null },
    guardar: (k, v) => (v == null ? db.rodar('DELETE FROM segredos WHERE chave=?', k) : db.rodar('INSERT INTO segredos(chave,valor) VALUES(?,?) ON CONFLICT(chave) DO UPDATE SET valor=excluded.valor', k, JSON.stringify(v))),
  }
  let portaReal = porta
  const { atender, podeEnviar, bambu, site, mp, rede, marca, maquinas, ouvido } = criarApi({
    db, seg, neg, pasta, porta: () => portaReal, segredos, aoMudarMarca, vigiar, portasImpressora: enderecosDeTeste.impressora,
    criarPagamentos: (mudou) => criarMercadoPago({ db, neg, segredos, mudou, base: enderecosDeTeste.mp }), criarRede: (mudou) => criarRede({ db, segredos, mudou, vigiar, bases: enderecosDeTeste }),
    criarBambu: (mudou) => criarBambu({ db, neg, pasta, mudou, vigiar }), criarSite: (mudou, dadosVitrine, mp) => criarSite({ db, neg, mp, pasta, dist: DIST, dadosVitrine, mudou, porta: portaSite }),
  })

  const copiar = () => { try { copiaDiaria(db, pasta) } catch (e) { console.error('Cópia de segurança falhou:', e.message) } }
  copiar()
  const relogio = setInterval(copiar, 3600e3)
  relogio.unref()

  function arquivo(res, raiz, nome, cache) {
    const alvo = path.normalize(path.join(raiz, nome))
    if (!alvo.startsWith(raiz + path.sep)) { res.writeHead(404).end(); return }
    fs.readFile(alvo, (e, dados) => {
      if (e) { res.writeHead(404).end(); return }
      res.writeHead(200, { 'content-type': TIPOS[path.extname(alvo)] || 'application/octet-stream', 'cache-control': cache })
      res.end(dados)
    })
  }

  const servidor = http.createServer(async (req, res) => {
    res.setHeader('x-content-type-options', 'nosniff')
    res.setHeader('referrer-policy', 'no-referrer')
    res.setHeader('x-frame-options', 'DENY')
    res.setHeader('content-security-policy', "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self' data:; connect-src 'self' data: blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'")
    if (ORIGENS.has(req.headers.origin)) {
      res.setHeader('access-control-allow-origin', req.headers.origin)
      res.setHeader('access-control-allow-headers', 'authorization, content-type')
      res.setHeader('access-control-allow-methods', 'GET, POST, PUT, DELETE')
      res.setHeader('vary', 'origin')
    }
    if (req.method === 'OPTIONS') { res.writeHead(204).end(); return }

    const ip = req.socket.remoteAddress || ''
    if (!redeParticular(ip, enderecoDeFora)) { res.writeHead(403).end(); return }
    const host = (req.headers.host || '').replace(/:\d+$/, '')
    // Conferir o host também impede que um site aberto no navegador finja ser o próprio PC.
    const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(ip) && ['127.0.0.1', 'localhost'].includes(host)
    let url
    try { url = new URL(req.url, 'http://x') } catch { res.writeHead(400).end(); return }

    if (!url.pathname.startsWith('/api/')) {
      if (req.method !== 'GET') { res.writeHead(405).end(); return }
      if (url.pathname.startsWith('/fotos/')) return arquivo(res, path.join(pasta, 'fotos'), path.basename(url.pathname), 'private, max-age=31536000, immutable')
      if (!local && !neg.ajustes().site_ativo) {
        res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' }).end('A vitrine pelo navegador está desligada. Use o app KuroLayer.')
        return
      }
      let limpo
      try { limpo = decodeURIComponent(url.pathname) } catch { res.writeHead(400).end(); return }
      return limpo === '/' ? arquivo(res, DIST, 'index.html', 'no-cache') : arquivo(res, DIST, limpo, limpo.startsWith('/assets/') ? 'max-age=31536000, immutable' : 'max-age=86400')
    }

    const responder = (status, dados) => {
      if (res.headersSent) return
      res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
      res.end(JSON.stringify(dados))
    }
    const cab = req.headers.authorization || ''; let token = cab.replace(/^Bearer /, ''); const caminho = url.pathname.slice(5); let envio
    try {
      if (cab.startsWith('Assinado ')) token = seg.conferirAssinatura(cab, req.method, req.url)
      let corpo
      if (req.method === 'POST' && (ENVIOS.includes(caminho) || ehArquivo(caminho))) {
        if (!podeEnviar(token)) throw new Erro(403, 'Seu acesso não inclui essa parte.')
        // Arquivo de impressão pode ser enorme: vai direto para o disco, sem encher a memória.
        envio = path.join(pasta, 'bambu', `${crypto.randomUUID()}.envio`); let n = 0
        await pipeline(req, async function* (origem) { for await (const p of origem) { n += p.length; if (n > (ehArquivo(caminho) ? LIMITE_VIDEO : LIMITE_ENVIO)) throw new Erro(413, 'Arquivo grande demais.'); yield p } }, fs.createWriteStream(envio))
      } else if (req.method !== 'GET') {
        const pedacos = []; let n = 0
        for await (const p of req) { n += p.length; if (n > LIMITE) throw new Erro(413, 'Arquivo grande demais.'); pedacos.push(p) }
        if (n) { try { corpo = JSON.parse(Buffer.concat(pedacos).toString('utf8')) } catch { throw new Erro(400, 'Não entendi os dados enviados.') } }
      }
      responder(200, await atender({
        metodo: req.method, caminho, busca: url.searchParams, corpo, ip, local, token, envio,
      }))
    } catch (e) {
      if (!(e instanceof Erro)) console.error(e)
      responder(e instanceof Erro ? e.status : 500, { erro: e instanceof Erro ? e.message : 'Algo deu errado aqui no PC. Tente de novo.' })
    } finally { if (envio) fs.rm(envio, { force: true }, () => {}) }
  })

  try { await new Promise((ok, falha) => { servidor.once('error', falha); servidor.listen(porta, '0.0.0.0', ok) }) } catch (e) { clearInterval(relogio); bambu.parar(); mp.parar(); rede.parar(); maquinas.parar(); ouvido.parar(); db.fechar(); throw e }
  portaReal = servidor.address().port
  await site.abrir()
  return {
    porta: portaReal,
    portaSite: site.situacao().porta,
    marca,
    foto: (n) => path.join(pasta, 'fotos', path.basename(n)),
    async parar() { clearInterval(relogio); bambu.parar(); mp.parar(); rede.parar(); maquinas.parar(); ouvido.parar(); await site.parar(); servidor.closeAllConnections(); await new Promise((r) => servidor.close(r)); db.fechar() },
  }
}
