import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { DatabaseSync } from 'node:sqlite'
import { iniciarServidor } from '../server/index.js'
import { ler3mf, lerGcode, nomeLimpo } from '../server/bambu.js'
import { lerPlanilha } from '../server/planilha.js'

async function montar(t) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'camada-')); const s = await iniciarServidor({ pasta, porta: 0, portaSite: 0, vigiar: false })
  t.after(async () => { await s.parar(); fs.rmSync(pasta, { recursive: true, force: true }) })
  const chamar = (token) => async (metodo, rota, corpo) => {
    const cru = Buffer.isBuffer(corpo); const r = await fetch(`http://127.0.0.1:${s.porta}/api/${rota}`, { method: metodo, headers: token ? { authorization: `Bearer ${token}` } : {}, body: cru ? corpo : corpo && JSON.stringify(corpo) })
    const d = await r.json(); return Array.isArray(d) ? Object.assign(d, { status: r.status }) : { status: r.status, ...d }
  }
  const dono = await chamar()('POST', 'comecar', { empresa: 'Oficina', nome: 'Dona Teste', usuario: 'dona', senha: 'senha-de-teste', aparelho: { nome: 'PC', tipo: 'pc' } })
  return { k: chamar(dono.token), anonimo: chamar(), token: dono.token, s, pasta }
}
const certo = (r, msg) => { assert.equal(r.status, 200, msg || r.erro); return r }

// Zip mínimo, para montar .3mf e .xlsx de teste.
function zip(arqs) {
  const partes = []; const dir = []; let pos = 0
  for (const [nome, texto] of Object.entries(arqs)) {
    const n = Buffer.from(nome); const d = zlib.deflateRawSync(Buffer.from(texto)); const l = Buffer.alloc(30); l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(8, 8); l.writeUInt32LE(d.length, 18); l.writeUInt16LE(n.length, 26)
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(d.length, 20); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(pos, 42)
    partes.push(l, n, d); dir.push(c, n); pos += 30 + n.length + d.length
  }
  const cd = Buffer.concat(dir); const f = Buffer.alloc(22); f.writeUInt32LE(0x06054b50, 0); f.writeUInt16LE(Object.keys(arqs).length, 10); f.writeUInt32LE(cd.length, 12); f.writeUInt32LE(pos, 16)
  return Buffer.concat([...partes, cd, f])
}

