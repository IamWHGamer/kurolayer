import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { iniciarServidor } from '../server/index.js'
import { lerEtiqueta, pintura } from '../src/lib/filamento.js'
import { chavePix, crc16, pixCopiaCola } from '../src/lib/pix.js'
import { PALETAS, contraste, variaveis } from '../src/lib/tema.js'
import { datasProximas, ideias, meusResultados, proximos } from '../src/lib/criador.js'

// Mercado Pago, YouTube, Google Trends e Twitch de mentira, para testar sem internet e sem conta.
async function internet(t) {
  const e = { pagos: [], pref: [], quedaTrends: false }
  const s = http.createServer(async (q, r) => {
    const b = []; for await (const c of q) b.push(c); const corpo = b.length ? Buffer.concat(b).toString() : ''; const u = new URL(q.url, 'http://x'); const json = (o, st = 200) => r.writeHead(st, { 'content-type': 'application/json' }).end(JSON.stringify(o))
    if (u.pathname.startsWith('/mp')) {
      if (q.headers.authorization !== 'Bearer APP_USR-chave-de-teste-123456') return json({}, 401)
      if (u.pathname === '/mp/users/me') return json({ site_id: 'MLB', nickname: 'LOJA3D' })
      if (u.pathname === '/mp/checkout/preferences') { e.pref.push(JSON.parse(corpo)); return json({ id: 'p', init_point: `https://www.mercadopago.com.br/checkout?p=${e.pref.length}` }, 201) }
      return json({ results: e.pagos.filter((p) => p.external_reference === u.searchParams.get('external_reference') || p.solto) })
    }
    if (u.pathname === '/yt/@meucanal') return r.end('<link rel="canonical" href="https://www.youtube.com/channel/UCabcdefghijklmnopqrstuv">')
    if (u.pathname.startsWith('/yt/@')) return r.writeHead(404).end()
    if (u.pathname === '/yt/feeds/videos.xml') return r.end(`<feed><title>Meu canal</title>${[['aaaaaaaaaaa', 'shorts/', 900], ['bbbbbbbbbbb', 'watch?v=', 50]].map(([id, k, v]) => `<entry><yt:videoId>${id}</yt:videoId><title>V&#39;deo &amp; ${id[0]}</title><link rel="alternate" href="https://www.youtube.com/${k}${id}"/><published>2026-12-01T15:00:00+00:00</published><media:starRating count="7"/><media:statistics views="${v}"/></entry>`).join('')}</feed>`)
    if (u.pathname === '/tr/trending/rss') return e.quedaTrends ? r.writeHead(500).end() : r.end('<rss><item><title>copa &amp; bola</title><ht:approx_traffic>1000+</ht:approx_traffic><ht:news_item><ht:news_item_title>Notícia</ht:news_item_title><ht:news_item_url>javascript:alert(1)</ht:news_item_url></ht:news_item></item></rss>')
    json({}, 404)
  })
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok)); t.after(() => { s.closeAllConnections(); s.close() }); const b = `http://127.0.0.1:${s.address().port}`
  return { e, bases: { mp: `${b}/mp`, yt: `${b}/yt`, trends: `${b}/tr`, api: `${b}/api` } }
}
async function montar(t) {
  const { e, bases } = await internet(t); const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'camada-')); const s = await iniciarServidor({ pasta, porta: 0, portaSite: 0, vigiar: false, enderecosDeTeste: bases }); t.after(async () => { await s.parar(); fs.rmSync(pasta, { recursive: true, force: true }) })
  const chamar = (token) => async (metodo, rota, corpo) => { const r = await fetch(`http://127.0.0.1:${s.porta}/api/${rota}`, { method: metodo, headers: token ? { authorization: `Bearer ${token}` } : {}, body: corpo && JSON.stringify(corpo) }); const d = await r.json(); return Array.isArray(d) ? Object.assign(d, { status: r.status }) : { status: r.status, ...d } }
  const dono = await chamar()('POST', 'comecar', { empresa: 'Oficina', nome: 'Dona Teste', usuario: 'dona', senha: 'senha-de-teste', aparelho: { nome: 'PC', tipo: 'pc' } }); const k = chamar(dono.token)
  const site = (c, form) => fetch(`http://127.0.0.1:${s.portaSite}${c}`, { redirect: 'manual', ...(form && { method: 'POST', body: new URLSearchParams(form) }) })
  return { k, anonimo: chamar(), chamar, e, s, site }
}
const certo = (r, m) => { assert.equal(r.status, 200, m || r.erro); return r }

