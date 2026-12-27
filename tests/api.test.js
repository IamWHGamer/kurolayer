import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { iniciarServidor } from '../server/index.js'

async function montar(t) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'camada-'))
  const s = await iniciarServidor({ pasta, porta: 0, portaSite: 0, vigiar: false })
  t.after(async () => { await s.parar(); fs.rmSync(pasta, { recursive: true, force: true }) })
  const api = async (metodo, rota, corpo, token) => {
    const r = await fetch(`http://127.0.0.1:${s.porta}/api/${rota}`, { method: metodo, headers: token ? { authorization: `Bearer ${token}` } : {}, body: corpo && JSON.stringify(corpo) })
    return { status: r.status, ...(await r.json().then((d) => (Array.isArray(d) ? { lista: d } : d))) }
  }
  const dono = await api('POST', 'comecar', { empresa: 'Oficina', nome: 'Dona Teste', usuario: 'dona', senha: 'senha-de-teste', aparelho: { nome: 'PC', tipo: 'pc' } })
  assert.equal(dono.status, 200)
  // Entra passando pelo código, como uma pessoa faria.
  const entrar = async (usuario, senha, quemVe = dono.token) => {
    const a = await api('POST', 'entrar', { usuario, senha, aparelho: { nome: 'X', tipo: 'navegador' } })
    assert.equal(a.status, 200)
    const v = await api('POST', `acessos/${a.acesso}/ver`, {}, quemVe)
    return (await api('POST', 'entrar/codigo', { acesso: a.acesso, codigo: v.codigo })).token
  }
  return { api, dono, entrar, porta: s.porta, pasta }
}

test('login novo exige código, limita erros e respeita o celular', async (t) => {
  const { api, dono } = await montar(t)
  assert.equal((await api('POST', 'comecar', { empresa: 'X', nome: 'X', usuario: 'xxx', senha: '12345678' })).status, 409)
  assert.equal((await api('POST', 'entrar', { usuario: 'dona', senha: 'errada' })).status, 401)

  const a = await api('POST', 'entrar', { usuario: 'dona', senha: 'senha-de-teste' })
  assert.equal(a.token, undefined, 'a senha sozinha não entra')
  assert.equal(a.codigo, undefined, 'o código não vai para quem está entrando')
  const { codigo } = await api('POST', `acessos/${a.acesso}/ver`, {}, dono.token)
  const errado = codigo === '000000' ? '000001' : '000000'
  for (let i = 0; i < 4; i++) assert.equal((await api('POST', 'entrar/codigo', { acesso: a.acesso, codigo: errado })).status, 401)
  assert.equal((await api('POST', 'entrar/codigo', { acesso: a.acesso, codigo: errado })).status, 410)
  assert.equal((await api('POST', 'entrar/codigo', { acesso: a.acesso, codigo })).status, 410, 'bloqueado mesmo com o código certo')

  // Pareia um iPhone: o PC para de mostrar códigos.
  assert.equal((await api('POST', 'eu/parear', { senha: 'errada' }, dono.token)).status, 403)
  const par = await api('POST', 'eu/parear', { senha: 'senha-de-teste' }, dono.token)
  const fone = await api('POST', 'parear', { token: par.token, aparelho: { nome: 'iPhone' } })
  assert.ok(fone.token)
  const onde = await api('GET', 'eu/enderecos', null, fone.token); assert.deepEqual(onde.enderecos, par.enderecos); assert.equal((await api('GET', 'eu/enderecos')).status, 401)
  assert.equal((await api('POST', 'parear', { token: par.token })).status, 410, 'QR só vale uma vez')
  const b = await api('POST', 'entrar', { usuario: 'dona', senha: 'senha-de-teste' })
  assert.equal((await api('GET', 'pulso', null, dono.token)).acessos.length, 0)
  assert.equal((await api('GET', 'pulso', null, fone.token)).acessos.length, 1)
  assert.equal((await api('POST', `acessos/${b.acesso}/ver`, {}, dono.token)).status, 404)
  const v = await api('POST', `acessos/${b.acesso}/ver`, {}, fone.token)
  const ok = await api('POST', 'entrar/codigo', { acesso: b.acesso, codigo: v.codigo })
  assert.ok(ok.token)
  assert.equal((await api('POST', 'entrar/codigo', { acesso: b.acesso, codigo: v.codigo })).status, 410, 'código só vale uma vez')

  // Sem celular: código reserva, uma vez só.
  const c = await api('POST', 'entrar', { usuario: 'dona', senha: 'senha-de-teste' })
  assert.ok((await api('POST', 'entrar/codigo', { acesso: c.acesso, codigo: dono.reservas[0] })).token)
  const d = await api('POST', 'entrar', { usuario: 'dona', senha: 'senha-de-teste' })
  assert.equal((await api('POST', 'entrar/codigo', { acesso: d.acesso, codigo: dono.reservas[0] })).status, 401)
  assert.ok((await api('POST', `acessos/${d.acesso}/negar`, {}, fone.token)).ok)
})