test('caixa: PIN, turno cego, troco, venda repetida e cancelamento', async (t) => {
  const { k, token } = await montar(t)
  const pr = certo(await k('POST', 'projetos', { nome: 'Chaveiro', preco: 1500, codigo: '789', publicado: false }))
  assert.equal((await k('POST', 'projetos', { nome: 'Outro', preco: 1, codigo: '789' })).status, 409, 'código de barras repetido')
  certo(await k('POST', `projetos/${pr.id}/estoque`, { estoque: 10 }))
  assert.equal((await k('POST', 'balcao/ligar', {})).status, 409, 'precisa de operador')
  const op = certo(await k('POST', 'operadores', { nome: 'Bia', pin: '4821' })); const op2 = certo(await k('POST', 'operadores', { nome: 'Leo', pin: '1111' }))
  assert.equal((await k('POST', 'operadores', { nome: 'x', pin: '12' })).status, 400)
  certo(await k('POST', 'balcao/ligar', {}))

  // A mesma sessão do gestor agora não abre nada interno.
  for (const r of ['financas', 'projetos', 'pedidos', 'usuarios', 'ajustes', 'eu', 'turnos', 'fatias', 'site', 'painel', 'filamentos', 'canais', 'pulso']) assert.equal((await k('GET', r)).status, 403, r)
  assert.equal((await k('GET', 'estado')).balcao, true)
  assert.equal((await k('GET', 'caixa')).status, 403, 'sem PIN não abre o caixa')
  assert.equal((await k('POST', 'balcao/pin', { operador_id: op.id, pin: '0000' })).status, 403)
  certo(await k('POST', 'balcao/pin', { operador_id: op.id, pin: '4821' }))
  const venda = { chave: 'venda-1', itens: [{ projeto_id: pr.id, quantidade: 2, preco: 1 }], pagamentos: [{ forma: 'dinheiro', valor: 5000 }] }
  assert.equal((await k('POST', 'caixa/vender', venda)).status, 409, 'caixa fechado')
  certo(await k('POST', 'caixa/abrir', { fundo: 10000 })); assert.equal((await k('POST', 'caixa/abrir', { fundo: 1 })).status, 409)
  assert.deepEqual({ ...certo(await k('POST', 'caixa/vender', venda)) }, { status: 200, id: 1, total: 3000, troco: 2000 })
  assert.equal(certo(await k('POST', 'caixa/vender', venda)).id, 1, 'clique duplo não vende de novo')
  assert.equal((await k('POST', 'caixa/vender', { ...venda, chave: 'b', pagamentos: [{ forma: 'pix', valor: 5000 }] })).status, 400, 'troco só sai de dinheiro')
  assert.equal((await k('POST', 'caixa/vender', { ...venda, chave: 'c', pagamentos: [{ forma: 'pix', valor: 100 }] })).status, 400)
  certo(await k('POST', 'caixa/vender', { ...venda, chave: 'd', desconto: 500, pagamentos: [{ forma: 'cartao', valor: 1500 }, { forma: 'cheque', valor: 500 }, { forma: 'dinheiro', valor: 1000 }] }))
  certo(await k('POST', 'caixa/gaveta', { tipo: 'sangria', valor: 4000, motivo: 'cofre' })); certo(await k('POST', 'caixa/gaveta', { tipo: 'suprimento', valor: 1000 }))
  const cx = certo(await k('GET', 'caixa')); assert.equal(cx.vendas.length, 1); assert.equal(JSON.stringify(cx).includes('esperado'), false); assert.equal(JSON.stringify(cx).includes('fundo'), false)
  assert.equal(cx.produtos[0].estoque, 6); assert.equal(cx.produtos[0].materiais, undefined)

  // Outro operador não mexe no turno da Bia.
  certo(await k('POST', 'balcao/trocar', {})); certo(await k('POST', 'balcao/pin', { operador_id: op2.id, pin: '1111' })); assert.equal((await k('POST', 'caixa/fechar', { contado: {} })).status, 409)
  certo(await k('POST', 'balcao/trocar', {})); certo(await k('POST', 'balcao/pin', { operador_id: op.id, pin: '4821' }))
  const fim = certo(await k('POST', 'caixa/fechar', { contado: { dinheiro: 10900, cartao: 1500, cheque: 500 } })); assert.deepEqual(Object.keys(fim), ['status', 'ok'], 'o fechamento não conta a diferença ao operador')
  assert.equal((await k('POST', 'balcao/sair', { senha: 'errada' })).status, 403); certo(await k('POST', 'balcao/sair', { senha: 'senha-de-teste' }))

  const [tu] = certo(await k('GET', 'turnos')); assert.equal(tu.operador, 'Bia')
  assert.deepEqual(tu.esperado, { pix: 0, cartao: 1500, dinheiro: 10000 + 3000 + 500 - 4000 + 1000, cheque: 500 }); assert.equal(tu.contado.dinheiro, 10900)
  assert.equal(certo(await k('GET', 'financas')).resumo.recebido, 5500)
  certo(await k('POST', 'vendas/1/cancelar', {})); assert.equal((await k('POST', 'vendas/1/cancelar', {})).status, 409)
  assert.equal(certo(await k('GET', 'financas')).resumo.recebido, 2500); assert.equal(certo(await k('GET', 'projetos'))[0].estoque, 8)
  assert.ok(token)
})

test('PIN trava depois de cinco erros', async (t) => {
  const { k } = await montar(t); const op = await k('POST', 'operadores', { nome: 'Bia', pin: '4821' }); await k('POST', 'balcao/ligar', {})
  for (let i = 0; i < 5; i++) assert.equal((await k('POST', 'balcao/pin', { operador_id: op.id, pin: '9999' })).status, 403)
  assert.equal((await k('POST', 'balcao/pin', { operador_id: op.id, pin: '4821' })).status, 429)
})

