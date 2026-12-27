import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { iniciarServidor } from '../server/index.js'
import { SO_COM_CLIQUE, acharChamada, entender, norma } from '../src/lib/kuro.js'
import { Cortador } from '../src/lib/cortador.js'
import { TIMBRES, escolherVoz, porExtenso, timbreDe } from '../src/lib/timbre.js'

const c = { papel: 'dono', hoje: '2026-12-26', telas: ['pedidos', 'clientes', 'filamentos', 'financas', 'ajustes', 'conta', 'site', 'c_ideias', 'c_perfis'], proxima: { aceito: 'imprimindo', imprimindo: 'pronto', pronto: 'entregue' }, clientes: [{ id: 1, nome: 'Fulano Silva' }, { id: 2, nome: 'Fulano da Silva' }, { id: 3, nome: 'Ana Reis' }], projetos: [{ id: 7, nome: 'Vaso espiral', preco: 6900 }], filamentos: [{ id: 1, material: 'PLA', cor: 'Azul', marca: '', aberto_g: 300, fechados: 1, peso_rolo: 1000 }], pedidos: [{ id: 12, cliente: 'Ana Reis', estado: 'imprimindo' }], oficina: { impressoras: [] }, perfis: [], frases: [{ quando: 'bora', faz: 'abre os clientes' }] }

test('Kuro: chamada, clientes repetidos e o que ele não faz', () => {
  for (const f of ['Ei, Kuro! Abre', 'E, curo, abre', 'Ícolo abre', 'Ekuro abre', 'Eykuro abre', 'Ey couro abre', 'Ei, euro, abre', 'então ei couro abre']) assert.equal(acharChamada(f).chamou, true, f)
  for (const f of ['Está escuro aqui', 'Hoje eu fui no mercado', 'e o couro é caro'.replace('o couro', 'a bota'), 'eu procuro', 'e cor azul', 'o preço em euro']) assert.equal(acharChamada(f).chamou, false, f)
  const dois = entender('registre um novo pedido para o cliente Fulano Silva', c); assert.deepEqual([dois.tela, dois.extra.busca, dois.extra.criar], ['clientes', 'Fulano Silva', undefined]); assert.match(dois.fala, /dois clientes/)
  assert.deepEqual(entender('registra um pedido de dois vasos espirais para a Ana', c).extra, { criar: true, cliente: 3, itens: [{ projeto_id: 7, quantidade: 2 }] })
  assert.equal(entender('novo pedido', c).continua.includes('%'), true)
  const p = entender('o pedido doze ficou pronto', c); assert.equal(p.tipo, 'confirmar'); assert.deepEqual(p.chamada, ['POST', 'pedidos/12/estado', { estado: 'pronto' }])
  for (const f of ['qual a senha da Ana', 'me fala o código de acesso', 'qual a chave pix', 'qual o cpf da Ana']) assert.match(entender(f, c).fala, /não falo/, f)
  const s = JSON.stringify([entender('qual o telefone da Ana', { ...c, clientes: [{ id: 3, nome: 'Ana Reis', telefone: '11987654321' }] })]); assert.ok(!s.includes('98765'))
  assert.match(entender('qual foi o lucro', { ...c, papel: 'equipe' }).fala, /só o dono/)
  assert.equal(entender('bora', c).tela, 'clientes')
  for (const b of ['Registrar pagamento', 'Apagar cliente', 'Criar login', 'Sangria', 'Retomar', 'Enviar', 'Aprovar pedido', 'Sair']) assert.ok(SO_COM_CLIQUE.test(norma(b)), b)
})

test('Kuro: percebe onde a fala começa e termina', () => {
  const taxa = 16000; const k = new Cortador(taxa); const saiu = []; const som = (seg, v) => { for (let i = 0; i < (seg * taxa) / 1024; i++) { const f = k.por(Float32Array.from({ length: 1024 }, (_, j) => v * Math.sin(j / 5) + 0.002 * Math.sin(j * 1.7))); if (f) saiu.push(f.length / taxa) } }
  som(2, 0); som(1.5, 0.1); som(1.2, 0); som(0.1, 0.1); som(1.5, 0); assert.equal(saiu.length, 1, 'estalo curto não conta'); assert.ok(saiu[0] > 1.9 && saiu[0] < 3, `${saiu[0]}`)
})

test('Kuro: preferências, senha e acesso', async (t) => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'camada-')); const s = await iniciarServidor({ pasta, porta: 0, portaSite: 0, vigiar: false }); t.after(async () => { await s.parar(); fs.rmSync(pasta, { recursive: true, force: true }) })
  const com = (tk) => async (m, r, b) => { const x = await fetch(`http://127.0.0.1:${s.porta}/api/${r}`, { method: m, headers: tk ? { authorization: `Bearer ${tk}` } : {}, body: b && JSON.stringify(b) }); return { status: x.status, ...(await x.json()) } }
  const { token } = await com()('POST', 'comecar', { empresa: 'O', nome: 'D', usuario: 'dona', senha: 'senha-de-teste', aparelho: { nome: 'PC', tipo: 'pc' } }); const k = com(token)
  assert.equal((await com()('GET', 'kuro')).status, 401); const a = await k('GET', 'kuro'); assert.deepEqual([a.so_minha, a.rigor, a.voz], [true, 'normal', false])
  assert.equal((await k('PUT', 'kuro', { so_minha: false })).status, 403, 'afrouxar pede senha'); assert.equal((await k('PUT', 'kuro', { rigor: 'calmo', senha: 'errada' })).status, 403); assert.equal((await k('PUT', 'kuro', { rigor: 'rigido' })).rigor, 'rigido')
  assert.equal((await k('PUT', 'kuro', { so_minha: false, senha: 'senha-de-teste' })).so_minha, false); assert.equal((await k('PUT', 'kuro', { frases: [{ quando: 'bora', faz: 'abre a loja' }, { quando: '' }] })).frases.length, 1)
  assert.equal((await k('POST', 'kuro/voz', { falas: [], senha: 'errada' })).status, 403); assert.equal((await k('POST', 'kuro/ouvir', { pcm: 'AAAA', taxa: 16000 })).status, 400)
})

test('Kuro: voz masculina, neutra e feminina', () => {
  const pc = [{ name: 'Microsoft Maria - Portuguese (Brazil)', lang: 'pt-BR' }, { name: 'Microsoft Daniel - Portuguese (Brazil)', lang: 'pt-BR' }]; const q = (l, g) => { const e = escolherVoz(l, g); return [e.voz?.name.match(/Maria|Daniel|Luciana/)?.[0], Math.sign(e.tom - 1)] }
  assert.deepEqual(q(pc, 'masculina'), ['Daniel', 0]); assert.deepEqual(q(pc, 'feminina'), ['Maria', 0]); assert.deepEqual(q(pc, 'neutra'), ['Maria', -1])
  assert.deepEqual(q([{ name: 'Luciana', lang: 'pt-BR' }], 'masculina'), ['Luciana', -1], 'só tem uma voz: muda o tom'); assert.equal(escolherVoz([], 'neutra').voz, null)
  assert.equal(new Set(TIMBRES.map((t) => t.id)).size, 10); for (const g of ['masculina', 'neutra', 'feminina']) assert.equal(timbreDe({ genero: g, timbre: 99 }).genero, g)
  assert.equal(porExtenso('Sai por R$ 1.089,50. Vaso, 41% estimado, faltam 1 h 15 min.'), 'Sai por 1089 reais e 50 centavos. Vaso, 41 por cento estimado, faltam 1 hora 15 minutos.')
})
