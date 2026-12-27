// O iPhone de verdade, falando com o PC de verdade: só o armazenamento do aparelho é trocado.
import test from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { registerHooks } from 'node:module'
import { iniciarServidor } from '../server/index.js'
import { redeParticular } from '../server/seguranca.js'
import { chaveDe, hmac, quemE, sha256, hex, sortear, textoDoPedido } from '../src/lib/prova.js'

globalThis.guardado = {}
registerHooks({ resolve: (s, c, n) => (s === './aparelho.js' ? { url: 'data:text/javascript,const g=globalThis.guardado;export const iphone=true;export const aparelho={nome:"iPhone"};export const guardar=async(k,v)=>{g[k]=v};export const lembrar=async(k)=>g[k]', shortCircuit: true } : n(s, c)) })

test('a conta da assinatura é igual à do Node', () => {
  for (const n of [0, 1, 55, 56, 63, 64, 65, 119, 120, 5000]) { const b = crypto.randomBytes(n); assert.equal(hex(sha256(b)), crypto.createHash('sha256').update(b).digest('hex')); assert.equal(hmac(b, 'oi, não é?'), crypto.createHmac('sha256', b).update('oi, não é?').digest('hex')) }
})

test('só rede particular fala com o PC', () => {
  for (const ip of ['127.0.0.1', '::ffff:192.168.0.4', '10.1.1.1', '172.20.0.9']) assert.ok(redeParticular(ip), ip)
  for (const ip of ['8.8.8.8', '::ffff:177.10.0.1', '172.32.0.1', '192.169.0.1', '', '2001:db8::1', '100.128.0.1']) assert.ok(!redeParticular(ip, () => true), ip)
  assert.ok(redeParticular('100.90.1.2', () => true)); assert.ok(!redeParticular('100.90.1.2'), 'sem Tailscale, essa faixa é da operadora')
})

test('o iPhone não entrega a chave a quem finge ser o PC', async (t) => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'camada-')); t.after(() => fs.rmSync(pasta, { recursive: true, force: true }))
  let s = await iniciarServidor({ pasta, porta: 0, portaSite: 0, vigiar: false }); const porta = s.porta; const pc = `http://127.0.0.1:${porta}`
  const cru = async (m, r, corpo, aut) => { const x = await fetch(`${pc}/api/${r}`, { method: m, headers: aut ? { authorization: aut } : {}, body: corpo && JSON.stringify(corpo) }); return { status: x.status, d: await x.json() } }
  const dono = (await cru('POST', 'comecar', { empresa: 'O', nome: 'Dona', usuario: 'dona', senha: 'senha-de-teste', aparelho: { tipo: 'pc' } })).d.token
  const par = (await cru('POST', 'eu/parear', { senha: 'senha-de-teste' }, `Bearer ${dono}`)).d
  const c = await import('../src/conexao.js')
  await c.parear(`camada://parear?t=${par.token}&e=${pc}`)
  assert.equal((await c.chamar('GET', 'eu')).usuario.usuario, 'dona')
  await c.chamar('GET', 'pedidos?busca=José da Silva&x=1'); await c.aprenderEnderecos(); assert.ok(guardado.enderecos.length >= 2)

  // Assinatura repetida, trocada, vencida ou inventada não passa.
  const token = guardado.token; const k = chaveDe(token)
  const ass = (m, r, hora = Date.now(), n = sortear(), chave = k) => `Assinado ${quemE(k)}.${hora}.${n}.${hmac(chave, textoDoPedido(m, `/api/${r}`, hora, n))}`
  const uma = ass('GET', 'eu'); assert.equal((await cru('GET', 'eu', null, uma)).status, 200)
  assert.equal((await cru('GET', 'eu', null, uma)).status, 400, 'não vale duas vezes')
  assert.equal((await cru('GET', 'pedidos', null, ass('GET', 'eu'))).status, 400, 'não serve para outra tela')
  assert.equal((await cru('GET', 'eu', null, ass('GET', 'eu', Date.now() - 200e3))).status, 400)
  assert.equal((await cru('GET', 'eu', null, ass('GET', 'eu', Date.now(), sortear(), 'chave errada'))).status, 400)
  assert.equal((await cru('GET', 'eu', null, ass('GET', 'eu').replace(quemE(k), 'a'.repeat(32)))).status, 401)
  assert.equal((await cru('GET', `prova?q=${'b'.repeat(32)}&n=${sortear()}`)).d.prova, null)

  // Fora de casa: outro aparelho no mesmo endereço, que imita tudo o que consegue.
  await s.parar(); await c.guardarEnderecos([pc]); await c.procurar(); const visto = []
  const falso = http.createServer((q, r) => { let b = ''; q.on('data', (x) => { b += x }).on('end', () => { visto.push(q.url + JSON.stringify(q.headers) + b); r.end(JSON.stringify({ app: 'camada', hora: Date.now(), prova: 'f'.repeat(64), usuario: {} })) }) }).listen(porta, '127.0.0.1'); await new Promise((r) => falso.once('listening', r))
  await assert.rejects(c.chamar('GET', 'eu'), /não reconhece/); await assert.rejects(c.chamar('POST', 'clientes', { nome: 'Segredo' }), /não reconhece/); await assert.rejects(c.enviarArquivo('kuro/ouvir', new Blob(['som'])))
  const tudo = visto.join('\n'); assert.ok(visto.length && visto.every((v) => v.startsWith('/api/prova?'))); for (const x of [token, k, 'Segredo', 'authorization']) assert.ok(!tudo.includes(x), `vazou ${x}`)
  assert.equal(guardado.token, token, 'o impostor também não derruba o login')
  falso.closeAllConnections(); await new Promise((r) => falso.close(r))

  // De volta: o PC de verdade é aceito sem QR code novo.
  s = await iniciarServidor({ pasta, porta, portaSite: 0, vigiar: false }); assert.equal((await c.chamar('GET', 'eu')).usuario.usuario, 'dona'); await s.parar()
})