test('rolos, balança, insumos, perdas, canais e preço', async (t) => {
  const { k } = await montar(t); await k('PUT', 'ajustes', { kwh: 100, desgaste_hora: 200, watts: 100, margem: 100 })
  const f = certo(await k('POST', 'filamentos', { material: 'PLA', cor: 'Preto', hex: '#000000', preco_rolo: 10000, fechados: 2, tara: 200, lote: 'L1' }))
  let r = certo(await k('GET', `filamentos/${f.id}/rolos`)); assert.equal(r.length, 2); assert.equal(r[0].lote, 'L1'); assert.equal(r[0].tara, 200)
  certo(await k('POST', `rolos/${r[1].id}/abrir`, {})); assert.equal(certo(await k('POST', `rolos/${r[1].id}/pesar`, { bruto: 950, tara: 200 })).liquido, 750)
  assert.equal((await k('POST', `rolos/${r[1].id}/pesar`, { bruto: 100, tara: 200 })).status, 400)
  let x = certo(await k('GET', 'filamentos'))[0]; assert.equal(x.total_g, 1750); assert.equal(x.fechados, 1)
  // Falha: 50 g = R$ 5; 60 min = R$ 0,10 de luz + R$ 2 de desgaste
  assert.equal(certo(await k('POST', 'ocorrencias', { tipo: 'Espaguete', filamento_id: f.id, carretel_id: r[1].id, gramas: 50, minutos: 60 })).custo, 710)
  assert.equal(certo(await k('GET', `filamentos/${f.id}/rolos`)).find((c) => c.id === r[1].id).restante, 700)
  const ins = certo(await k('POST', 'insumos', { nome: 'Verniz', unidade: 'ml', quantidade: 500, valor: 5000, comprado: true, minimo: 495 }))
  const base = { minutos: 60, materiais: [{ filamento_id: f.id, gramas: 100 }], insumos: [{ insumo_id: ins.id, quantidade: 10 }] }
  const canais = certo(await k('GET', 'canais')); certo(await k('PUT', `canais/${canais[0].id}`, { nome: 'Shopee', percentual: 20, fixo: 400 }))
  const conta = certo(await k('POST', 'projetos/calcular', base)); assert.equal(conta.custo.total, 1000 + 10 + 200 + 100); assert.equal(conta.sugerido, 2650)
  const sh = conta.canais.find((c) => c.nome === 'Shopee'); assert.ok(sh.venda - sh.taxa >= 2620 && sh.venda - sh.taxa < 2700, 'o preço no canal cobre a taxa'); assert.equal(sh.sobra, sh.venda - sh.taxa - 1310)

  const pr = certo(await k('POST', 'projetos', { nome: 'Vaso verde', preco: 5000, ...base }))
  certo(await k('POST', `projetos/${pr.id}/produzir`, { quantidade: 2 })); assert.equal(certo(await k('GET', 'insumos'))[0].quantidade, 480); assert.equal(certo(await k('GET', 'insumos'))[0].baixo, true)
  const imp = certo(await k('POST', 'pedidos/importar', { canal_id: canais[0].id, pagos: true, linhas: [{ externo: 'A1', cliente: 'Rui', nome: 'Vaso Verde grande', quantidade: 2, preco: 5000 }, { externo: 'A1', nome: 'Coisa', quantidade: 1, preco: 1000 }, { externo: 'A2', nome: 'Vaso verde', preco: 5000, rastreio: 'BR1' }] }))
  assert.deepEqual([imp.criados, imp.semProjeto], [2, 1]); assert.equal(certo(await k('POST', 'pedidos/importar', { canal_id: canais[0].id, linhas: [{ externo: 'A1', nome: 'x', preco: 1 }] })).repetidos, 1)
  const p1 = certo(await k('GET', 'pedidos')).find((p) => p.externo === 'A1'); assert.equal(p1.taxa, 2600); assert.equal(p1.falta, 0)
  const m = certo(await k('GET', 'financas')).resumo; assert.equal(m.taxas, 2600 + 1400); assert.equal(m.producao, 2620); assert.equal(m.perdas, 710); assert.equal(m.lucro, 16000 - 4000 - 2620 - 710)
  // Pedido atendido com peça pronta não gasta filamento de novo.
  const antes = certo(await k('GET', 'filamentos'))[0].total_g; const pe = certo(await k('POST', 'pedidos', { cliente: 'Zé', do_estoque: true, itens: [{ projeto_id: pr.id, nome: 'Vaso', quantidade: 1, preco: 5000, minutos: 60, materiais: base.materiais }] })); certo(await k('POST', `pedidos/${pe.id}/estado`, { estado: 'pronto' }))
  x = certo(await k('GET', 'filamentos'))[0]; assert.equal(x.total_g, antes); assert.equal(certo(await k('GET', 'projetos'))[0].estoque, 1)
})

