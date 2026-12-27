// Rolos na balança, insumos, perdas, canais de venda, investimentos, sócios e relatório do mês.
import { agora, hoje } from './banco.js'
import { Erro } from './seguranca.js'

export function rotasGestao({ rota, db, neg, texto, exigido, centavos, numero, dia, achar, clientes }) {
  // ---------- rolos ----------
  rota('GET', 'filamentos/:id/rolos', 'equipe', ({ p }) => db.todos("SELECT * FROM carreteis WHERE filamento_id=? AND estado<>'vazio' ORDER BY estado='fechado', id LIMIT 300", Number(p.id)))
  rota('PUT', 'rolos/:id', 'equipe', ({ p, corpo }) => db.mudar('carreteis', achar('carreteis', p.id).id, { lote: texto(corpo.lote, 60), tara: numero(corpo.tara, 'peso do carretel vazio', { max: 5000 }), notas: texto(corpo.notas, 300) }))
  rota('POST', 'rolos/:id/pesar', 'equipe', ({ p, corpo }) => db.transacao(() => ({ liquido: neg.pesar(achar('carreteis', p.id).id, numero(corpo.bruto, 'peso na balança', { max: 30000 }), numero(corpo.tara, 'peso do carretel vazio', { max: 5000 })) })))
  rota('POST', 'rolos/:id/abrir', 'equipe', ({ p }) => db.transacao(() => { const c = achar('carreteis', p.id); neg.abrirRolo(c.filamento_id, c.id) }))

  // ---------- insumos ----------
  const dono = (s) => s.papel === 'dono'
  const esconder = (s, i) => { if (!dono(s)) delete i.custo_un; return i }
  rota('GET', 'insumos', 'equipe', ({ sessao }) => db.todos('SELECT * FROM insumos WHERE arquivado=0 ORDER BY nome').map((i) => esconder(sessao, { ...i, baixo: i.quantidade < i.minimo })))
  const ler = (c) => ({ nome: exigido(c.nome, 'nome', 80), minimo: numero(c.minimo, 'aviso de estoque'), notas: texto(c.notas, 500) })
  rota('POST', 'insumos', 'equipe', ({ corpo, sessao }) => db.transacao(() => {
    if (!['un', 'ml', 'g', 'cm'].includes(corpo.unidade)) throw new Erro(400, 'Escolha a unidade.')
    const id = db.inserir('insumos', { ...ler(corpo), unidade: corpo.unidade, criado: agora() })
    const q = numero(corpo.quantidade, 'quantidade'); if (q > 0) neg.comprarInsumo(id, q, dono(sessao) ? centavos(corpo.valor, 'valor pago') : 0, !!corpo.comprado && dono(sessao))
    return { id }
  }))
  rota('PUT', 'insumos/:id', 'equipe', ({ p, corpo }) => db.mudar('insumos', achar('insumos', p.id).id, ler(corpo)))
  rota('POST', 'insumos/:id/entrada', 'equipe', ({ p, corpo, sessao }) => db.transacao(() => {
    const i = achar('insumos', p.id); const q = numero(corpo.quantidade, 'quantidade', { min: 0.001 })
    neg.comprarInsumo(i.id, q, dono(sessao) ? centavos(corpo.valor, 'valor pago') : Math.round(q * i.custo_un), dono(sessao))
  }))
  rota('POST', 'insumos/:id/uso', 'equipe', ({ p, corpo }) => db.transacao(() => {
    const i = achar('insumos', p.id); const custo = neg.gastarInsumo(i.id, numero(corpo.quantidade, 'quantidade', { min: 0.001 }), texto(corpo.motivo, 120) || 'Uso avulso')
    if (custo > 0) neg.lancar({ tipo: 'producao', categoria: 'Insumo usado', descricao: `${i.nome}${corpo.motivo ? `, ${texto(corpo.motivo, 120)}` : ''}`, valor: custo })
  }))
  rota('GET', 'insumos/:id/historico', 'equipe', ({ p, sessao }) => db.todos('SELECT * FROM insumo_movimentos WHERE insumo_id=? ORDER BY id DESC LIMIT 60', Number(p.id)).map((m) => { if (!dono(sessao)) delete m.custo; return m }))
  rota('DELETE', 'insumos/:id', 'equipe', ({ p }) => {
    const i = achar('insumos', p.id)
    const uso = db.todos('SELECT nome, insumos FROM projetos WHERE arquivado=0').find((x) => JSON.parse(x.insumos).some((m) => m.insumo_id === i.id))
    if (uso) throw new Erro(409, `O projeto ${uso.nome} usa este insumo. Tire de lá antes.`)
    db.mudar('insumos', i.id, { arquivado: 1 })
  })

  // ---------- diário de perdas ----------
  rota('GET', 'ocorrencias', 'equipe', ({ sessao }) => db.todos(`SELECT o.*, f.material, f.cor, f.hex, i.nome impressora FROM ocorrencias o LEFT JOIN filamentos f ON f.id=o.filamento_id LEFT JOIN impressoras i ON i.id=o.impressora_id ORDER BY o.id DESC LIMIT 200`)
    .map((o) => { if (!dono(sessao)) delete o.custo; return o }))
  rota('POST', 'ocorrencias', 'equipe', ({ corpo, sessao }) => {
    const gramas = numero(corpo.gramas, 'gramas', { max: 50000 }); const minutos = numero(corpo.minutos, 'tempo', { max: 1e5, inteiro: true })
    if (gramas > 0 && !corpo.filamento_id) throw new Erro(400, 'Escolha o filamento que foi perdido.')
    if (!gramas && !minutos) throw new Erro(400, 'Informe as gramas perdidas ou o tempo que a impressora rodou.')
    const r = neg.ocorrer({ tipo: exigido(corpo.tipo, 'o que aconteceu', 60), gramas, minutos, notas: texto(corpo.notas, 300), filamento_id: corpo.filamento_id ? achar('filamentos', corpo.filamento_id).id : null, carretel_id: Number(corpo.carretel_id) || null, impressora_id: corpo.impressora_id ? achar('impressoras', corpo.impressora_id).id : null })
    return dono(sessao) ? r : {}
  })

  // ---------- canais de venda ----------
  rota('GET', 'canais', 'equipe', ({ sessao }) => db.todos('SELECT * FROM canais WHERE arquivado=0 ORDER BY id').map((c) => (dono(sessao) ? c : { id: c.id, nome: c.nome })))
  const canal = (c) => ({ nome: exigido(c.nome, 'nome', 60), percentual: numero(c.percentual, 'comissão', { max: 90 }), fixo: centavos(c.fixo, 'taxa fixa'), conferido: 1 })
  rota('POST', 'canais', 'dono', ({ corpo }) => ({ id: db.inserir('canais', canal(corpo)) }))
  rota('PUT', 'canais/:id', 'dono', ({ corpo, p }) => db.mudar('canais', achar('canais', p.id).id, canal(corpo)))
  rota('DELETE', 'canais/:id', 'dono', ({ p }) => db.mudar('canais', achar('canais', p.id).id, { arquivado: 1 }))

  rota('POST', 'pedidos/importar', 'dono', ({ corpo }) => db.transacao(() => {
    const c = achar('canais', corpo.canal_id); const grupos = new Map(); const linhas = (Array.isArray(corpo.linhas) ? corpo.linhas : []).slice(0, 3000)
    for (const l of linhas) { const k = exigido(l.externo, 'número do pedido em todas as linhas', 80); grupos.set(k, [...(grupos.get(k) || []), l]) }
    const projetos = db.todos('SELECT * FROM projetos WHERE arquivado=0'); let criados = 0; let repetidos = 0; let semProjeto = 0
    for (const [externo, ls] of grupos) {
      if (db.um('SELECT 1 FROM pedidos WHERE canal_id=? AND externo=?', c.id, externo)) { repetidos++; continue }
      const rastreio = texto(ls.find((l) => l.rastreio)?.rastreio, 60)
      const comprador = texto(ls[0].cliente, 80); const id = db.inserir('pedidos', { cliente_id: comprador ? clientes.ligar(comprador, '').id : null, cliente: comprador || c.nome, estado: 'aceito', canal_id: c.id, taxa_pct: c.percentual, taxa_fixo: c.fixo, envio: 1, rastreio, externo, criado: agora(), atualizado: agora() })
      let total = 0
      for (const l of ls) {
        const nome = exigido(l.nome, 'nome do produto em todas as linhas', 120); const n = nome.toLowerCase()
        const pr = projetos.find((x) => x.nome.toLowerCase() === n) || projetos.find((x) => x.nome.length > 3 && n.includes(x.nome.toLowerCase())); if (!pr) semProjeto++
        const quantidade = numero(l.quantidade || 1, 'quantidade', { min: 1, max: 5000, inteiro: true }); const preco = centavos(l.preco, 'preço'); total += quantidade * preco
        db.inserir('itens', { pedido_id: id, projeto_id: pr?.id ?? null, nome, quantidade, preco, minutos: pr?.minutos || 0, materiais: pr?.materiais || '[]', insumos: pr?.insumos || '[]' })
      }
      if (corpo.pagos && total > 0) neg.pagar(db.um('SELECT * FROM pedidos WHERE id=?', id), { valor: total, forma: c.nome })
      criados++
    }
    return { criados, repetidos, semProjeto }
  }))

  // ---------- investimentos ----------
  rota('GET', 'investimentos', 'dono', () => db.todos('SELECT * FROM investimentos ORDER BY id DESC').map((i) => ({ ...i, parcelas: db.todos('SELECT * FROM parcelas WHERE investimento_id=? ORDER BY numero', i.id) })))
  rota('POST', 'investimentos', 'dono', ({ corpo }) => db.transacao(() => {
    const valor = centavos(corpo.valor, 'valor', { min: 1 }); const n = numero(corpo.parcelas || 1, 'parcelas', { min: 1, max: 120, inteiro: true }); const primeira = dia(corpo.primeira) || hoje()
    const id = db.inserir('investimentos', { nome: exigido(corpo.nome, 'o que foi comprado', 120), valor, notas: texto(corpo.notas, 500), criado: agora() })
    const [a, m, d] = primeira.split('-').map(Number); const base = Math.floor(valor / n)
    for (let i = 0; i < n; i++) {
      // Dia 31 em mês curto cai no último dia do mês. Os centavos que sobram vão na primeira.
      const ultimo = new Date(a, m + i, 0).getDate()
      db.inserir('parcelas', { investimento_id: id, numero: i + 1, valor: base + (i === 0 ? valor - base * n : 0), vence: hoje(new Date(a, m - 1 + i, Math.min(d, ultimo))) })
    }
    return { id }
  }))
  rota('POST', 'parcelas/:id/pagar', 'dono', ({ p, corpo }) => db.transacao(() => {
    const x = achar('parcelas', p.id); if (x.pago_em) throw new Erro(409, 'Essa parcela já está paga.')
    const i = achar('investimentos', x.investimento_id); const total = db.um('SELECT COUNT(*) n FROM parcelas WHERE investimento_id=?', i.id).n; const quando = dia(corpo.dia) || hoje()
    const lancamento_id = neg.lancar({ tipo: 'investimento', categoria: 'Equipamento', descricao: `${i.nome}, parcela ${x.numero} de ${total}`, valor: x.valor, dia: quando })
    db.mudar('parcelas', x.id, { pago_em: quando, lancamento_id })
  }))
  rota('POST', 'parcelas/:id/desfazer', 'dono', ({ p }) => db.transacao(() => {
    const x = achar('parcelas', p.id); if (x.lancamento_id) db.rodar('DELETE FROM lancamentos WHERE id=?', x.lancamento_id)
    db.mudar('parcelas', x.id, { pago_em: null, lancamento_id: null })
  }))
  rota('DELETE', 'investimentos/:id', 'dono', ({ p }) => {
    const i = achar('investimentos', p.id)
    if (db.um('SELECT 1 FROM parcelas WHERE investimento_id=? AND pago_em IS NOT NULL', i.id)) throw new Erro(409, 'Esse investimento já tem parcela paga. Desfaça os pagamentos antes.')
    db.rodar('DELETE FROM investimentos WHERE id=?', i.id)
  })

  // ---------- sócios ----------
  const fechavel = (mes) => { if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes || '')) throw new Erro(400, 'Escolha o mês.'); return mes }
  rota('GET', 'socios', 'dono', ({ busca }) => {
    const mes = fechavel(busca.get('mes')); const { lucro } = neg.resumoMes(mes); const socios = db.todos('SELECT * FROM socios WHERE ativo=1 ORDER BY id')
    const fechados = db.todos('SELECT a.*, s.nome FROM acertos a JOIN socios s ON s.id=a.socio_id WHERE mes=? ORDER BY s.id', mes)
    return { mes, lucro, socios, fechado: fechados.length > 0, terminou: mes < hoje().slice(0, 7), partes: fechados.length ? fechados : socios.map((s) => ({ socio_id: s.id, nome: s.nome, percentual: s.percentual, valor: Math.max(0, Math.floor((lucro * s.percentual) / 100)) })) }
  })
  function socio(c, id = 0) {
    const percentual = numero(c.percentual, 'porcentagem', { min: 0.01, max: 100 })
    if (db.um('SELECT COALESCE(SUM(percentual),0) p FROM socios WHERE ativo=1 AND id<>?', id).p + percentual > 100.0001) throw new Erro(400, 'A soma das partes passa de 100%.')
    return { nome: exigido(c.nome, 'nome', 80), percentual }
  }
  rota('POST', 'socios', 'dono', ({ corpo }) => ({ id: db.inserir('socios', socio(corpo)) }))
  rota('PUT', 'socios/:id', 'dono', ({ corpo, p }) => { const s = achar('socios', p.id); db.mudar('socios', s.id, socio(corpo, s.id)) })
  rota('DELETE', 'socios/:id', 'dono', ({ p }) => db.mudar('socios', achar('socios', p.id).id, { ativo: 0 }))
  rota('POST', 'socios/fechar', 'dono', ({ corpo }) => db.transacao(() => {
    const mes = fechavel(corpo.mes); const { lucro } = neg.resumoMes(mes)
    if (mes >= hoje().slice(0, 7)) throw new Erro(409, 'Espere o mês terminar para dividir o lucro.')
    if (db.um('SELECT 1 FROM acertos WHERE mes=?', mes)) throw new Erro(409, 'Esse mês já foi dividido.')
    if (lucro <= 0) throw new Erro(409, 'Esse mês não teve lucro para dividir.')
    for (const s of db.todos('SELECT * FROM socios WHERE ativo=1')) db.inserir('acertos', { mes, socio_id: s.id, percentual: s.percentual, lucro, valor: Math.floor((lucro * s.percentual) / 100) })
  }))
  rota('POST', 'acertos/:id/pagar', 'dono', ({ p }) => db.transacao(() => {
    const a = achar('acertos', p.id); if (a.pago_em) throw new Erro(409, 'Essa parte já foi paga.')
    db.mudar('acertos', a.id, { pago_em: hoje() })
    if (a.valor > 0) neg.lancar({ tipo: 'retirada', categoria: 'Divisão de lucro', descricao: `${achar('socios', a.socio_id).nome}, referente a ${a.mes}`, valor: a.valor, acerto_id: a.id })
  }))

  // ---------- relatório ----------
  return function dadosRelatorio(qual) {
    const mes = fechavel(qual); const [a, m] = mes.split('-').map(Number); const antes = hoje(new Date(a, m - 2, 1)).slice(0, 7); const j = neg.ajustes()
    return {
      empresa: { nome: j.empresa, documento: j.documento, whatsapp: j.whatsapp, email: j.email, endereco: j.endereco, logo: j.logo },
      resumo: neg.resumoMes(mes), anterior: neg.resumoMes(antes),
      categorias: db.todos('SELECT tipo, categoria, SUM(valor) valor, COUNT(*) n FROM lancamentos WHERE substr(dia,1,7)=? GROUP BY tipo, categoria ORDER BY tipo, valor DESC', mes),
      lancamentos: db.todos('SELECT dia, tipo, categoria, descricao, valor FROM lancamentos WHERE substr(dia,1,7)=? ORDER BY dia, id', mes),
      estoque: neg.filamentosComUso(true).reduce((s, f) => s + f.valor, 0) + Math.round(db.um('SELECT COALESCE(SUM(quantidade*custo_un),0) v FROM insumos WHERE arquivado=0').v),
      perdas: db.todos('SELECT tipo, COUNT(*) n, SUM(gramas) gramas, SUM(custo) custo FROM ocorrencias WHERE substr(dia,1,7)=? GROUP BY tipo ORDER BY custo DESC', mes),
      acertos: db.todos('SELECT s.nome, a.percentual, a.valor, a.pago_em FROM acertos a JOIN socios s ON s.id=a.socio_id WHERE a.mes=?', mes),
    }
  }
}
