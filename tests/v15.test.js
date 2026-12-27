import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import tls from 'node:tls'
import { iniciarServidor } from '../server/index.js'
import { ipDeCasa, pacote, separar } from '../server/impressora.js'

// Certificado só para este teste. O CN é o número de série, como nas impressoras de verdade.
const chave = `-----BEGIN PRIVATE KEY-----
MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQgsSXtF4HiLdYD99SU
luFiRS5p6uCm9z4pLz2J7/lpy4ChRANCAARM/nXCvAo/xftGoWXnkmHznLKFVb5x
B1C/ISS0HajP95s8RXxfBs1YjHhUXLtuJYGgtpb3X2w+IpCDidARXeAv
-----END PRIVATE KEY-----`
const cert = `-----BEGIN CERTIFICATE-----
MIIBaTCCAQ6gAwIBAgIUcEV34gWsMwdhaRqNkBuFklpiooAwCgYIKoZIzj0EAwIw
GjEYMBYGA1UEAwwPMDFQMDBBMDAwMDAwMDAxMB4XDTI2MTIyNzAxMDIzN1oXDTQ2
MTIyMjAxMDIzN1owGjEYMBYGA1UEAwwPMDFQMDBBMDAwMDAwMDAxMFkwEwYHKoZI
zj0CAQYIKoZIzj0DAQcDQgAETP51wrwKP8X7RqFl55Jh85yyhVW+cQdQvyEktB2o
z/ebPEV8XwbNWIx4VFy7biWBoLaW919sPiKQg4nQEV3gL6MyMDAwHQYDVR0OBBYE
FH21orhh+D1vA3+uu8hnme0lngMlMA8GA1UdEwEB/wQFMAMBAf8wCgYIKoZIzj0E
AwIDSQAwRgIhAJ82j8retXZyDRvQbUcvmPW24cq2Javd3KHocJVANr2jAiEA3sRz
CHoko2UNw02VVsWoBW840dHtnvJhmF9KZl4/Vdo=
-----END CERTIFICATE-----`
const SERIE = '01P00A000000001'; const CODIGO = '12345678'; const FOTO = Buffer.concat([Buffer.from([0xff, 0xd8]), Buffer.alloc(3000, 7), Buffer.from([0xff, 0xd9])])
const espere = async (f, ms = 6000) => { const fim = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > fim) throw new Error('Demorou demais'); await new Promise((r) => setTimeout(r, 60)) } }

/** Impressora de mentira: MQTT com senha e câmera em JPEG, do jeito da Bambu. */
async function impressora(t) {
  const est = { gcode_state: 'RUNNING', mc_percent: 68, mc_remaining_time: 102, nozzle_temper: 210.2, bed_temper: 60, subtask_name: 'Suporte', print_error: 0 }; const e = { est, obedece: true, ordens: [], socks: new Set() }
  const texto = (s) => { const n = Buffer.alloc(2); n.writeUInt16BE(Buffer.byteLength(s)); return Buffer.concat([n, Buffer.from(s)]) }
  e.mandar = (o) => { for (const s of e.socks) s.write(pacote(0x30, Buffer.concat([texto(`device/${SERIE}/report`), Buffer.from(JSON.stringify({ print: o }))]))) }
  const mqtt = tls.createServer({ key: chave, cert }, (s) => {
    let r = Buffer.alloc(0); s.on('error', () => {}); s.on('close', () => e.socks.delete(s))
    s.on('data', (d) => { const [l, x] = separar(Buffer.concat([r, d])); r = Buffer.from(x); for (const p of l) {
      const k = p.tipo >> 4
      if (k === 1) s.write(Buffer.from([0x20, 2, 0, p.corpo.toString('latin1').endsWith(CODIGO) ? 0 : 5]))
      if (k === 8) { e.socks.add(s); s.write(Buffer.from([0x90, 3, 0, 1, 0])) }
      if (k === 3) { const n = p.corpo.readUInt16BE(0); const o = JSON.parse(p.corpo.subarray(2 + n).toString()); if (o.pushing) e.mandar(est); if (o.print) { e.ordens.push(o.print.command); if (e.obedece) e.mandar({ gcode_state: { pause: 'PAUSE', resume: 'RUNNING', stop: 'FAILED' }[o.print.command] }) } }
    } })
  })
  const cam = tls.createServer({ key: chave, cert }, (s) => { s.on('error', () => {}); s.once('data', (a) => { if (a.length !== 80 || a.toString('latin1', 48, 56) !== CODIGO) return s.destroy(); const h = Buffer.alloc(16); h.writeUInt32LE(FOTO.length, 0); s.write(h); s.write(FOTO.subarray(0, 900)); setTimeout(() => s.write(FOTO.subarray(900)), 20) }) })
  for (const x of [mqtt, cam]) await new Promise((ok) => x.listen(0, '127.0.0.1', ok))
  t.after(() => { for (const s of e.socks) s.destroy(); mqtt.close(); cam.close() })
  return Object.assign(e, { portas: { mqtt: mqtt.address().port, camera: cam.address().port, espera: 500 } })
}
async function montar(t, portas) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'camada-')); const s = await iniciarServidor({ pasta, porta: 0, portaSite: 0, vigiar: false, enderecosDeTeste: { impressora: portas } }); t.after(async () => { await s.parar(); fs.rmSync(pasta, { recursive: true, force: true }) })
  const base = `http://127.0.0.1:${s.porta}/api/`; const com = (token) => async (metodo, rota, corpo) => { const r = await fetch(base + rota, { method: metodo, headers: token ? { authorization: `Bearer ${token}` } : {}, body: corpo && (Buffer.isBuffer(corpo) ? corpo : JSON.stringify(corpo)) }); return { status: r.status, ...(await r.json().then((d) => (Array.isArray(d) ? { l: d } : d), () => ({}))) } }
  const { token } = await com()('POST', 'comecar', { empresa: 'Oficina', nome: 'Dona Teste', usuario: 'dona', senha: 'senha-de-teste', aparelho: { nome: 'PC', tipo: 'pc' } })
  // Os arquivos do estúdio ficam na pasta do teste, nunca em Vídeos.
  const k = com(token); await k('PUT', 'ajustes', { estudio_pasta: path.join(pasta, 'estudio') }); assert.equal((await k('GET', 'criador/arquivos')).pasta, path.join(pasta, 'estudio'))
  return { k, anonimo: com(), pasta }
}