test('investimentos, sócios e PDFs', async (t) => {
  const { k } = await montar(t); const d = new Date(); const passado = new Date(d.getFullYear(), d.getMonth() - 1, 10); const mes = `${passado.getFullYear()}-${String(passado.getMonth() + 1).padStart(2, '0')}`
  const inv = certo(await k('POST', 'investimentos', { nome: 'Impressora nova', valor: 100000, parcelas: 3, primeira: '2026-01-31' })); const [i] = certo(await k('GET', 'investimentos'))
  assert.deepEqual(i.parcelas.map((p) => [p.valor, p.vence]), [[33334, '2026-01-31'], [33333, '2026-02-28'], [33333, '2026-03-31']])
  certo(await k('POST', `parcelas/${i.parcelas[0].id}/pagar`, {})); assert.equal((await k('DELETE', `investimentos/${inv.id}`)).status, 409); assert.equal(certo(await k('GET', 'financas')).resumo.investimentos, 33334); assert.equal(certo(await k('GET', 'financas')).resumo.lucro, 0)
  certo(await k('POST', 'socios', { nome: 'Ana', percentual: 60 })); assert.equal((await k('POST', 'socios', { nome: 'Bia', percentual: 50 })).status, 400); certo(await k('POST', 'socios', { nome: 'Bia', percentual: 40 }))
  certo(await k('POST', 'financas', { tipo: 'receita', descricao: 'Venda (balcão) “ok”', valor: 10001, dia: `${mes}-10` }))
  assert.equal((await k('POST', 'socios/fechar', { mes: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` })).status, 409)
  certo(await k('POST', 'socios/fechar', { mes })); assert.equal((await k('POST', 'socios/fechar', { mes })).status, 409)
  const s = certo(await k('GET', `socios?mes=${mes}`)); assert.deepEqual(s.partes.map((p) => p.valor), [6000, 4000]); certo(await k('POST', `acertos/${s.partes[0].id}/pagar`, {})); assert.equal((await k('POST', `acertos/${s.partes[0].id}/pagar`, {})).status, 409)
  const pdf = Buffer.from(certo(await k('GET', `relatorio/pdf?mes=${mes}`)).base64, 'base64').toString('latin1'); assert.ok(pdf.startsWith('%PDF-1.4') && pdf.endsWith('%%EOF')); assert.match(pdf, /R\$ 100,01/); assert.match(pdf, /Venda \\\(balc\xe3o\\\) \x93ok\x94/)
  // Cada objeto precisa estar exatamente onde a tabela do PDF diz.
  for (const [n, pos] of [...pdf.matchAll(/^(\d{10}) 00000 n/gm)].entries()) assert.ok(pdf.slice(Number(pos[1])).startsWith(`${n + 1} 0 obj`))
  const o = certo(await k('POST', 'pedidos', { cliente: 'Zé', estado: 'orcamento', validade: '2030-01-01', itens: [{ nome: 'Troféu', quantidade: 2, preco: 5000 }] })); assert.equal((await k('POST', `pedidos/${o.id}/pagamento`, { valor: 100 })).status, 409); assert.match(Buffer.from(certo(await k('GET', `pedidos/${o.id}/pdf`)).base64, 'base64').toString('latin1'), /Proposta comercial/)
})

test('lê fatiamentos de quatro programas e planilhas', () => {
  const b = lerGcode('; BambuStudio 02.09\n; model printing time: 16m 22s; total estimated time: 1h 2m 39s\n; total filament weight [g] : 3.63,2\n; filament: 1,3\n; filament_colour = #00AE42;#111111;#FFFFFF\n; filament_type = PLA;PETG;PLA\n')
  assert.deepEqual(b.placas[0], { minutos: 63, objetos: [], filamentos: [{ tipo: 'PLA', cor: '#00ae42', gramas: 3.63 }, { tipo: 'PLA', cor: '#ffffff', gramas: 2 }] })
  const p = lerGcode('; generated by PrusaSlicer 2.8\n; filament used [g] = 12.50, 0.00\n; estimated printing time (normal mode) = 1d 1h 0m 5s\n; filament_type = PETG;PLA\n; extruder_colour = #FF0000;""\n'); assert.equal(p.programa, 'PrusaSlicer'); assert.equal(p.placas[0].minutos, 1501); assert.deepEqual(p.placas[0].filamentos, [{ tipo: 'PETG', cor: '#ff0000', gramas: 12.5 }])
  const c = lerGcode(';FLAVOR:Marlin\n;TIME:600\n;Filament used: 1m\n;Generated with Cura_SteamEngine\n'); assert.equal(c.estimado, true); assert.equal(c.placas[0].minutos, 10); assert.ok(Math.abs(c.placas[0].filamentos[0].gramas - 2.98) < 0.02)
  assert.equal(lerGcode('G1 X0'), null); assert.equal(nomeLimpo('C:/x/Vaso_grande.gcode.3mf'), 'Vaso grande')
  const m = ler3mf(zip({ 'Metadata/slice_info.config': '<config><plate><metadata key="index" value="1"/><metadata key="prediction" value="1359"/><object name="Cubo &amp; cia.stl"/><filament id="1" type="PLA" color="#00AE42" used_m="1" used_g="3.63"/></plate></config>' })); assert.equal(m.placas[0].minutos, 23); assert.deepEqual(m.placas[0].objetos, ['Cubo & cia.stl']); assert.equal(ler3mf(zip({ 'a.txt': 'x' })), null)
  const csv = lerPlanilha(Buffer.from('\ufeffRelatório de vendas\nNº do pedido;Nome do Produto;Quantidade;Preço acordado\n77;"Vaso; azul";2;R$ 10,50\n')); assert.deepEqual(csv.linhas, [['77', 'Vaso; azul', '2', 'R$ 10,50']]); assert.equal(csv.mapa.nome, 1); assert.equal(csv.mapa.externo, 0)
  const x = lerPlanilha(zip({ 'xl/sharedStrings.xml': '<sst><si><t>ID do pedido</t></si><si><t>Nome do Produto</t></si><si><t>Vaso &amp; prato</t></si></sst>', 'xl/worksheets/sheet1.xml': '<sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row><row r="2"><c r="A2"><v>55</v></c><c r="C2" t="s"><v>2</v></c></row></sheetData>' })); assert.deepEqual(x.linhas, [['55', '', 'Vaso & prato']])
})

test('o site público só mostra o site', async (t) => {
  const { k, anonimo, s } = await montar(t); const url = `http://127.0.0.1:${s.portaSite}`; const ver = (c, o) => fetch(url + c, { redirect: 'manual', ...o })
  assert.equal((await ver('/')).status, 503); assert.equal((await anonimo('GET', 'site')).status, 401)
  const pr = certo(await k('POST', 'projetos', { nome: 'Vaso <b>', preco: 5000, publicado: true })); await k('POST', 'projetos', { nome: 'Segredo', preco: 1, publicado: false })
  const { rascunho } = certo(await k('GET', 'site')); const it = rascunho.paginas[0].secoes[0].itens
  it.push({ id: 'x"><script>', tipo: 'texto', texto: '<script>alert(1)</script>', x: '1;}', y: 0, w: 10, h: 10, cor: 'red;background:url(//mal)' }, { id: 'm', tipo: 'botao', texto: 'mal', x: 0, y: 0, w: 9, h: 9, link: { tipo: 'url', valor: 'javascript:alert(1)' } })
  certo(await k('POST', 'site/publicar', { site: rascunho })); const h = await (await ver('/')).text()
  assert.ok(h.includes('Oficina') && h.includes('Vaso &lt;b&gt;')); for (const n of ['<script', 'Segredo', '//mal', 'href="javascript']) assert.equal(h.includes(n), false, n)
  assert.match((await ver('/')).headers.get('content-security-policy'), /default-src 'none'/)
  for (const c of ['/api/estado', '/api/pedidos', '/index.html', '/nada', '/fotos/..%2fcamada.db', '/fotos/camada.db', '/fontes/..%5cindex.html']) assert.equal((await ver(c)).status, 404, c)
  assert.equal((await ver('/busca')).status, 200); assert.equal((await ver(`/produto/${pr.id}`)).status, 200); assert.equal((await ver('/produto/2')).status, 404)
  const manda = (c, d, ip) => ver(c, { method: 'POST', body: new URLSearchParams(d), headers: { 'cf-connecting-ip': ip || '1.1.1.1' } })
  assert.equal((await manda('/pedido', { projeto_id: pr.id, quantidade: 3, nome: 'Rui', contato: '11', preco: 1 })).status, 303); assert.equal((await manda('/orcamento', { nome: 'Robô', contato: 'x', recado: 'x', site: 'spam' })).status, 200); assert.equal((await manda('/orcamento', { nome: 'Lia', contato: '22', recado: 'Um troféu' })).status, 303)
  const ped = certo(await k('GET', 'pedidos')); assert.deepEqual(ped.map((p) => [p.cliente, p.total, p.estado]), [['Lia', 0, 'novo'], ['Rui', 15000, 'novo']])
  for (let i = 0; i < 8; i++) await manda('/orcamento', { nome: 'L', contato: '2', recado: 'x' }); assert.equal((await manda('/orcamento', { nome: 'L', contato: '2', recado: 'x' })).status, 429); assert.equal((await manda('/orcamento', { nome: 'L', contato: '2', recado: 'x' }, '2.2.2.2')).status, 303)
  const dup = structuredClone(rascunho); dup.paginas[2].caminho = dup.paginas[1].caminho; assert.equal((await k('POST', 'site/publicar', { site: dup })).status, 400)
  assert.equal((await k('PUT', 'site/tunel', { modo: 'fixo', ligado: true, chave: 'abc', dominio: 'x.com' })).status, 400); certo(await k('PUT', 'site/tunel', { modo: 'fixo', ligado: false, chave: `cloudflared service install eyJ${'a'.repeat(60)}`, dominio: 'https://loja.com.br/' })); const sit = certo(await k('GET', 'site/situacao')); assert.equal(sit.dominio, 'https://loja.com.br'); assert.equal(sit.tem_chave, true); assert.equal(JSON.stringify(sit).includes('eyJ'), false)
  assert.equal((await k('POST', 'site/vetor', { svg: '<svg onload="x()"></svg>' })).status, 400); certo(await k('POST', 'site/vetor', { svg: '<svg xmlns="http://www.w3.org/2000/svg"/>' }))
})

test('só o gestor envia arquivos, e o caminho nunca vem de fora', async (t) => {
  const { k, anonimo, pasta } = await montar(t); assert.equal((await anonimo('POST', 'bambu/arquivo?nome=a.gcode', Buffer.from('x'))).status, 403)
  const r = certo(await k('POST', 'bambu/arquivo?nome=Vaso.gcode', Buffer.from('; BambuStudio\n; total estimated time: 10m 0s\n; total filament weight [g] : 5\n; filament: 1\n; filament_type = PLA\n; filament_colour = #000000\n'))); assert.ok(r.id)
  assert.equal(certo(await k('GET', 'fatias'))[0].placas[0].minutos, 10); assert.equal((await k('POST', 'bambu/arquivo?nome=a.exe', Buffer.from('x'))).status, 400); assert.equal((await k('POST', 'planilha', { envio: 'C:/Windows/win.ini' })).status, 400)
  certo(await k('DELETE', `fatias/${r.id}`)); assert.equal((await k('GET', 'fatias')).length, 0); await new Promise((ok) => setTimeout(ok, 200)); assert.equal(fs.readdirSync(path.join(pasta, 'bambu')).filter((n) => n.endsWith('.envio')).length, 0)
})

test('banco da versão 1.0 é atualizado sem perder nada', async (t) => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'camada-')); t.after(() => fs.rmSync(pasta, { recursive: true, force: true })); const o = { pasta, porta: 0, portaSite: 0, vigiar: false }
  await (await iniciarServidor(o)).parar(); const arq = path.join(pasta, 'camada.db'); let d = new DatabaseSync(arq)
  d.exec("INSERT INTO usuarios (nome,usuario,senha,papel,criado) VALUES ('D','d','a:b','dono','x'); INSERT INTO filamentos (material,cor,hex,peso_rolo,preco_rolo,fechados,aberto_g,criado) VALUES ('PLA','Azul','#0000ff',1000,9000,3,250,'x'); DROP TABLE carreteis; DROP TABLE canais; PRAGMA user_version=0"); d.close()
  // canais é referenciada por pedidos: recriar tudo precisa funcionar com a tabela ausente.
  await (await iniciarServidor(o)).parar(); await (await iniciarServidor(o)).parar(); d = new DatabaseSync(arq)
  assert.deepEqual(d.prepare('SELECT estado, restante FROM carreteis ORDER BY id').all().map((x) => ({ ...x })), [{ estado: 'aberto', restante: 250 }, ...Array(3).fill({ estado: 'fechado', restante: 1000 })]); const f = d.prepare('SELECT fechados, aberto_g FROM filamentos').get(); assert.equal(f.fechados, 3); assert.equal(f.aberto_g, 250); d.close()
  assert.equal(fs.readdirSync(path.join(pasta, 'copias')).filter((n) => n.startsWith('antes-da-versao')).length, 1)
})
