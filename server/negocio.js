// As contas da empresa: estoque, custo, pedidos, lucro.
import { agora, hoje } from './banco.js'
import { Erro } from './seguranca.js'
import { pixCopiaCola } from '../src/lib/pix.js'

export const AJUSTES_PADRAO = {
  empresa: '', frase: '', whatsapp: '', email: '', instagram: '', tiktok: '', youtube: '', endereco: '', horario: '', pix: '', pix_tipo: '', pix_nome: '', pix_cidade: '', documento: '', logo: '',
  kwh: 95, desgaste_hora: 150, watts: 150, margem: 100, falha_pct: 0, mao_obra_hora: 0, site_ativo: false,
  cor: '#1e66ff', cor_fundo: '#0d0f12', letra: 'inter', icone: '', estudio_pasta: '',
  bambu_pasta: '', bambu_maquina: '', bambu_processo: '',
}
export const ESTADOS = ['orcamento', 'novo', 'aceito', 'imprimindo', 'pronto', 'enviado', 'entregue', 'cancelado']
const gr = (n) => Math.round(n * 1000) / 1000

export function criarNegocio(db) {
  const ajustes = () => {
    const a = { ...AJUSTES_PADRAO }
    for (const l of db.todos('SELECT * FROM ajustes')) if (l.chave in a) a[l.chave] = JSON.parse(l.valor)
    return a
  }
  const porGrama = (f) => (f.peso_rolo > 0 ? f.preco_rolo / f.peso_rolo : 0)
  const totalG = (f) => f.fechados * f.peso_rolo + f.aberto_g
  const filamento = (id) => {
    const f = db.um('SELECT * FROM filamentos WHERE id=?', id)
    if (!f) throw new Erro(404, 'Não achei esse filamento.')
    return f
  }
  const nomeF = (f) => [f.material, f.cor, f.marca].filter(Boolean).join(' ')
  const lancar = (d) => db.inserir('lancamentos', { dia: hoje(), automatico: 1, criado: agora(), ...d })
  const mover = (d) => db.inserir('movimentos', { dia: hoje(), criado: agora(), ...d })

  // ---------- rolos ----------
  // O resumo do filamento é sempre recalculado a partir dos rolos.
  const sincronizar = (id) => db.rodar(`UPDATE filamentos SET fechados=(SELECT COUNT(*) FROM carreteis WHERE filamento_id=?1 AND estado='fechado'),
    aberto_g=(SELECT COALESCE(SUM(restante),0) FROM carreteis WHERE filamento_id=?1 AND estado='aberto') WHERE id=?1`, id)
  const porRolo = (f, estado, restante, n, extra = {}) => {
    for (let i = 0; i < n; i++) db.inserir('carreteis', { filamento_id: f.id, restante, estado, tara: f.tara, criado: agora(), ...(estado === 'aberto' && { aberto_em: agora() }), ...extra })
  }
  function abrirRolo(filamentoId, carretelId) {
    const c = carretelId ? db.um("SELECT * FROM carreteis WHERE id=? AND filamento_id=? AND estado='fechado'", carretelId, filamentoId) : db.um("SELECT * FROM carreteis WHERE filamento_id=? AND estado='fechado' ORDER BY id LIMIT 1", filamentoId)
    if (!c) throw new Erro(409, 'Não tem rolo fechado dessa cor.')
    db.mudar('carreteis', c.id, { estado: 'aberto', aberto_em: agora() })
    sincronizar(filamentoId)
    return { ...c, estado: 'aberto' }
  }

  // Tira do rolo aberto. Se acabar, abre um fechado, como na vida real.
  function gastar(id, gramas, { tipo, motivo = '', pedido_id = null, carretel_id = null }) {
    const f = filamento(id)
    if (totalG(f) + 0.001 < gramas) {
      throw new Erro(409, `Falta filamento: ${nomeF(f)} tem ${Math.round(totalG(f))} g e são necessários ${Math.round(gramas)} g. Dê entrada no estoque ou corrija o peso.`)
    }
    if (carretel_id && !db.um("SELECT 1 FROM carreteis WHERE id=? AND filamento_id=? AND estado IN ('aberto','fechado')", carretel_id, id)) throw new Erro(404, 'Esse rolo não é desse filamento ou já acabou.')
    let falta = gramas
    while (falta > 0.001) {
      let c = db.um("SELECT * FROM carreteis WHERE filamento_id=? AND (estado='aberto' OR id=?) AND restante>0 AND estado<>'vazio' ORDER BY id=? DESC, id LIMIT 1", id, carretel_id, carretel_id)
      if (!c || c.estado === 'fechado') c = abrirRolo(id, c?.id)
      const tirar = Math.min(falta, c.restante); const resta = gr(c.restante - tirar)
      db.mudar('carreteis', c.id, { restante: resta, estado: resta > 0 ? 'aberto' : 'vazio' })
      falta = gr(falta - tirar)
    }
    sincronizar(id)
    const custo = Math.round(gramas * porGrama(f))
    mover({ filamento_id: id, tipo, gramas: -gramas, custo, motivo, pedido_id })
    return custo
  }

  function comprar(id, { rolos, preco_rolo, registrar = true, lote = '', tara }) {
    const f = filamento(id)
    const antes = totalG(f); const entrou = rolos * f.peso_rolo
    // Preço médio: mistura o que já tinha com o que chegou.
    const medio = antes + entrou > 0 ? Math.round(((antes * porGrama(f) + rolos * preco_rolo) / (antes + entrou)) * f.peso_rolo) : preco_rolo
    porRolo(f, 'fechado', f.peso_rolo, rolos, { lote, ...(tara != null && { tara }) })
    db.mudar('filamentos', id, { preco_rolo: medio }); sincronizar(id)
    mover({ filamento_id: id, tipo: 'compra', gramas: entrou, custo: rolos * preco_rolo, motivo: lote ? `Lote ${lote}` : '' })
    if (registrar && rolos * preco_rolo > 0) lancar({ tipo: 'compra', categoria: 'Filamento', descricao: `${rolos}x ${nomeF(f)}`, valor: rolos * preco_rolo })
  }
  function entrarAberto(id, gramas, extra = {}) {
    porRolo(filamento(id), 'aberto', gramas, 1, extra); sincronizar(id)
    mover({ filamento_id: id, tipo: 'ajuste', gramas, motivo: 'Rolo aberto cadastrado' })
  }
  function acertar(id, { fechados, aberto_g }) {
    const f = filamento(id)
    if (fechados > f.fechados) porRolo(f, 'fechado', f.peso_rolo, fechados - f.fechados)
    if (fechados < f.fechados) db.rodar("DELETE FROM carreteis WHERE id IN (SELECT id FROM carreteis WHERE filamento_id=? AND estado='fechado' ORDER BY id DESC LIMIT ?)", id, f.fechados - fechados)
    if (aberto_g != null && Math.abs(aberto_g - f.aberto_g) > 0.01) {
      db.rodar("UPDATE carreteis SET estado='vazio', restante=0 WHERE filamento_id=? AND estado='aberto'", id)
      if (aberto_g > 0) porRolo(f, 'aberto', aberto_g, 1)
    }
    sincronizar(id)
    const dif = totalG(filamento(id)) - totalG(f)
    if (Math.abs(dif) > 0.01) mover({ filamento_id: id, tipo: 'ajuste', gramas: dif, motivo: 'Contagem' })
  }
  /** Peso lido na balança, com o carretel junto. */
  function pesar(carretelId, bruto, tara) {
    const c = db.um("SELECT * FROM carreteis WHERE id=? AND estado<>'vazio'", carretelId)
    if (!c) throw new Erro(404, 'Esse rolo já acabou ou não existe.')
    if (bruto < tara) throw new Erro(400, 'O peso está menor que o carretel vazio. Confira a tara.')
    const liquido = gr(bruto - tara)
    db.mudar('carreteis', c.id, { restante: liquido, tara, pesado_em: agora(), estado: liquido > 0 ? (c.estado === 'fechado' && Math.abs(liquido - c.restante) < 1 ? 'fechado' : 'aberto') : 'vazio' })
    sincronizar(c.filamento_id)
    if (Math.abs(liquido - c.restante) > 0.01) mover({ filamento_id: c.filamento_id, tipo: 'ajuste', gramas: gr(liquido - c.restante), motivo: `Balança, rolo ${c.id}` })
    return liquido
  }

  // ---------- insumos ----------
  const insumo = (id) => { const i = db.um('SELECT * FROM insumos WHERE id=?', id); if (!i) throw new Erro(404, 'Não achei esse insumo.'); return i }
  function gastarInsumo(id, qtd, motivo, tipo = 'uso') {
    const i = insumo(id)
    if (i.quantidade + 1e-6 < qtd) throw new Erro(409, `Falta ${i.nome}: tem ${gr(i.quantidade)} ${i.unidade} e são necessários ${gr(qtd)} ${i.unidade}.`)
    db.mudar('insumos', id, { quantidade: gr(i.quantidade - qtd) })
    const custo = Math.round(qtd * i.custo_un)
    db.inserir('insumo_movimentos', { insumo_id: id, tipo, quantidade: -qtd, custo, motivo, dia: hoje(), criado: agora() })
    return custo
  }
  function comprarInsumo(id, qtd, valor, registrar) {
    const i = insumo(id)
    db.mudar('insumos', id, { quantidade: gr(i.quantidade + qtd), custo_un: (i.quantidade * i.custo_un + valor) / (i.quantidade + qtd) })
    db.inserir('insumo_movimentos', { insumo_id: id, tipo: 'compra', quantidade: qtd, custo: valor, motivo: '', dia: hoje(), criado: agora() })
    if (registrar && valor > 0) lancar({ tipo: 'compra', categoria: 'Insumo', descricao: `${qtd} ${i.unidade} de ${i.nome}`, valor })
  }

  // ---------- custo e preço ----------
  function custoDe(itens, watts) {
    const a = ajustes(); let material = 0; let minutos = 0; let insumos = 0; let trabalho = 0
    for (const it of itens) {
      minutos += it.minutos * it.quantidade; trabalho += (it.trabalho_min || 0) * it.quantidade
      for (const m of it.materiais) { const f = db.um('SELECT * FROM filamentos WHERE id=?', m.filamento_id); if (f) material += m.gramas * it.quantidade * porGrama(f) }
      for (const m of it.insumos || []) { const i = db.um('SELECT custo_un FROM insumos WHERE id=?', m.insumo_id); if (i) insumos += m.quantidade * it.quantidade * i.custo_un }
    }
    const horas = minutos / 60
    const c = { material: Math.round(material), energia: Math.round(horas * ((watts || a.watts) / 1000) * a.kwh), desgaste: Math.round(horas * a.desgaste_hora), insumos: Math.round(insumos) }
    c.total = c.material + c.energia + c.desgaste + c.insumos
    // Só para sugerir preço: seu tempo e a reserva para falhas não são gastos já feitos.
    c.trabalho = Math.round((trabalho / 60) * a.mao_obra_hora); c.falhas = Math.round((c.total * a.falha_pct) / 100)
    return c
  }
  function precoSugerido(c, { margem = ajustes().margem, percentual = 0, fixo = 0 } = {}) {
    const alvo = (c.total + c.trabalho + c.falhas) * (1 + margem / 100)
    return Math.ceil((alvo + fixo) / (1 - percentual / 100) / 50) * 50
  }

  function consumir(itens, watts, ref) {
    const c = custoDe(itens, watts); let material = 0; let insumos = 0
    for (const it of itens) {
      for (const m of it.materiais) if (m.gramas > 0) material += gastar(m.filamento_id, m.gramas * it.quantidade, { tipo: 'uso', motivo: ref.motivo, pedido_id: ref.pedido_id })
      for (const m of it.insumos || []) if (m.quantidade > 0) insumos += gastarInsumo(m.insumo_id, m.quantidade * it.quantidade, ref.motivo)
    }
    const total = material + insumos + c.energia + c.desgaste
    if (total > 0) lancar({ tipo: 'producao', categoria: 'Custo de impressão', descricao: ref.descricao, valor: total, pedido_id: ref.pedido_id })
    if (ref.impressora_id) db.rodar('UPDATE impressoras SET minutos=minutos+? WHERE id=?', itens.reduce((s, i) => s + i.minutos * i.quantidade, 0), ref.impressora_id)
    return { material, insumos, energia: c.energia, desgaste: c.desgaste }
  }
  const lerItens = (l) => ({ ...l, materiais: JSON.parse(l.materiais), insumos: JSON.parse(l.insumos) })

  /** Imprimir para deixar pronto na loja. */
  function produzir(projetoId, quantidade, impressoraId) {
    return db.transacao(() => {
      const p = lerItens(db.um('SELECT * FROM projetos WHERE id=?', projetoId))
      const imp = impressoraId ? db.um('SELECT watts FROM impressoras WHERE id=?', impressoraId) : null
      consumir([{ ...p, quantidade }], imp?.watts, { motivo: `Produção: ${p.nome}`, descricao: `${quantidade}x ${p.nome} para o estoque`, pedido_id: null, impressora_id: impressoraId })
      db.rodar('UPDATE projetos SET estoque=estoque+? WHERE id=?', quantidade, projetoId)
    })
  }

  // ---------- pedidos ----------
  function pedidoCompleto(p) {
    const itens = db.todos('SELECT i.*, pr.foto FROM itens i LEFT JOIN projetos pr ON pr.id=i.projeto_id WHERE pedido_id=? ORDER BY i.id', p.id).map(lerItens)
    const subtotal = itens.reduce((s, i) => s + i.preco * i.quantidade, 0)
    const pago = db.um("SELECT COALESCE(SUM(valor),0) v FROM lancamentos WHERE pedido_id=? AND tipo='receita'", p.id).v
    const total = subtotal - p.desconto + p.frete
    const imp = p.impressora_id ? db.um('SELECT nome, watts FROM impressoras WHERE id=?', p.impressora_id) : null
    const custo = p.produzido
      ? { material: p.custo_material, energia: p.custo_energia, desgaste: p.custo_desgaste, insumos: p.custo_insumos || 0 }
      : custoDe(itens, imp?.watts)
    custo.total = custo.material + custo.energia + custo.desgaste + custo.insumos
    const taxa = p.canal_id ? Math.round((total * p.taxa_pct) / 100) + p.taxa_fixo : 0
    return {
      ...p, itens, subtotal, total, pago, taxa, custo, falta: p.estado === 'cancelado' || p.estado === 'orcamento' ? 0 : Math.max(0, total - pago), lucro: total - taxa - custo.total,
      impressora: imp?.nome || null, canal: p.canal_id ? db.um('SELECT nome FROM canais WHERE id=?', p.canal_id)?.nome : null,
    }
  }

  /** Só depois que a empresa aprova é que dá para pagar. */
  const podePagar = (p) => ['aceito', 'imprimindo', 'pronto', 'enviado', 'entregue'].includes(p.estado) && p.falta > 0
  function pixDe(p) {
    const a = ajustes()
    return podePagar(p) ? pixCopiaCola({ chave: a.pix, tipo: a.pix_tipo, nome: a.pix_nome || a.empresa, cidade: a.pix_cidade, valor: p.falta, codigo: `PEDIDO${p.id}` }) : null
  }

  // Ao ficar pronto pela primeira vez, baixa o filamento e registra o custo.
  function mudarEstado(id, estado) {
    return db.transacao(() => {
      const p = db.um('SELECT * FROM pedidos WHERE id=?', id)
      if (!p) throw new Erro(404, 'Não achei esse pedido.')
      if (p.estado === estado) return
      const novo = { estado, atualizado: agora(), ...(estado === 'imprimindo' && { iniciado: agora() }) }
      if (!p.produzido && ['pronto', 'enviado', 'entregue'].includes(estado)) {
        const c = pedidoCompleto(p); let r = c.custo
        if (p.do_estoque) {
          // As peças já estavam prontas: o custo entrou quando foram impressas.
          for (const it of c.itens) if (it.projeto_id) db.rodar('UPDATE projetos SET estoque=estoque-? WHERE id=?', it.quantidade, it.projeto_id)
        } else {
          const imp = p.impressora_id ? db.um('SELECT watts FROM impressoras WHERE id=?', p.impressora_id) : null
          r = consumir(c.itens, imp?.watts, { motivo: `Pedido ${id}`, descricao: `Pedido ${id}, ${p.cliente}`, pedido_id: id, impressora_id: p.impressora_id })
        }
        Object.assign(novo, { produzido: 1, custo_material: r.material, custo_energia: r.energia, custo_desgaste: r.desgaste, custo_insumos: r.insumos })
      }
      db.mudar('pedidos', id, novo)
      if (p.impressora_id) atualizarImpressora(p.impressora_id)
    })
  }
  function pagar(ped, { valor, forma, dia, devolver }) {
    db.transacao(() => {
      const primeira = !db.um("SELECT 1 FROM lancamentos WHERE pedido_id=? AND tipo='receita'", ped.id)
      const base = { descricao: `Pedido ${ped.id}, ${ped.cliente}`, dia: dia || hoje(), pedido_id: ped.id }
      lancar({ ...base, tipo: 'receita', categoria: devolver ? 'Devolução' : forma || 'Venda', valor: devolver ? -valor : valor })
      const taxa = Math.round((valor * ped.taxa_pct) / 100) * (devolver ? -1 : 1) + (primeira && !devolver ? ped.taxa_fixo : 0)
      if (ped.canal_id && taxa) lancar({ ...base, tipo: 'taxa', categoria: db.um('SELECT nome FROM canais WHERE id=?', ped.canal_id)?.nome || 'Canal de venda', valor: taxa })
    })
  }
  function atualizarImpressora(id) {
    const ocupada = db.um("SELECT 1 FROM pedidos WHERE impressora_id=? AND estado='imprimindo'", id)
    db.rodar("UPDATE impressoras SET estado=? WHERE id=? AND estado<>'manutencao'", ocupada ? 'imprimindo' : 'livre', id)
  }

  /** Falha de impressão: tira do rolo, soma a energia gasta e abate do lucro do mês. */
  function ocorrer({ tipo, filamento_id, carretel_id, impressora_id, gramas, minutos, notas }) {
    return db.transacao(() => {
      const material = filamento_id && gramas > 0 ? gastar(filamento_id, gramas, { tipo: 'perda', motivo: [tipo, notas].filter(Boolean).join(': '), carretel_id }) : 0
      const watts = impressora_id ? db.um('SELECT watts FROM impressoras WHERE id=?', impressora_id)?.watts : 0
      const c = custoDe([{ quantidade: 1, minutos, materiais: [] }], watts)
      const custo = material + c.energia + c.desgaste
      db.inserir('ocorrencias', { tipo, filamento_id: filamento_id || null, impressora_id: impressora_id || null, gramas, minutos, custo, notas, dia: hoje(), criado: agora() })
      if (impressora_id && minutos) db.rodar('UPDATE impressoras SET minutos=minutos+? WHERE id=?', minutos, impressora_id)
      if (custo > 0) lancar({ tipo: 'perda_material', categoria: 'Impressão perdida', descricao: `${tipo}${gramas > 0 ? `, ${Math.round(gramas)} g de ${nomeF(filamento(filamento_id))}` : ''}`, valor: custo })
      return { custo }
    })
  }

  // ---------- meses ----------
  function resumoMes(mes) {
    const t = Object.fromEntries(db.todos('SELECT tipo, SUM(valor) v FROM lancamentos WHERE substr(dia,1,7)=? GROUP BY tipo', mes).map((l) => [l.tipo, l.v]))
    const v = (k) => t[k] || 0
    return {
      mes, recebido: v('receita'), despesas: v('despesa'), compras: v('compra'), producao: v('producao'), taxas: v('taxa'), investimentos: v('investimento'), retiradas: v('retirada'),
      perdas: v('perda') + v('perda_material'), prejuizos: v('perda'),
      lucro: v('receita') - v('taxa') - v('despesa') - v('producao') - v('perda') - v('perda_material'),
      caixa: v('receita') - v('taxa') - v('despesa') - v('compra') - v('perda') - v('investimento') - v('retirada'),
    }
  }
  function ultimosMeses(n) {
    const d = new Date(); d.setDate(1)
    return Array.from({ length: n }, (_, i) => resumoMes(hoje(new Date(d.getFullYear(), d.getMonth() - (n - 1 - i), 1)).slice(0, 7)))
  }

  function filamentosComUso(verCusto) {
    const desde = hoje(new Date(Date.now() - 30 * 864e5))
    const uso = Object.fromEntries(db.todos("SELECT filamento_id id, -SUM(gramas) g FROM movimentos WHERE tipo IN ('uso','perda') AND dia>=? GROUP BY filamento_id", desde).map((l) => [l.id, l.g]))
    // O que já está prometido em pedidos ainda não impressos.
    const reservado = {}
    for (const i of db.todos("SELECT i.quantidade, i.materiais FROM itens i JOIN pedidos p ON p.id=i.pedido_id WHERE p.produzido=0 AND p.do_estoque=0 AND p.estado IN ('aceito','imprimindo')")) {
      for (const m of JSON.parse(i.materiais)) reservado[m.filamento_id] = (reservado[m.filamento_id] || 0) + m.gramas * i.quantidade
    }
    return db.todos('SELECT * FROM filamentos WHERE arquivado=0 ORDER BY material, marca, cor').map((f) => {
      const total = totalG(f); const gasto = uso[f.id] || 0
      const r = { ...f, cores: JSON.parse(f.cores), total_g: total, reservado_g: reservado[f.id] || 0, uso_30d: gasto, dias: gasto > 0 ? Math.floor(total / (gasto / 30)) : null, baixo: total - (reservado[f.id] || 0) < f.minimo_g, valor: Math.round(total * porGrama(f)) }
      if (!verCusto) { delete r.preco_rolo; delete r.valor }
      return r
    })
  }

  return {
    ajustes, filamento, nomeF, totalG, porGrama, lancar, gastar, comprar, entrarAberto, acertar, pesar, abrirRolo, insumo, gastarInsumo, comprarInsumo, custoDe, precoSugerido, produzir, ocorrer, pagar,
    pedidoCompleto, podePagar, pixDe, mudarEstado, atualizarImpressora, resumoMes, ultimosMeses, filamentosComUso,
  }
}