test('Pix: chave, tamanho dos campos e conta final', () => {
  assert.equal(crc16('123456789'), '29B1')
  // Exemplo do manual do Banco Central
  assert.equal(pixCopiaCola({ chave: '123e4567-e12b-12d3-a456-426655440000', nome: 'Fulano de Tal', cidade: 'BRASILIA' }), '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d3-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***6304CEDC'.replace('CEDC', crc16('00020126580014br.gov.bcb.pix0136123e4567-e12b-12d3-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***6304')))
  assert.match(pixCopiaCola({ chave: '(11) 98765-4321', nome: 'José da Conceição', cidade: 'São Paulo', valor: 12345, codigo: 'PEDIDO7' }), /\+5511987654321.*5406123\.45.*5917Jose da Conceicao6009Sao Paulo62110507PEDIDO7/)
  assert.equal(chavePix('111.111.111-11', 'cpf'), null); assert.equal(pixCopiaCola({ chave: 'a@b.com', nome: 'x', cidade: '' }), null)
})

test('pedido pelo site: responder, Pix, cartão e pagamento anotado uma vez só', async (t) => {
  const { k, e, site, anonimo } = await montar(t)
  certo(await k('PUT', 'ajustes', { ...(await k('GET', 'ajustes')), pix: 'loja@exemplo.com', pix_tipo: 'email', pix_cidade: 'Santos' }))
  assert.equal((await k('PUT', 'ajustes', { pix: '123', pix_tipo: 'cpf' })).status, 400)
  const pr = certo(await k('POST', 'projetos', { nome: 'Dragão', preco: 5000, prazo_dias: 3, publicado: true, categoria: 'Brinquedos' })); certo(await k('POST', 'site/publicar', { site: (await k('GET', 'site')).rascunho }))
  const inicio = await (await site('/')).text(); assert.match(inicio, /class="procurar"/); assert.match(inicio, /Dragão/); assert.doesNotMatch(inicio, /<script/)
  assert.match(await (await site('/busca?q=dragao&ordem=menor')).text(), /1 peça/); assert.match(await (await site('/busca?q=%22%3E%3Cscript%3E')).text(), /Nenhuma peça/); assert.doesNotMatch(await (await site('/busca?q=%22%3E%3Cscript%3E')).text(), /<script>/)
  const r = await site('/pedido', { projeto_id: pr.id, quantidade: 2, nome: 'Ana', contato: '11999990000' }); assert.equal(r.status, 303); const link = r.headers.get('location'); assert.match(link, /^\/acompanhar\/[\w-]{24}$/)
  let pg = await (await site(link)).text(); assert.match(pg, /Recebemos seu pedido/); assert.doesNotMatch(pg, /Pix copia e cola|Pagar com cartão/); assert.equal((await site(link + '/cartao')).status, 409, 'não paga antes do sim')
  assert.equal((await site('/acompanhar/' + 'x'.repeat(24))).status, 404)
  const id = (await k('GET', 'pedidos'))[0].id; certo(await k('POST', `pedidos/${id}/responder`, { aprovar: true, frete: 1000 })); assert.equal((await k('POST', `pedidos/${id}/responder`, { aprovar: true })).status, 409)
  const v = await site(link); pg = await v.text(); assert.match(pg, /Pedido aprovado/); assert.match(pg, /5406110\.00/); assert.doesNotMatch(pg, /Pagar com cartão/); assert.match(v.headers.get('content-security-policy'), /script-src 'sha256-/)
  assert.equal((await k('POST', 'cartao', { token: 'chave-errada-1234567890' })).status, 400); certo(await k('POST', 'cartao', { token: 'APP_USR-chave-de-teste-123456' }))
  assert.doesNotMatch(JSON.stringify(await k('GET', 'ajustes')) + JSON.stringify(await k('GET', 'pedidos')), /APP_USR|"mp"|"chave"/); assert.equal((await anonimo('POST', 'cartao', { token: 'x' })).status, 401)
  const c = await site(link + '/cartao'); assert.equal(c.status, 303); assert.match(c.headers.get('location'), /^https:\/\/www\.mercadopago\.com\.br\//); await site(link + '/cartao'); assert.equal(e.pref.length, 1, 'reaproveita o link'); assert.equal(e.pref[0].items[0].unit_price, 110)
  const ref = e.pref[0].external_reference; const pago = (o) => ({ id: 1, status: 'approved', external_reference: ref, transaction_amount: 110, currency_id: 'BRL', transaction_details: { net_received_amount: 104.52 }, ...o })
  e.pagos = [pago({ id: 8, status: 'rejected' }), pago({ id: 9, external_reference: 'de-outro', solto: true })]; assert.equal((await k('POST', `pedidos/${id}/conferir`)).achados, 0)
  e.pagos.push(pago({ id: 10 })); assert.equal((await k('POST', `pedidos/${id}/conferir`)).achados, 1); assert.equal((await k('POST', `pedidos/${id}/conferir`)).achados, 0)
  const p = (await k('GET', 'pedidos'))[0]; assert.equal(p.pago, 11000); assert.equal(p.falta, 0); assert.equal(p.copia, null); assert.equal(p.cartao, false)
  const mes = await k('GET', `financas?mes=${new Date().toISOString().slice(0, 7)}`); assert.ok(mes.lancamentos.some((l) => l.tipo === 'taxa' && l.valor === 548), 'taxa do cartão entra na conta')
  // Orçamento: a empresa manda o preço, o cliente aprova pelo link
  const o = await site('/orcamento', { nome: 'Leo', contato: 'leo@x.com', recado: 'um vaso' }); const l2 = o.headers.get('location'); const id2 = (await k('GET', 'pedidos')).find((x) => x.cliente === 'Leo').id
  assert.equal((await k('POST', `pedidos/${id2}/responder`, { aprovar: true })).status, 400); certo(await k('POST', `pedidos/${id2}/responder`, { aprovar: true, preco: 8000 })); assert.match(await (await site(l2)).text(), /Aprovar proposta/)
  await site(l2 + '/aprovar', {}); assert.match(await (await site(l2)).text(), /540580\.00/)
  const n = await site('/orcamento', { nome: 'Bia', contato: 'b@x.com', recado: 'x' }); const id3 = (await k('GET', 'pedidos')).find((x) => x.cliente === 'Bia').id; certo(await k('POST', `pedidos/${id3}/responder`, { aprovar: false, motivo: 'Grande <b>demais</b>' })); assert.match(await (await site(n.headers.get('location'))).text(), /Grande &lt;b&gt;demais/)
})

test('filamento de várias cores', async (t) => {
  const { k } = await montar(t); const base = { marca: 'X', material: 'PLA SILK', cor: 'Arco-íris', hex: '#000000', peso_rolo: 1000, fechados: 1, diametro: 1.75 }
  assert.equal((await k('POST', 'filamentos', { ...base, efeito: 'degrade', cores: ['#ff0000'] })).status, 400); certo(await k('POST', 'filamentos', { ...base, efeito: 'degrade', cores: ['#ff0000', '#00ff00', '#0000ff'] }))
  const [f] = await k('GET', 'filamentos'); assert.deepEqual(f.cores, ['#ff0000', '#00ff00', '#0000ff']); assert.equal(f.hex, '#ff0000'); assert.match(pintura(f), /linear-gradient/); assert.equal(pintura({ hex: '#123456', cores: [] }), '#123456')
  assert.equal(lerEtiqueta('PLA SILK RAINBOW 1KG').efeito, 'degrade'); const d = lerEtiqueta('PLA Silk Dual Color Red Gold 1.75mm'); assert.equal(d.efeito, 'paralelo'); assert.equal(d.cores.length, 2); assert.equal(d.cor, 'Vermelho e dourado'); assert.equal(lerEtiqueta('PLA Silk Gold').efeito, undefined)
})

test('cores do app sempre dão para ler', () => {
  for (const [c, f] of [...Object.values(PALETAS).map((p) => p.slice(1)), ['#ffff00', '#ffffff'], ['#000033', '#000000'], ['#808080', '#808080'], ['#ff0000', '#7a7a30']]) { const v = variaveis({ cor: c, fundo: f }); for (const x of ['--tinta', '--tinta2', '--petroleo', '--verde', '--vermelho']) assert.ok(contraste(v[x], v['--folha']) >= 3.9, `${c} ${f} ${x} ${contraste(v[x], v['--folha'])}`); assert.ok(contraste(v['--sobre'], c) >= 4.4) }
})

test('criador: canal, ideias, agenda e tendências', async (t) => {
  const { k, chamar, e } = await montar(t)
  const antes = await k('GET', 'criador'); assert.equal(antes.contas[0].endereco, '@3d_ashiko'); assert.deepEqual(antes.perfis.map((p) => [p.nome, p.loja]), [['3D Ashiko', 1]]); const loja = antes.perfis[0].id
  const eu = certo(await k('POST', 'criador/perfis', { nome: 'Ashiko Toquinho', tema: 'xadrez, café', cor: '#c2410c' })).id; assert.equal((await k('POST', 'criador/perfis', { nome: 'ashiko toquinho' })).status, 409); assert.equal((await k('POST', 'criador/perfis', { nome: '' })).status, 400); assert.ok((await k('POST', 'criador/contas', { plataforma: 'tiktok', endereco: '@a' })).status >= 400, 'conta sem perfil')
  assert.equal((await k('POST', 'criador/contas', { plataforma: 'youtube', perfil_id: eu, endereco: '@naoexiste' })).status, 404)
  const c = certo(await k('POST', 'criador/contas', { plataforma: 'youtube', perfil_id: eu, nome: 'Eu', endereco: 'https://youtube.com/@meucanal' }))
  let d = await k('GET', 'criador'); assert.equal(d.postagens.length, 2); assert.equal(d.postagens.find((p) => p.formato === 'curto').views, 900); assert.equal(d.postagens[0].titulo.startsWith("V'deo &"), true)
  certo(await k('POST', `criador/contas/${c.id}/atualizar`)); assert.equal((await k('GET', 'criador')).postagens.length, 2, 'não repete vídeo')
  const g = certo(await k('POST', 'criador/ideias', { perfil_id: eu, semente: 5 })); assert.equal(g.lista.length, 6); assert.ok(g.lista.every((i) => !/[{}]/.test(i.titulo + i.gancho))); assert.ok(g.lista.some((i) => /xadrez|café/.test(i.titulo)))
  const i = certo(await k('POST', 'criador/conteudos', { ...g.lista[0], perfil_id: eu })); const p = certo(await k('POST', 'criador/postagens', { conta_id: c.id, conteudo_id: i.id, quando: '2020-01-01T10:00' })); assert.equal((await k('POST', 'criador/postagens', { conta_id: c.id, titulo: 'x', quando: '2020-01-01T10:00', link: 'javascript:alert(1)' })).status, 400)
  certo(await k('POST', `criador/postagens/${p.id}/feito`, {})); assert.equal((await k('GET', 'criador')).conteudos[0].estado, 'postado')
  certo(await k('PUT', `criador/perfis/${eu}`, { nome: 'Toquinho', tema: 'xadrez' })); certo(await k('DELETE', `criador/perfis/${eu}`)); let r = await k('GET', 'criador'); assert.equal(r.perfis.length, 1); assert.equal(r.postagens.length, 0, 'posts somem com o perfil'); assert.equal(r.conteudos.length, 0); assert.equal(r.removidos[0].nome, 'Toquinho'); assert.ok((await k('POST', 'criador/ideias', { perfil_id: eu })).status >= 400)
  certo(await k('POST', `criador/perfis/${eu}/voltar`)); r = await k('GET', 'criador'); assert.equal(r.postagens.length, 3, 'e voltam junto'); assert.equal(r.contas.find((x) => x.id === c.id).perfil_id, eu); certo(await k('POST', 'criador/ideias', { perfil_id: loja, semente: 2 }))
  const a = certo(await k('GET', 'criador/alta')); assert.equal(a.google.itens[0].termo, 'copa & bola'); assert.equal(a.google.itens[0].link, ''); assert.equal(a.youtube, null); assert.equal((await k('GET', 'criador/nicho?termo=x')).status, 409); e.quedaTrends = true; certo(await k('GET', 'criador/alta'))
  certo(await k('POST', 'usuarios', { nome: 'Eq', usuario: 'equipe1', senha: 'senha-de-teste', papel: 'equipe' })); assert.equal((await chamar()('GET', 'criador')).status, 401)
})

test('horários e datas', () => {
  const agora = new Date(2026, 11, 28, 8); const l = proximos({ plataforma: 'tiktok', formato: 'curto', postagens: [], quantos: 7, agora }); assert.equal(l.length, 7); assert.equal(l[0].quando, '2026-12-28T13:00'); assert.equal(new Set(l.map((x) => x.quando.slice(0, 10))).size, 7)
  const posts = Array.from({ length: 12 }, (_, i) => ({ feito: 1, formato: 'curto', quando: `2026-11-${10 + i}T03:00`, views: i === 5 ? 1e6 : 100 })); const m = meusResultados(posts, agora); assert.ok(m.basta); assert.ok(m.hora[1].nota < 1.5, 'um viral sozinho não domina')
  const n = datasProximas(new Date(2027, 1, 1)); assert.equal(n.find((x) => x.nome === 'Páscoa').dia, '2027-03-28'); assert.equal(n.find((x) => x.nome === 'Carnaval').dia, '2027-02-09'); assert.equal(datasProximas(new Date(2027, 10, 1)).find((x) => x.nome === 'Black Friday').dia, '2027-11-26')
  assert.equal(ideias({ quantas: 50 }).some((i) => /undefined|\{/.test(i.titulo + i.gancho)), false)
})

test('quem vem da 1.2 ganha perfis, e só troca de visual quem não tinha escolhido cores', async (t) => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'camada-')); t.after(() => fs.rmSync(pasta, { recursive: true, force: true })); const o = { pasta, porta: 0, portaSite: 0, vigiar: false }; const arq = path.join(pasta, 'camada.db')
  const abrir = async () => { const s = await iniciarServidor(o); const m = s.marca(); await s.parar(); return m }; const mexer = (sql) => { const d = new DatabaseSync(arq); d.exec(sql); d.close() }; const ler = (sql) => { const d = new DatabaseSync(arq); const l = d.prepare(sql).all().map((x) => ({ ...x })); d.close(); return l }
  await abrir(); mexer(`UPDATE contas SET uso='empresa', perfil_id=NULL; DELETE FROM perfis; INSERT INTO contas (plataforma,nome,uso,tema,criado) VALUES ('youtube','Meu','pessoal','jogos, café','x'),('youtube','Outro','referencia','','x'); INSERT INTO conteudos (titulo,uso,criado,atualizado) VALUES ('Ideia','pessoal','x','x');
    INSERT INTO ajustes (chave,valor) VALUES ('cor','"#1f5fd0"'),('cor_fundo','"#080a14"'),('letra','"jakarta"'); PRAGMA user_version=3`)
  const m = await abrir(); assert.equal(m.fundo, '#0d0f12'); assert.equal(m.letra, 'inter')
  const p = ler('SELECT id, nome, tema, loja FROM perfis ORDER BY id'); assert.deepEqual(p.map((x) => [x.nome, x.loja]), [['3D Ashiko', 1], ['Ashiko Toquinho', 0]]); assert.equal(p[1].tema, 'jogos, café')
  assert.deepEqual(ler('SELECT nome, uso, perfil_id FROM contas ORDER BY id'), [{ nome: '3D Ashiko', uso: 'propria', perfil_id: p[0].id }, { nome: 'Meu', uso: 'propria', perfil_id: p[1].id }, { nome: 'Outro', uso: 'referencia', perfil_id: p[0].id }]); assert.equal(ler('SELECT perfil_id FROM conteudos')[0].perfil_id, p[1].id)
  mexer(`DELETE FROM ajustes WHERE chave IN ('cor','cor_fundo'); INSERT INTO ajustes (chave,valor) VALUES ('cor','"#ff8420"'),('cor_fundo','"#0e0c10"'); PRAGMA user_version=3`); assert.equal((await abrir()).cor, '#ff8420')
})
