// O site público. Roda separado do app: por aqui não existe login, caixa, custo nem dado interno.
import { spawn } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { agora } from './banco.js'
import { criarFreio } from './seguranca.js'
import { caminhoLimpo, corpoAcompanhar, corpoBusca, corpoProduto, corpoRecado, paginaHtml, SCRIPT_COPIAR } from '../src/lib/site.js'
import { qrSvg } from '../src/lib/qr.js'
import { separarContato } from '../src/lib/telefone.js'
import { criarClientes } from './clientes.js'
import { hoje } from './banco.js'

const HASH = `'sha256-${crypto.createHash('sha256').update(SCRIPT_COPIAR).digest('base64')}'`

const TIPOS = { '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }

export function criarSite({ db, neg, mp, pasta, dist, dadosVitrine, mudou, porta = 4800 }) {
  const guardado = (k) => { const l = db.um('SELECT valor FROM site WHERE chave=?', k); return l ? JSON.parse(l.valor) : null }
  const guardar = (k, v) => db.rodar('INSERT INTO site(chave,valor,quando) VALUES(?,?,?) ON CONFLICT(chave) DO UPDATE SET valor=excluded.valor, quando=excluded.quando', k, JSON.stringify(v), agora())
  const freioIp = criarFreio(10, 3600e3); const freioGeral = criarFreio(300, 3600e3); const freioLink = criarFreio(40, 600e3); const conferido = new Map(); let servidor; let portaReal = null; let erroPorta = null

  function arquivo(res, raiz, nome) {
    const alvo = path.join(raiz, path.basename(nome)); const tipo = TIPOS[path.extname(alvo)]
    if (!tipo) return res.writeHead(404).end()
    fs.readFile(alvo, (e, d) => { if (e) return res.writeHead(404).end(); res.writeHead(200, { 'content-type': tipo, 'cache-control': 'public, max-age=31536000, immutable' }).end(d) })
  }
  async function formulario(req) {
    const p = []; let n = 0
    for await (const c of req) { n += c.length; if (n > 20000) throw new Error('grande'); p.push(c) }
    return new URLSearchParams(Buffer.concat(p).toString('utf8'))
  }
  const t = (f, k, max) => String(f.get(k) || '').trim().slice(0, max)

  /** Endereço secreto de cada pedido. Quem tem o link acompanha e paga, sem precisar de conta. */
  function chaveDe(ped) { if (ped.chave) return ped.chave; const chave = crypto.randomBytes(18).toString('base64url'); db.mudar('pedidos', ped.id, { chave }); return chave }

  async function acompanhar(req, res, c, { site, dados, recado }) {
    const m = c.match(/^\/acompanhar\/([\w-]{24})(?:\/(cartao|aprovar))?$/); const ip = req.headers['cf-connecting-ip'] || req.socket.remoteAddress
    res.setHeader('referrer-policy', 'no-referrer'); res.setHeader('x-robots-tag', 'noindex, nofollow')
    const ped = m && db.um('SELECT * FROM pedidos WHERE chave=?', m[1])
    if (!ped) { try { freioLink.checar(ip); freioLink.contar(ip) } catch { return recado(429, 'Muitas tentativas', 'Espere alguns minutos.') } return recado(404, 'Não achei esse pedido', 'Confira se o link está completo ou fale com a gente.') }
    const volta = `/acompanhar/${ped.chave}`
    if (m[2] === 'aprovar') {
      if (req.method !== 'POST') return res.writeHead(303, { location: volta }).end()
      if (ped.estado === 'orcamento' && !(ped.validade && ped.validade < hoje())) { neg.mudarEstado(ped.id, 'aceito'); mudou() }
      return res.writeHead(303, { location: volta }).end()
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end()
    if (m[2] === 'cartao') {
      try { freioLink.checar(ip); freioLink.contar(ip); return res.writeHead(303, { location: await mp.link(ped, `https://${req.headers.host}${volta}`), 'cache-control': 'no-store' }).end() } catch (e) { return recado(e.status || 502, 'Não deu para abrir o cartão', `${e.status ? e.message : 'O serviço de pagamento não respondeu.'} Você também pode pagar por Pix.`) }
    }
    // Voltou do cartão? Confere na hora, no máximo uma vez a cada 10 segundos por pedido.
    if (ped.mp && Date.now() - (conferido.get(ped.id) || 0) > 10e3) { conferido.set(ped.id, Date.now()); try { await mp.conferir(ped.id) } catch { /* tenta de novo na próxima visita */ } }
    const p = neg.pedidoCompleto(db.um('SELECT * FROM pedidos WHERE id=?', ped.id)); const copia = neg.pixDe(p)
    res.setHeader('content-security-policy', res.getHeader('content-security-policy') + `; script-src ${HASH}`)
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(paginaHtml(site, { titulo: `Pedido ${p.id}`, dados, privada: true, corpo: corpoAcompanhar(p, { copia, qr: copia && qrSvg(copia, 'QR code Pix'), cartao: neg.podePagar(p) && mp.situacao().ligado, vencida: p.estado === 'orcamento' && p.validade && p.validade < hoje(), volta, veioDoCartao: !!ped.mp }) }))
  }

  async function atender(req, res) {
    for (const [k, v] of Object.entries({ 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'strict-origin-when-cross-origin', 'permissions-policy': 'camera=(), microphone=(), geolocation=()', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; font-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'" })) res.setHeader(k, v)
    let c; try { c = decodeURIComponent(new URL(req.url, 'http://x').pathname) } catch { return res.writeHead(400).end() }
    if (req.method === 'GET' && c.startsWith('/fotos/')) return arquivo(res, path.join(pasta, 'fotos'), c)
    if (req.method === 'GET' && c.startsWith('/fontes/')) return arquivo(res, path.join(dist, 'fontes'), c)
    const site = guardado('publicado'); const html = (s, h) => res.writeHead(s, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' }).end(h)
    if (!site) return html(503, '<!doctype html><meta charset="utf-8"><title>Em breve</title><p style="font:20px sans-serif;text-align:center;margin-top:30vh">Este site abre em breve.</p>')
    const dados = dadosVitrine(); const raiz = /^[\w.-]+$/.test(req.headers.host || '') ? `https://${req.headers.host}` : ''
    const recado = (s, a, b) => html(s, paginaHtml(site, { titulo: a, dados, corpo: corpoRecado(a, b) }))
    if (c.startsWith('/acompanhar/')) return acompanhar(req, res, c, { site, dados, recado })
    if (req.method === 'POST' && (c === '/pedido' || c === '/orcamento')) {
      // Só o túnel, que roda neste PC, chega até esta porta. Por isso dá para confiar no endereço que ele informa.
      const ip = req.headers['cf-connecting-ip'] || req.socket.remoteAddress
      try { freioIp.checar(ip); freioGeral.checar('todos') } catch { return recado(429, 'Muitos pedidos seguidos', 'Espere um pouco e tente de novo, ou chame a gente direto.') }
      let f; try { f = await formulario(req) } catch { return recado(413, 'Mensagem grande demais', 'Encurte o texto e envie de novo.') }
      const nome = t(f, 'nome', 80); const contato = t(f, 'contato', 120); const texto = t(f, 'recado', 1000)
      if (t(f, 'site', 100)) return recado(200, 'Recebemos', 'Obrigado.')
      if (!nome || !contato || (c === '/orcamento' && !texto)) return recado(400, 'Faltou preencher', 'Volte e complete seu nome e contato.')
      const pr = c === '/pedido' ? db.um('SELECT * FROM projetos WHERE id=? AND publicado=1 AND arquivado=0', Number(f.get('projeto_id')) || 0) : null
      if (c === '/pedido' && !pr) return recado(404, 'Essa peça saiu da loja', 'Veja as outras peças ou peça um orçamento.')
      const q = Math.round(Number(f.get('quantidade'))) || 1; if (q < 1 || q > 500) return recado(400, 'Confira a quantidade', 'Para mais de 500 peças, peça um orçamento.')
      freioIp.contar(ip); freioGeral.contar('todos')
      const chave = crypto.randomBytes(18).toString('base64url')
      db.transacao(() => {
        const id = db.inserir('pedidos', { chave, cliente_id: criarClientes(db).porContato(separarContato(contato))?.id ?? null, cliente: nome, contato, recado: texto, notas: 'Veio pelo site', criado: agora(), atualizado: agora() })
        db.inserir('itens', pr ? { pedido_id: id, projeto_id: pr.id, nome: pr.nome, quantidade: q, preco: pr.preco, minutos: pr.minutos, materiais: pr.materiais, insumos: pr.insumos } : { pedido_id: id, nome: 'Orçamento pedido pelo site', quantidade: 1, preco: 0, minutos: 0, materiais: '[]' })
      })
      mudou()
      return res.writeHead(303, { location: `/acompanhar/${chave}` }).end()
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end()
    if (c === '/recebido') return recado(200, 'Recebemos seu pedido', 'A gente vai falar com você pelo contato que você deixou.')
    if (c === '/robots.txt') return res.writeHead(200, { 'content-type': 'text/plain' }).end(`User-agent: *\nAllow: /\n${raiz ? `Sitemap: ${raiz}/sitemap.xml\n` : ''}`)
    if (c === '/sitemap.xml') return res.writeHead(200, { 'content-type': 'application/xml' }).end(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[...site.paginas.map((p, i) => (i ? caminhoLimpo(p.caminho) : '')), ...dados.projetos.map((p) => `produto/${p.id}`)].map((x) => `<url><loc>${raiz}/${x}</loc></url>`).join('')}</urlset>`)
    if (c === '/busca') { const u = new URL(req.url, 'http://x').searchParams; const q = (u.get('q') || '').trim().slice(0, 80); return html(200, paginaHtml(site, { titulo: q || u.get('categoria') || 'Todas as peças', dados, busca: q, corpo: corpoBusca(dados.projetos, { q, categoria: (u.get('categoria') || '').slice(0, 80), ordem: u.get('ordem') || '' }) })) }
    const prod = c.match(/^\/produto\/(\d+)$/)
    if (prod) { const p = dados.projetos.find((x) => x.id === Number(prod[1])); return p ? html(200, paginaHtml(site, { titulo: p.nome, descricao: p.descricao, dados, imagem: p.foto, raiz, corpo: corpoProduto(p, dados.projetos) })) : recado(404, 'Essa peça saiu da loja', 'Veja as outras peças ou peça um orçamento.') }
    const cam = c.replace(/^\/|\/$/g, ''); const pg = cam ? site.paginas.find((p, i) => i > 0 && caminhoLimpo(p.caminho) === cam) : site.paginas[0]
    if (!pg) return recado(404, 'Página não encontrada', 'O endereço pode ter mudado.')
    return html(200, paginaHtml(site, { titulo: pg === site.paginas[0] ? '' : pg.nome, descricao: pg.descricao, dados, pagina: pg, raiz, imagem: dados.logo }))
  }

  // ---------- túnel: o que coloca o site na internet com cadeado ----------
  const achar = () => [process.env.CAMADA_TUNEL, 'C:/Program Files (x86)/cloudflared/cloudflared.exe', 'C:/Program Files/cloudflared/cloudflared.exe', path.join(process.env.LOCALAPPDATA || '', 'Microsoft/WinGet/Links/cloudflared.exe')].find((x) => x && fs.existsSync(x)) || null
  const tunel = { estado: 'desligado', endereco: '', erro: '' }; let filho; let querer = null; let espera; let falhas = 0
  function ligarTunel() {
    clearTimeout(espera); const exe = achar(); const cfg = guardado('tunel') || {}
    if (!exe) { Object.assign(tunel, { estado: 'desligado', erro: 'O programa cloudflared ainda não está instalado.' }); return }
    if (!portaReal) { Object.assign(tunel, { estado: 'desligado', erro: erroPorta }); return }
    const fixo = cfg.modo === 'fixo'; Object.assign(tunel, { estado: 'ligando', endereco: fixo ? cfg.dominio : '', erro: '' })
    // A chave vai por variável de ambiente para não aparecer na lista de programas abertos.
    const f = spawn(exe, fixo ? ['tunnel', '--no-autoupdate', 'run'] : ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${portaReal}`], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'], env: { ...process.env, ...(fixo && { TUNNEL_TOKEN: cfg.chave }) } }); filho = f; const eu = querer
    f.stderr.on('data', (b) => { const x = b.toString(); const u = x.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/); if (u && !fixo) tunel.endereco = u[0]; if (/Registered tunnel connection/.test(x)) { tunel.estado = 'ligado'; falhas = 0; mudou() } if (/token is not valid|Unauthorized/i.test(x)) tunel.erro = 'A Cloudflare recusou essa chave. Copie de novo no painel deles.' })
    f.on('error', () => {}); f.on('close', () => {
      if (querer !== eu || !querer) return
      falhas++; tunel.estado = 'ligando'; if (falhas > 2 && !tunel.erro) tunel.erro = 'Não consegui ligar o site à internet. Vou continuar tentando.'
      mudou(); espera = setTimeout(ligarTunel, Math.min(60e3, 3000 * falhas)); espera.unref()
    })
  }
  const desligarTunel = () => { querer = null; falhas = 0; clearTimeout(espera); filho?.kill(); filho = null; Object.assign(tunel, { estado: 'desligado', endereco: '', erro: '' }) }

  return {
    guardado, guardar, chaveDe,
    endereco: () => (tunel.estado === 'ligado' && guardado('publicado') ? tunel.endereco : ''),
    async abrir() {
      servidor = http.createServer((q, r) => { atender(q, r).catch((e) => { console.error(e); if (!r.headersSent) r.writeHead(500); r.end() }) })
      servidor.requestTimeout = 20e3
      // Só este PC enxerga esta porta. Quem está fora chega pelo túnel.
      await new Promise((ok) => { servidor.once('error', (e) => { erroPorta = `A porta ${porta} está ocupada por outro programa (${e.code}).`; ok() }); servidor.listen(porta, '127.0.0.1', () => { portaReal = servidor.address().port; ok() }) })
      if (guardado('tunel')?.ligado) { querer = {}; ligarTunel() }
    },
    situacao() { const c = guardado('tunel') || {}; return { porta: portaReal, instalado: !!achar(), modo: c.modo || 'teste', dominio: c.dominio || '', tem_chave: !!c.chave, ligado: !!c.ligado, publicado: db.um("SELECT quando FROM site WHERE chave='publicado'")?.quando || null, ...tunel, erro: tunel.erro || erroPorta || '' } },
    ligar(v) { guardar('tunel', { ...(guardado('tunel') || {}), ligado: v }); desligarTunel(); if (v) { querer = {}; ligarTunel() } },
    async parar() { desligarTunel(); if (portaReal) { servidor.closeAllConnections(); await new Promise((r) => servidor.close(r)) } },
  }
}
