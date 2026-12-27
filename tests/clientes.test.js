import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { iniciarServidor } from '../server/index.js'
import { abrirBanco } from '../server/banco.js'
import { mostraFone, separarContato, soFone } from '../src/lib/telefone.js'

const chamar = (base, token) => async (m, r, corpo) => { const x = await fetch(`${base}/api/${r}`, { method: m, headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) }, body: corpo ? JSON.stringify(corpo) : undefined }); const j = await x.json().catch(() => null); return Array.isArray(j) ? { status: x.status, l: j } : { status: x.status, ...j } }
async function montar(t) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'camada-cli-')); const s = await iniciarServidor({ pasta, porta: 0, portaSite: 0 }); t.after(async () => { await s.parar(); fs.rmSync(pasta, { recursive: true, force: true }) })
  const base = `http://127.0.0.1:${s.porta}`; const v = chamar(base); const r = await v('POST', 'comecar', { empresa: 'Oficina', nome: 'Dona', usuario: 'dona', senha: 'senha-de-teste' }); assert.equal(r.status, 200)
  const k = chamar(base, r.token)
  const entrar = async (usuario) => { const a = await v('POST', 'entrar', { usuario, senha: 'senha-de-teste' }); assert.equal(a.status, 200, JSON.stringify(a)); const p = (await k('GET', 'pulso')).acessos.at(-1); const { codigo } = await k('POST', `acessos/${p.id}/ver`); const f = await v('POST', 'entrar/codigo', { acesso: a.acesso, codigo }); assert.equal(f.status, 200, JSON.stringify(f)); return chamar(base, f.token) }
  return { k, v, entrar }
}
const peca = [{ nome: 'Vaso', quantidade: 1, preco: 5000, minutos: 10 }]
const FICHA = { nome: 'Ana Exemplo', telefone: '(11) 99999-0000', email: 'ana@exemplo.com', cep: '01000-000', endereco: 'Rua A, 10', bairro: 'Centro', cidade: 'São Paulo', uf: 'sp' }

test('o mesmo telefone, escrito de vários jeitos', () => {
  for (const n of ['11999990000', '+55 (11) 99999-0000', '5511999990000', '011 99999-0000', '1199990000', '(11) 9999-0000']) assert.equal(soFone(n), '11999990000', n)
  assert.equal(soFone('(11) 3333-4444'), '1133334444'); assert.equal(soFone('+1 555 123 4567'), '15551234567'); assert.equal(mostraFone('11999990000'), '(11) 99999-0000')
  assert.deepEqual(separarContato('Ana@Exemplo.com / 11 99999-0000'), { telefone: '11999990000', email: 'ana@exemplo.com' })
})

test('telefone repetido cai no mesmo cadastro, com todos os pedidos', async (t) => {
  const { k, v } = await montar(t)
  assert.equal((await k('POST', 'pedidos', { cliente: 'Ana Exemplo', ficha: FICHA, itens: peca })).status, 200)
  assert.equal((await k('POST', 'pedidos', { cliente: 'Ana', contato: '+55 11 99999-0000', itens: peca })).status, 200)
  let l = (await k('GET', 'clientes')).l; assert.equal(l.length, 1); const { id } = l[0]
  assert.equal((await k('POST', 'pedidos', { cliente: 'Ana Exemplo', cliente_id: id, ficha: { ...FICHA, endereco: 'Rua B, 20' }, itens: peca })).status, 200)
  let c = await k('GET', `clientes/${id}`); assert.equal(c.lista.length, 3); assert.equal(c.total, 15000); assert.equal(c.endereco, 'Rua B, 20'); assert.equal(c.uf, 'SP')
  assert.equal((await k('POST', 'clientes', { nome: 'Outra', telefone: '11 99999 0000' })).status, 409); assert.equal((await k('POST', 'clientes', { nome: 'X', telefone: '99999' })).status, 400); assert.equal((await k('POST', 'clientes', { nome: 'X', email: 'nada' })).status, 400)
  // Trocar o número leva o contato para os pedidos em andamento.
  assert.equal((await k('PUT', `clientes/${id}`, { telefone: '11 98888-7777' })).status, 200); const ps = (await k('GET', 'pedidos')).l; assert.ok(ps.every((p) => p.contato === '(11) 98888-7777'), JSON.stringify(ps.map((p) => p.contato)))
  assert.equal((await k('DELETE', `clientes/${id}`)).status, 409); const { id: s } = await k('POST', 'clientes', { nome: 'Sem pedido' }); assert.equal((await k('DELETE', `clientes/${s}`)).status, 200)
  assert.equal((await k('GET', 'buscar?q=98888')).l.find((x) => x.tipo === 'Cliente').id, id)
  // Visitante não consulta cadastro nem cria um sozinho.
  for (const [m, r] of [['GET', 'clientes'], ['GET', `clientes/${id}`], ['PUT', `clientes/${id}`], ['POST', 'clientes'], ['POST', `clientes/${id}/login`]]) assert.equal((await v(m, r, m === 'GET' ? undefined : { nome: 'z' })).status, 401)
})

