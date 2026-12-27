// Frente de caixa: operadores com PIN, turno cego, gaveta e vendas.
import { agora, hoje } from './banco.js'
import { Erro, criarFreio, conferirSenha, embaralharSenha } from './seguranca.js'

export const FORMAS = { pix: 'Pix', cartao: 'Cartão', dinheiro: 'Dinheiro', cheque: 'Cheque' }

export function rotasLoja({ rota, db, seg, neg, texto, exigido, centavos, numero, achar }) {
  const freioPin = criarFreio(5, 5 * 60e3)
  const aberto = () => db.um('SELECT * FROM turnos WHERE fechado IS NULL')
  const quem = (s) => (s.balcao ? { operador: s.operador_nome, operador_id: s.operador_id } : { operador: s.nome, usuario_id: s.usuario_id })
  const gerente = (s) => !s.balcao
  function meuTurno(s) {
    const t = aberto()
    if (!t) throw new Erro(409, 'Abra o caixa antes de vender.')
    if (s.balcao && t.operador_id !== s.operador_id) throw new Erro(409, `O caixa está aberto por ${t.operador}. Peça para fechar o turno.`)
    return t
  }

  // ---------- operadores ----------
  rota('GET', 'operadores', 'dono', () => db.todos('SELECT id, nome, ativo FROM operadores ORDER BY ativo DESC, nome'))
  const pin = (v) => { if (!/^\d{4,6}$/.test(v || '')) throw new Erro(400, 'O PIN precisa ter de 4 a 6 números.'); return v }
  rota('POST', 'operadores', 'dono', async ({ corpo }) => ({ id: db.inserir('operadores', { nome: exigido(corpo.nome, 'nome', 60), pin: await embaralharSenha(pin(corpo.pin)) }) }))
  rota('PUT', 'operadores/:id', 'dono', async ({ corpo, p }) => {
    const o = achar('operadores', p.id); const d = { nome: exigido(corpo.nome, 'nome', 60), ativo: corpo.ativo ? 1 : 0 }
    if (corpo.pin) d.pin = await embaralharSenha(pin(corpo.pin))
    db.mudar('operadores', o.id, d)
    if (!d.ativo || d.pin) db.rodar('UPDATE sessoes SET operador_id=NULL WHERE operador_id=?', o.id)
  })

  // ---------- modo balcão ----------
  // A própria sessão do gestor é rebaixada no servidor. Não sobra acesso escondido no aparelho.
  rota('POST', 'balcao/ligar', 'dono', ({ sessao }) => {
    if (!db.um('SELECT 1 FROM operadores WHERE ativo=1')) throw new Erro(409, 'Cadastre pelo menos um operador antes.')
    db.rodar('UPDATE sessoes SET balcao=1, operador_id=NULL WHERE id=?', sessao.id)
  })
  rota('GET', 'balcao', 'balcao', ({ sessao }) => ({ operador: sessao.operador_id ? { id: sessao.operador_id, nome: sessao.operador_nome } : null, operadores: db.todos('SELECT id, nome FROM operadores WHERE ativo=1 ORDER BY nome') }))
  rota('POST', 'balcao/pin', 'balcao', async ({ sessao, corpo }) => {
    const id = Number(corpo.operador_id) || 0; const chave = `op|${id}`
    freioPin.checar(chave); freioPin.contar(chave)
    const o = db.um('SELECT * FROM operadores WHERE id=? AND ativo=1', id)
    if (!o || !(await conferirSenha(String(corpo.pin || '').slice(0, 6), o.pin))) throw new Erro(403, 'PIN errado.')
    freioPin.limpar(chave)
    db.rodar('UPDATE sessoes SET operador_id=? WHERE id=? AND balcao=1', o.id, sessao.id)
  })
  rota('POST', 'balcao/trocar', 'balcao', ({ sessao }) => { db.rodar('UPDATE sessoes SET operador_id=NULL WHERE id=?', sessao.id) })
  rota('POST', 'balcao/sair', 'balcao', async ({ sessao, corpo }) => {
    await seg.conferirMinhaSenha(sessao.usuario_id, corpo.senha)
    db.rodar('UPDATE sessoes SET balcao=0, operador_id=NULL WHERE id=?', sessao.id)
  })

  // ---------- caixa ----------
  rota('GET', 'caixa', 'caixa', ({ sessao }) => {
    const t = aberto()
    // O operador nunca recebe quanto deveria ter na gaveta. É isso que faz o turno ser cego.
    return {
      turno: t && { id: t.id, operador: t.operador, aberto: t.aberto, meu: gerente(sessao) || t.operador_id === sessao.operador_id },
      // Só as cores do filamento, para desenhar a peça sem foto. Gramas e custos não vão para o caixa.
      produtos: db.todos('SELECT id, nome, preco, codigo, favorito, foto, estoque, categoria, materiais FROM projetos WHERE arquivado=0 AND preco>0 ORDER BY favorito DESC, nome')
        .map(({ materiais: m, ...p }) => ({ ...p, cores: JSON.parse(m).map((x) => db.um('SELECT hex, cores, efeito FROM filamentos WHERE id=?', x.filamento_id)).filter(Boolean).map((f) => ({ ...f, cores: JSON.parse(f.cores) })) })),
      // O operador vê só a última venda. Com a lista toda daria para somar e adivinhar a gaveta.
      vendas: t ? db.todos('SELECT id, total, pagamentos, cancelada, criado FROM vendas WHERE turno_id=? ORDER BY id DESC LIMIT ?', t.id, gerente(sessao) ? 20 : 1).map((v) => ({ ...v, pagamentos: JSON.parse(v.pagamentos) })) : [],
    }
  })
  rota('POST', 'caixa/favorito', 'caixa', ({ corpo }) => { const pr = achar('projetos', corpo.id); db.mudar('projetos', pr.id, { favorito: pr.favorito ? 0 : 1 }) })
  rota('POST', 'caixa/abrir', 'caixa', ({ sessao, corpo }) => {
    const t = aberto(); if (t) throw new Erro(409, `O caixa já está aberto por ${t.operador}.`)
    return { id: db.inserir('turnos', { ...quem(sessao), fundo: centavos(corpo.fundo, 'dinheiro na gaveta'), aberto: agora() }) }
  })
  rota('POST', 'caixa/gaveta', 'caixa', ({ sessao, corpo }) => {
    const t = meuTurno(sessao)
    if (!['sangria', 'suprimento'].includes(corpo.tipo)) throw new Erro(400, 'Escolha retirar ou colocar dinheiro.')
    db.inserir('gaveta', { turno_id: t.id, tipo: corpo.tipo, valor: centavos(corpo.valor, 'valor', { min: 1 }), motivo: texto(corpo.motivo, 120), operador: quem(sessao).operador, criado: agora() })
  })

  rota('POST', 'caixa/vender', 'caixa', ({ sessao, corpo }) => db.transacao(() => {
    const t = meuTurno(sessao); const chave = exigido(corpo.chave, 'identificação da venda', 60)
    // Clique duplo ou rede ruim não pode virar duas vendas.
    const repetida = db.um('SELECT id, troco, total FROM vendas WHERE chave=?', chave)
    if (repetida) return repetida
    const itens = (Array.isArray(corpo.itens) ? corpo.itens : []).slice(0, 200).map((i) => {
      const quantidade = numero(i.quantidade, 'quantidade', { min: 1, max: 9999, inteiro: true })
      if (!i.projeto_id) return { projeto_id: null, nome: exigido(i.nome, 'nome do item', 80), preco: centavos(i.preco, 'preço', { min: 1 }), quantidade }
      const pr = achar('projetos', i.projeto_id, 'Um produto da venda foi apagado.')
      return { projeto_id: pr.id, nome: pr.nome, preco: pr.preco, quantidade }
    })
    if (!itens.length) throw new Erro(400, 'Coloque pelo menos um item.')
    const bruto = itens.reduce((s, i) => s + i.preco * i.quantidade, 0); const desconto = centavos(corpo.desconto, 'desconto')
    if (desconto > bruto) throw new Erro(400, 'O desconto está maior que a venda.')
    const total = bruto - desconto
    const pagos = (Array.isArray(corpo.pagamentos) ? corpo.pagamentos : []).filter((x) => FORMAS[x.forma]).map((x) => ({ forma: x.forma, valor: centavos(x.valor, FORMAS[x.forma]) })).filter((x) => x.valor > 0)
    const soma = pagos.reduce((s, x) => s + x.valor, 0); const vivo = pagos.filter((x) => x.forma === 'dinheiro').reduce((s, x) => s + x.valor, 0)
    if (soma < total) throw new Erro(400, 'Ainda falta receber uma parte.')
    const troco = soma - total
    if (troco > vivo) throw new Erro(400, 'O troco só pode sair do pagamento em dinheiro. Corrija os valores.')
    // Guarda o que ficou de verdade em cada forma, já sem o troco.
    const liquido = {}
    for (const x of pagos) liquido[x.forma] = (liquido[x.forma] || 0) + x.valor
    if (troco) liquido.dinheiro -= troco
    const id = db.inserir('vendas', { chave, turno_id: t.id, operador: quem(sessao).operador, itens: JSON.stringify(itens), desconto, total, pagamentos: JSON.stringify(liquido), troco, criado: agora() })
    for (const [f, valor] of Object.entries(liquido)) if (valor > 0) neg.lancar({ tipo: 'receita', categoria: `Balcão, ${FORMAS[f]}`, descricao: `Venda ${id} no caixa`, valor, venda_id: id })
    for (const i of itens) if (i.projeto_id) db.rodar('UPDATE projetos SET estoque=estoque-? WHERE id=?', i.quantidade, i.projeto_id)
    return { id, troco, total }
  }))

  function esperado(t) {
    const e = { pix: 0, cartao: 0, dinheiro: t.fundo, cheque: 0 }
    for (const v of db.todos('SELECT pagamentos FROM vendas WHERE turno_id=? AND cancelada=0', t.id)) for (const [f, x] of Object.entries(JSON.parse(v.pagamentos))) e[f] += x
    for (const g of db.todos('SELECT tipo, valor FROM gaveta WHERE turno_id=?', t.id)) e.dinheiro += g.tipo === 'sangria' ? -g.valor : g.valor
    return e
  }
  rota('POST', 'caixa/fechar', 'caixa', ({ sessao, corpo }) => {
    const t = meuTurno(sessao)
    const contado = Object.fromEntries(Object.keys(FORMAS).map((f) => [f, centavos(corpo.contado?.[f], FORMAS[f])]))
    db.mudar('turnos', t.id, { fechado: agora(), contado: JSON.stringify(contado), esperado: JSON.stringify(esperado(t)), notas: texto(corpo.notas, 500) })
  })

  // Só o gestor vê diferença e cancela venda.
  rota('GET', 'turnos', 'dono', () => db.todos('SELECT * FROM turnos ORDER BY id DESC LIMIT 60').map((t) => ({
    ...t, contado: t.contado && JSON.parse(t.contado), esperado: t.esperado ? JSON.parse(t.esperado) : esperado(t), gaveta: db.todos('SELECT tipo, valor, motivo, operador, criado FROM gaveta WHERE turno_id=? ORDER BY id', t.id),
    vendas: db.todos('SELECT * FROM vendas WHERE turno_id=? ORDER BY id DESC', t.id).map((v) => ({ ...v, itens: JSON.parse(v.itens), pagamentos: JSON.parse(v.pagamentos) })),
  })))
  rota('POST', 'vendas/:id/cancelar', 'dono', ({ p }) => db.transacao(() => {
    const v = achar('vendas', p.id, 'Não achei essa venda.')
    if (v.cancelada) throw new Erro(409, 'Essa venda já foi cancelada.')
    db.mudar('vendas', v.id, { cancelada: 1 })
    for (const [f, valor] of Object.entries(JSON.parse(v.pagamentos))) if (valor > 0) neg.lancar({ tipo: 'receita', categoria: `Balcão, ${FORMAS[f]}`, descricao: `Venda ${v.id} cancelada`, valor: -valor, venda_id: v.id, dia: hoje() })
    for (const i of JSON.parse(v.itens)) if (i.projeto_id) db.rodar('UPDATE projetos SET estoque=estoque+? WHERE id=?', i.quantidade, i.projeto_id)
  }))
}