test('impressora ligada na rede: progresso, pausa confirmada, erro e câmera', async (t) => {
  const e = await impressora(t); const { k, anonimo } = await montar(t, e.portas)
  assert.equal(ipDeCasa('192.168.0.9'), true); assert.equal(ipDeCasa('8.8.8.8'), false)
  assert.equal((await k('POST', 'impressoras', { nome: 'A1', modelo: 'A1', watts: 100, ip: '8.8.8.8', codigo: CODIGO })).status, 400, 'só endereço da rede de casa')
  const { id } = await k('POST', 'impressoras', { nome: 'A1', modelo: 'A1', watts: 100, ip: '127.0.0.1', codigo: CODIGO }); const uma = async () => (await k('GET', 'oficina')).impressoras.find((i) => i.id === id)
  const i = await espere(async () => { const x = await uma(); return x?.conexao?.online && x }); assert.deepEqual([i.estado, i.pct, i.restante, i.estimado, i.conexao.bico, i.conexao.mesa], ['imprimindo', 68, 102, false, 210, 60])
  assert.ok(!JSON.stringify(await k('GET', 'impressoras')).includes(CODIGO), 'o código de acesso nunca volta para a tela')
  assert.equal((await k('POST', `impressoras/${id}/comando`, { comando: 'pausar' })).status, 200); assert.equal((await uma()).estado, 'pausada')
  e.mandar({ print_error: 0x03008001 }); await espere(async () => (await uma()).conexao.codigo === '0300-8001'); const o = await k('GET', 'oficina'); assert.equal(o.alertas.length, 1); assert.match(o.alertas[0].texto, /0300-8001/)
  e.obedece = false; const r = await k('POST', `impressoras/${id}/comando`, { comando: 'retomar' }); assert.equal(r.status, 409, 'sem confirmação não diz que deu certo'); assert.deepEqual(e.ordens, ['pause', 'resume'])
  assert.equal(Buffer.from((await k('GET', `impressoras/${id}/camera`)).jpeg, 'base64').length, FOTO.length)
  for (const [m, x] of [['GET', 'oficina'], ['GET', `impressoras/${id}/camera`], ['POST', `impressoras/${id}/comando`], ['GET', 'clientes'], ['GET', 'criador/arquivos']]) assert.ok([401, 403].includes((await anonimo(m, x, m === 'POST' ? { comando: 'parar' } : undefined)).status), x)
})

test('código errado avisa e não conecta', async (t) => {
  const e = await impressora(t); const { k } = await montar(t, e.portas); const { id } = await k('POST', 'impressoras', { nome: 'P1', modelo: 'P1S', watts: 100, ip: '127.0.0.1', codigo: '00000000' })
  const c = await espere(async () => { const x = (await k('GET', 'oficina')).impressoras.find((i) => i.id === id)?.conexao; return x?.erro && !/Procurando/.test(x.erro) && x }); assert.equal(c.online, false); assert.match(c.erro, /código de acesso/)
})

test('fila, clientes, busca e arquivos do estúdio', async (t) => {
  const { k, pasta } = await montar(t, {}); const { id: m } = await k('POST', 'impressoras', { nome: 'Ender', modelo: 'Ender 3', watts: 100 })
  const { id: p } = await k('POST', 'pedidos', { cliente: 'Ana Exemplo', contato: '11999990000', canal: 'direto', itens: [{ nome: 'Vaso', quantidade: 1, preco: 5000, minutos: 60 }] })
  assert.equal((await k('POST', `pedidos/${p}/comecar`, { impressora_id: m })).status, 200); assert.equal((await k('POST', `pedidos/${p}/comecar`, { impressora_id: m })).status, 409, 'não começa duas vezes')
  const o = await k('GET', 'oficina'); assert.equal(o.impressoras[0].estimado, true); assert.equal(o.impressoras[0].pedido.id, p)
  assert.equal((await k('GET', 'clientes')).l[0].nome, 'Ana Exemplo'); assert.ok((await k('GET', 'buscar?q=vaso')).l.length + (await k('GET', 'buscar?q=ana')).l.length > 0)
  assert.equal((await k('POST', 'criador/arquivos/audio?nome=tema.mp3', Buffer.from('som'))).status, 200); assert.equal((await k('GET', 'criador/arquivos/audio')).l[0].nome, 'tema.mp3')
  await k('POST', `criador/arquivos/audio?nome=${encodeURIComponent('../../fora.mp3')}`, Buffer.from('x')); assert.ok(!fs.existsSync(path.join(pasta, 'fora.mp3')) && !fs.existsSync(path.join(path.dirname(pasta), 'fora.mp3')), 'o nome não sai da pasta')
  assert.notEqual((await k('GET', `criador/arquivos/audio/${encodeURIComponent('../../camada.db')}`)).status, 200)
})