test('só o dono cria o login, e o cliente vê só o que é dele', async (t) => {
  const { k, v, entrar } = await montar(t); const { id: pr } = await k('POST', 'projetos', { nome: 'Vaso', preco: 5000, minutos: 10, prazo_dias: 3, publicado: true, materiais: [] })
  const { id: p1 } = await k('POST', 'pedidos', { cliente: 'Ana Exemplo', ficha: FICHA, itens: peca }); await k('POST', 'pedidos', { cliente: 'Beto', contato: '11 97777-6666', itens: peca })
  const { id } = (await k('GET', 'clientes')).l.find((c) => c.nome === 'Ana Exemplo'); const login = { usuario: 'ana', senha: 'senha-de-teste' }
  await k('POST', 'usuarios', { nome: 'Edu', usuario: 'edu', senha: 'senha-de-teste', papel: 'equipe' }); const e = await entrar('edu')
  assert.equal((await e('POST', `clientes/${id}/login`, login)).status, 403); assert.equal((await e('GET', `clientes/${id}`)).status, 200)
  assert.equal((await k('POST', `clientes/${id}/login`, login)).status, 200); const a = await entrar('ana')
  assert.deepEqual((await a('GET', 'pedidos')).l.map((p) => p.id), [p1]); assert.equal((await a('GET', 'pedidos')).l[0].ficha, undefined); assert.equal((await a('GET', 'clientes')).status, 403)
  // Alguém de fora usa o telefone da Ana: a equipe vê a ligação, a conta dela só depois do sim.
  const r = await v('POST', 'vitrine/pedido', { projeto_id: pr, nome: 'Alguém', contato: '11999990000' }); assert.deepEqual(Object.keys(r).sort(), ['id', 'status'])
  assert.equal((await k('GET', `clientes/${id}`)).lista.length, 2); assert.equal((await a('GET', 'pedidos')).l.length, 1)
  assert.equal((await k('POST', `pedidos/${r.id}/responder`, { aprovar: true })).status, 200); assert.equal((await a('GET', 'pedidos')).l.length, 2)
  // Pedido de número desconhecido vira cadastro quando é aprovado.
  const n = await v('POST', 'vitrine/pedido', { projeto_id: pr, nome: 'Caio', contato: '11955554444' }); assert.equal((await k('GET', 'clientes')).l.length, 2)
  await k('POST', `pedidos/${n.id}/responder`, { aprovar: true }); assert.equal((await k('GET', 'clientes')).l.find((c) => c.nome === 'Caio').pedidos, 1)
  const feio = await a('PUT', 'eu', { nome: 'Ana', contato: '11 97777-6666' }); assert.equal(feio.status, 409); assert.ok(!JSON.stringify(feio).includes('Beto'))
  assert.equal((await a('PUT', 'eu', { nome: 'Ana Nova', contato: '11 96666-5555' })).status, 200); const c = await k('GET', `clientes/${id}`); assert.equal(c.nome, 'Ana Nova'); assert.equal(c.telefone, '11966665555'); assert.equal(c.endereco, 'Rua A, 10')
  assert.equal((await k('POST', `clientes/${id}/login`, { ativo: false })).status, 200); assert.equal((await a('GET', 'pedidos')).status, 401); assert.equal((await k('GET', `clientes/${id}`)).lista.length, 2)
})

test('banco antigo ganha os cadastros sem perder pedido', (t) => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'camada-mig-')); t.after(() => fs.rmSync(pasta, { recursive: true, force: true })); abrirBanco(pasta).fechar()
  const arq = path.join(pasta, 'camada.db'); let d = new DatabaseSync(arq)
  d.exec(`DROP INDEX i_ped_cliente; ALTER TABLE pedidos DROP COLUMN cliente_id; DROP TABLE clientes; PRAGMA user_version=5;
    INSERT INTO usuarios (nome,usuario,senha,papel,contato,criado) VALUES ('Dona','dona','a:b','dono','','x'),('Ana','ana','a:b','cliente','11999990000','x');
    INSERT INTO pedidos (usuario_id,cliente,contato,estado,criado,atualizado) VALUES (2,'Ana','','entregue','1','1'),(NULL,'Ana P','(11) 99999-0000','entregue','2','2'),(NULL,'Beto','','aceito','3','3'),(NULL,'beto','beto@exemplo.com','aceito','4','4'),(NULL,'Curioso','11911112222','novo','5','5'),(1,'Dona','','entregue','6','6')`)
  d.close(); abrirBanco(pasta).fechar(); abrirBanco(pasta).fechar(); d = new DatabaseSync(arq)
  assert.deepEqual(d.prepare('SELECT nome FROM clientes ORDER BY id').all().map((x) => x.nome), ['Ana', 'beto']); assert.deepEqual(d.prepare('SELECT cliente_id c FROM pedidos ORDER BY id').all().map((x) => x.c), [1, 1, 2, 2, null, null]); d.close()
  assert.equal(fs.readdirSync(path.join(pasta, 'copias')).filter((x) => x.startsWith('antes-da-versao-1.7')).length, 1)
})