test('cada pessoa só vê o que é seu', async (t) => {
  const { api, dono, entrar } = await montar(t)
  for (const [usuario, papel] of [['ana', 'cliente'], ['bia', 'cliente'], ['edu', 'equipe']]) assert.equal((await api('POST', 'usuarios', { nome: usuario, usuario, senha: 'senha-de-teste', papel, contato: '11' }, dono.token)).status, 200)
  assert.equal((await api('POST', 'usuarios', { nome: 'x', usuario: 'xis', senha: 'senha-de-teste', papel: 'dono' }, dono.token)).status, 400)
  const [ana, bia, edu] = [await entrar('ana', 'senha-de-teste'), await entrar('bia', 'senha-de-teste'), await entrar('edu', 'senha-de-teste')]
  for (const r of ['usuarios', 'financas', 'ajustes']) { assert.equal((await api('GET', r, null, edu)).status, 403); assert.equal((await api('GET', r, null, ana)).status, 403); assert.equal((await api('GET', r)).status, 401) }
  for (const r of ['filamentos', 'projetos', 'painel', 'impressoras']) assert.equal((await api('GET', r, null, ana)).status, 403)
  const painel = await api('GET', 'painel', null, edu)
  assert.equal(painel.status, 200); assert.equal(painel.meses, undefined)

  const pr = await api('POST', 'projetos', { nome: 'Vaso', preco: 5000, publicado: true }, dono.token)
  const ped = await api('POST', 'vitrine/pedido', { projeto_id: pr.id, quantidade: 2, preco: 1 }, ana)
  const meus = (await api('GET', 'pedidos', null, ana)).lista
  assert.equal(meus[0].total, 10000, 'preço vem do cadastro'); assert.equal(meus[0].custo, undefined); assert.equal(meus[0].notas, undefined)
  assert.equal((await api('GET', 'pedidos', null, bia)).lista.length, 0)
  assert.equal((await api('POST', `pedidos/${ped.id}/cancelar`, {}, bia)).status, 404)
  assert.equal((await api('POST', 'avaliacoes', { pedido_id: ped.id, estrelas: 5 }, ana)).status, 409)
  const tk = await api('POST', 'tickets', { assunto: 'Cor', texto: 'Tem azul?', pedido_id: ped.id }, ana)
  assert.equal((await api('GET', `tickets/${tk.id}`, null, bia)).status, 404)
  assert.equal((await api('POST', 'tickets', { assunto: 'x', texto: 'x', pedido_id: ped.id }, bia)).status, 404)
  await api('POST', `tickets/${tk.id}/mensagens`, { texto: 'Tem sim' }, edu)
  assert.equal((await api('GET', `tickets/${tk.id}`, null, ana)).estado, 'respondido')
  await api('POST', `pedidos/${ped.id}/estado`, { estado: 'entregue' }, edu)
  assert.equal((await api('POST', 'avaliacoes', { pedido_id: ped.id, estrelas: 5, texto: 'Lindo' }, ana)).status, 200)
  assert.equal((await api('POST', 'avaliacoes', { pedido_id: ped.id, estrelas: 1 }, ana)).status, 409)
  assert.equal((await api('GET', 'vitrine')).avaliacoes.length, 1)

  const visita = await api('POST', 'vitrine/pedido', { projeto_id: pr.id, nome: 'Rui', contato: 'rui@exemplo' })
  assert.equal(visita.status, 200)
  assert.equal((await api('POST', 'vitrine/pedido', { projeto_id: pr.id, nome: 'Rui' })).status, 400)
  const u = (await api('GET', 'usuarios', null, dono.token)).lista.find((x) => x.usuario === 'ana')
  await api('PUT', `usuarios/${u.id}`, { ...u, ativo: false }, dono.token)
  assert.equal((await api('GET', 'eu', null, ana)).status, 401, 'desativar derruba na hora')
})

test('estoque, custo, lucro e caixa batem', async (t) => {
  const { api, dono } = await montar(t); const k = dono.token
  await api('PUT', 'ajustes', { kwh: 100, desgaste_hora: 200, watts: 100, margem: 100 }, k)
  const base = { marca: 'eSUN', material: 'pla', cor: 'Preto', hex: '#111111', peso_rolo: 1000, preco_rolo: 10000 }
  const f = await api('POST', 'filamentos', { ...base, fechados: 2, aberto_g: 100, comprado: true }, k)
  const mais = await api('POST', 'filamentos', { ...base, fechados: 1, preco_rolo: 10000, comprado: false }, k)
  assert.equal(mais.id, f.id); assert.equal(mais.somado, true)
  const ver = async () => (await api('GET', 'filamentos', null, k)).lista[0]
  assert.equal((await ver()).total_g, 3100); assert.equal((await ver()).fechados, 3)

  // 150 g a R$ 0,10 = R$ 15; 10 h x 0,1 kW x R$ 1 = R$ 1; 10 h x R$ 2 = R$ 20
  const pr = await api('POST', 'projetos', { nome: 'Vaso', preco: 9000, minutos: 600, materiais: [{ filamento_id: f.id, gramas: 150 }] }, k)
  const p0 = (await api('GET', 'projetos', null, k)).lista[0]
  assert.deepEqual(p0.custo, { material: 1500, energia: 100, desgaste: 2000, insumos: 0, total: 3600, trabalho: 0, falhas: 0 }); assert.equal(p0.sugerido, 7200)
  const ped = await api('POST', 'pedidos', { cliente: 'Zé', itens: [{ projeto_id: pr.id, nome: 'Vaso', quantidade: 2, preco: 9000, minutos: 600, materiais: p0.materiais }], desconto: 1000 }, k)
  assert.equal((await ver()).reservado_g, 300)
  await api('POST', `pedidos/${ped.id}/estado`, { estado: 'pronto' }, k)
  let e = await ver()
  assert.equal(e.total_g, 2800); assert.equal(e.fechados, 2); assert.equal(e.aberto_g, 800); assert.equal(e.reservado_g, 0)
  await api('POST', `pedidos/${ped.id}/estado`, { estado: 'imprimindo' }, k)
  await api('POST', `pedidos/${ped.id}/estado`, { estado: 'entregue' }, k)
  assert.equal((await ver()).total_g, 2800, 'não baixa duas vezes')
  await api('POST', `pedidos/${ped.id}/pagamento`, { valor: 17000, forma: 'Pix' }, k)
  const o = (await api('GET', 'pedidos', null, k)).lista[0]
  assert.equal(o.total, 17000); assert.equal(o.falta, 0); assert.equal(o.lucro, 17000 - 7200)
  await api('POST', `filamentos/${f.id}/perda`, { gramas: 50, motivo: 'soltou da mesa' }, k)
  await api('POST', 'financas', { tipo: 'despesa', descricao: 'Bicos', valor: 1000 }, k)
  const { resumo } = await api('GET', 'financas', null, k)
  assert.equal(resumo.perdas, 500)
  assert.equal(resumo.lucro, 17000 - 7200 - 500 - 1000)
  assert.equal(resumo.caixa, 17000 - 20000 - 1000)

  // Falta de filamento não pode deixar nada pela metade.
  const g = await api('POST', 'pedidos', { cliente: 'Zé', itens: [{ nome: 'Grande', quantidade: 1, preco: 1, materiais: [{ filamento_id: f.id, gramas: 1000 }, { filamento_id: f.id, gramas: 9000 }] }] }, k)
  const falha = await api('POST', `pedidos/${g.id}/estado`, { estado: 'pronto' }, k)
  assert.equal(falha.status, 409); assert.match(falha.erro, /Falta filamento/)
  assert.equal((await ver()).total_g, 2750); assert.equal((await api('GET', 'pedidos', null, k)).lista[0].estado, 'aceito')
  assert.equal((await api('DELETE', `filamentos/${f.id}`, null, k)).status, 409)
  // Compra mais cara muda o preço médio.
  await api('POST', `filamentos/${f.id}/acertar`, { aberto_g: 0, fechados: 1 }, k)
  await api('POST', `filamentos/${f.id}/entrada`, { rolos: 1, preco_rolo: 14000 }, k)
  assert.equal((await ver()).preco_rolo, 12000)
})

test('o servidor não entrega arquivos de fora nem aceita foto falsa', async (t) => {
  const { api, dono, porta, pasta } = await montar(t)
  assert.equal((await api('POST', 'fotos', { base64: Buffer.from('<script>').toString('base64') }, dono.token)).status, 400)
  const ok = await api('POST', 'fotos', { base64: Buffer.from([0xff, 0xd8, 0xff, 1, 2]).toString('base64') }, dono.token)
  assert.equal((await fetch(`http://127.0.0.1:${porta}/fotos/${ok.foto}`)).status, 200)
  for (const c of ['/fotos/..%2fcamada.db', '/..%2fpackage.json', '/%2e%2e/package.json', '/..%5cpackage.json']) assert.equal((await fetch(`http://127.0.0.1:${porta}${c}`)).status, 404, c)
  assert.equal(fs.readdirSync(path.join(pasta, 'copias')).length, 1, 'fez a cópia do dia')
})

test('o endereço do Tailscale entra na lista do iPhone', async () => {
  const { enderecosDaRede, enderecoDeFora } = await import('../server/api.js')
  const v4 = (address) => [{ family: 'IPv4', internal: false, address }]
  const placas = { 'Wi-Fi': v4('192.168.0.10'), Tailscale: v4('100.101.5.9'), 'vEthernet (WSL)': v4('172.20.0.1') }
  assert.deepEqual(enderecosDaRede(placas), ['192.168.0.10', '100.101.5.9', '172.20.0.1']); assert.equal(enderecoDeFora(placas), '100.101.5.9')
  assert.equal(enderecoDeFora({ 'Wi-Fi': v4('192.168.0.10') }), null); assert.equal(enderecoDeFora({ Tailscale: v4('169.254.1.2') }), null)
})
