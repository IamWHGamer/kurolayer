// Gera PDF direto no PC, sem depender de navegador nem de internet.
const LARG = '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584'.split(' ').map(Number)
// Aspas, travessões e bolinhas que o Word costuma colar viram o código certo do PDF.
const WIN = { '\u2013': 0x96, '\u2014': 0x97, '\u2018': 0x91, '\u2019': 0x92, '\u201c': 0x93, '\u201d': 0x94, '\u2022': 0x95, '\u2026': 0x85, '\u20ac': 0x80 }
const larg = (t, tam, forte) => [...t.normalize('NFD').replace(/[\u0300-\u036f]/g, '')].reduce((s, c) => { const w = LARG[c.charCodeAt(0) - 32] || 556; return s + (forte && !/[\d.,]/.test(c) ? w * 1.06 : w) }, 0) * tam / 1000
const reais = (c) => `R$ ${(Math.abs(c) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
const comSinal = (c) => (c < 0 ? `-${reais(c)}` : reais(c))
const dia = (d) => (d ? d.slice(0, 10).split('-').reverse().join('/') : '')

function documento(rodape) {
  const L = 595; const A = 842; const M = 46; const paginas = []; let s = []; let y = 0; let imagem = null
  const n = (v) => Math.round(v * 100) / 100
  const cor = (h) => [1, 3, 5].map((i) => n(parseInt(h.slice(i, i + 2), 16) / 255)).join(' ')
  const cru = (t) => { let r = ''; for (const c of String(t)) { const k = WIN[c] ?? c.charCodeAt(0); r += k > 255 || k < 32 ? '?' : k === 40 || k === 41 || k === 92 ? '\\' + String.fromCharCode(k) : String.fromCharCode(k) } return r }
  const d = {
    L, A, M, util: L - 2 * M, get y() { return y }, set y(v) { y = v },
    pagina() { s = []; paginas.push(s); y = M },
    cabe(h) { if (y + h > A - 58) { d.pagina(); return false } return true },
    texto(t, x, tam = 10, { forte, c = '#1d1a1f', direita, max } = {}) {
      let v = String(t ?? ''); if (max) { const todo = v; while (v.length > 1 && larg(v, tam, forte) > max) v = v.slice(0, -1); if (v !== todo) v = v.slice(0, -1).trimEnd() + '…' }
      s.push(`BT /${forte ? 'F2' : 'F1'} ${tam} Tf ${cor(c)} rg ${n(direita ? x - larg(v, tam, forte) : x)} ${n(A - y - tam * 0.8)} Td (${cru(v)}) Tj ET`)
    },
    paragrafo(t, tam = 10, o = {}) {
      for (const linha of String(t).split('\n')) { let atual = ''; const sai = () => { d.cabe(tam * 1.5); d.texto(atual, M, tam, o); y += tam * 1.45 }; for (const p of linha.split(' ')) { if (atual && larg(`${atual} ${p}`, tam, o.forte) > d.util) { sai(); atual = p } else atual = atual ? `${atual} ${p}` : p } sai() }
    },
    linha(c = '#d8d2cf', e = 0.7) { s.push(`${cor(c)} RG ${e} w ${M} ${n(A - y)} m ${L - M} ${n(A - y)} l S`) },
    caixa(x, h, w, c) { s.push(`${cor(c)} rg ${n(x)} ${n(A - y - h)} ${n(w)} ${n(h)} re f`) },
    logo(b) {
      // Só JPG entra direto no PDF. O app sempre guarda o logo em JPG.
      if (!b || b[0] !== 0xff) return 0
      let p = 2; while (p < b.length - 9) { const m = b[p + 1]; const t = b.readUInt16BE(p + 2); if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) { imagem = { b, h: b.readUInt16BE(p + 5), w: b.readUInt16BE(p + 7), n: b[p + 9] }; break } p += 2 + t }
      if (!imagem) return 0
      const e = Math.min(90 / imagem.w, 46 / imagem.h); const w = imagem.w * e; const h = imagem.h * e
      s.push(`q ${n(w)} 0 0 ${n(h)} ${M} ${n(A - y - h)} cm /Im Do Q`); return w + 14
    },
    fim() {
      paginas.forEach((pg, i) => { s = pg; y = A - 40; d.linha(); y += 8; d.texto(rodape, M, 8, { c: '#756d72', max: 400 }); d.texto(`Página ${i + 1} de ${paginas.length}`, L - M, 8, { c: '#756d72', direita: true }) })
      const objs = ['<< /Type /Catalog /Pages 2 0 R >>', null, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>']
      if (imagem) objs.push([`<< /Type /XObject /Subtype /Image /Width ${imagem.w} /Height ${imagem.h} /ColorSpace /${imagem.n === 1 ? 'DeviceGray' : 'DeviceRGB'} /BitsPerComponent 8 /Filter /DCTDecode /Length ${imagem.b.length} >>`, imagem.b])
      const ids = []
      for (const pg of paginas) {
        const c = Buffer.from(pg.join('\n'), 'latin1'); objs.push([`<< /Length ${c.length} >>`, c])
        objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${L} ${A}] /Contents ${objs.length} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> ${imagem ? '/XObject << /Im 5 0 R >>' : ''} >> >>`); ids.push(objs.length)
      }
      objs[1] = `<< /Type /Pages /Count ${ids.length} /Kids [${ids.map((i) => `${i} 0 R`).join(' ')}] >>`
      const partes = [Buffer.from('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n', 'latin1')]; const pos = []; let tam = partes[0].length
      const por = (b) => { const x = Buffer.isBuffer(b) ? b : Buffer.from(b, 'latin1'); partes.push(x); tam += x.length }
      objs.forEach((o, i) => { pos.push(tam); por(`${i + 1} 0 obj\n`); if (Array.isArray(o)) { por(`${o[0]}\nstream\n`); por(o[1]); por('\nendstream') } else por(o); por('\nendobj\n') })
      const x = tam; por(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${pos.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`)
      return Buffer.concat(partes)
    },
  }
  d.pagina()
  return d
}

function cabecalho(d, e, titulo, sub, logo) {
  const x = d.M + d.logo(logo); const y0 = d.y; d.texto(e.nome, x, 15, { forte: true, max: 280 }); d.y += 19
  for (const l of [[e.documento, e.whatsapp].filter(Boolean).join('   '), [e.email, e.endereco].filter(Boolean).join('   ')]) if (l) { d.texto(l, x, 8.5, { c: '#756d72', max: 300 }); d.y += 12 }
  const fim = Math.max(d.y, y0 + 50); d.y = y0; d.texto(titulo, d.L - d.M, 13, { forte: true, direita: true }); d.y += 18; d.texto(sub, d.L - d.M, 9, { c: '#756d72', direita: true })
  d.y = fim + 6; d.linha('#e0680a', 2); d.y += 18
}
const titulo = (d, t) => { d.cabe(60); d.y += 12; d.texto(t, d.M, 12, { forte: true }); d.y += 19 }
function tabela(d, colunas, linhas) {
  const topo = () => { d.caixa(d.M, 18, d.util, '#f3efec'); d.y += 5; for (const c of colunas) d.texto(c.t, c.d ? d.M + c.x - 6 : d.M + c.x + 6, 8, { forte: true, c: '#5d565b', direita: c.d }); d.y += 13 }
  d.cabe(50); topo()
  for (const l of linhas) { if (!d.cabe(17)) topo(); d.y += 4; l.forEach((v, i) => { const c = colunas[i]; d.texto(v, c.d ? d.M + c.x - 6 : d.M + c.x + 6, 9, { direita: c.d, max: c.w, forte: l.forte }) }); d.y += 12.5; d.linha('#ebe6e3', 0.5) }
  d.y += 6
}

const TIPO = { receita: 'Recebido', taxa: 'Taxa de canal', despesa: 'Despesa', compra: 'Compra de material', producao: 'Custo de impressão', perda_material: 'Impressão perdida', perda: 'Prejuízo', investimento: 'Investimento', retirada: 'Divisão de lucro' }
export function pdfRelatorio(r, logo) {
  const m = r.resumo; const [ano, mes] = m.mes.split('-').map(Number); const nome = (a, b) => new Date(a, b - 1, 15).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
  const d = documento(`${r.empresa.nome} · Gerado pelo KuroLayer em ${new Date().toLocaleDateString('pt-BR')}. Não substitui a contabilidade.`)
  cabecalho(d, r.empresa, 'Relatório mensal', nome(ano, mes), logo)
  const w = (d.util - 24) / 3; const y0 = d.y
  ;[['Lucro', m.lucro], ['Caixa', m.caixa], ['Margem', null]].forEach(([t, v], i) => { d.y = y0; const x = d.M + i * (w + 12); d.caixa(x, 52, w, '#f3efec'); d.y += 9; d.texto(t, x + 12, 9, { c: '#5d565b' }); d.y += 15; d.texto(v == null ? (m.recebido > 0 ? `${((m.lucro / m.recebido) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : 'sem receita') : comSinal(v), x + 12, 16, { forte: true, c: v < 0 ? '#b3261e' : '#1d1a1f' }) })
  d.y = y0 + 62
  titulo(d, 'Resultado'); const col = [{ t: '', x: 0 }, { t: nome(ano, mes), x: 390, d: true }, { t: 'mês anterior', x: d.util, d: true }]
  const par = (t, k, sinal = 1) => [t, comSinal(sinal * m[k] || 0), comSinal(sinal * r.anterior[k] || 0)]
  const L = [par('Recebido', 'recebido'), par('Taxas dos canais de venda', 'taxas', -1), par('Custo das impressões', 'producao', -1), par('Despesas', 'despesas', -1), par('Falhas e prejuízos', 'perdas', -1), Object.assign(par('Lucro', 'lucro'), { forte: true })]; tabela(d, col, L)
  titulo(d, 'Movimento do caixa'); tabela(d, col, [par('Recebido', 'recebido'), par('Taxas dos canais de venda', 'taxas', -1), par('Despesas', 'despesas', -1), par('Compra de filamento e insumos', 'compras', -1), par('Prejuízos em dinheiro', 'prejuizos', -1), par('Investimentos', 'investimentos', -1), par('Retirada dos sócios', 'retiradas', -1), Object.assign(par('Caixa', 'caixa'), { forte: true })])
  d.paragrafo('Lucro conta só o material usado. Caixa conta tudo que saiu do bolso, inclusive material ainda guardado e equipamentos.', 8.5, { c: '#756d72' }); d.paragrafo(`Material em estoque hoje: ${reais(r.estoque)}.`, 8.5, { c: '#756d72' })
  if (r.categorias.length) { titulo(d, 'Por categoria'); tabela(d, [{ t: 'Tipo', x: 0, w: 130 }, { t: 'Categoria', x: 140, w: 220 }, { t: 'Registros', x: 420, d: true }, { t: 'Valor', x: d.util, d: true }], r.categorias.map((c) => [TIPO[c.tipo] || c.tipo, c.categoria || 'Sem categoria', c.n, comSinal(c.valor)])) }
  if (r.perdas.length) { titulo(d, 'Falhas de impressão'); tabela(d, [{ t: 'O que houve', x: 0, w: 200 }, { t: 'Vezes', x: 300, d: true }, { t: 'Filamento', x: 400, d: true }, { t: 'Prejuízo', x: d.util, d: true }], r.perdas.map((p) => [p.tipo, p.n, `${Math.round(p.gramas)} g`, reais(p.custo)])) }
  if (r.acertos.length) { titulo(d, 'Divisão entre sócios'); tabela(d, [{ t: 'Sócio', x: 0, w: 200 }, { t: 'Parte', x: 300, d: true }, { t: 'Situação', x: 310, w: 100 }, { t: 'Valor', x: d.util, d: true }], r.acertos.map((a) => [a.nome, `${a.percentual.toLocaleString('pt-BR')}%`, a.pago_em ? `paga em ${dia(a.pago_em)}` : 'a pagar', reais(a.valor)])) }
  if (r.lancamentos.length) { titulo(d, 'Todos os lançamentos'); tabela(d, [{ t: 'Dia', x: 0, w: 50 }, { t: 'Tipo', x: 56, w: 100 }, { t: 'Descrição', x: 166, w: 230 }, { t: 'Valor', x: d.util, d: true }], r.lancamentos.map((l) => [dia(l.dia).slice(0, 5), TIPO[l.tipo] || l.tipo, l.descricao, comSinal(l.tipo === 'receita' ? l.valor : -l.valor)])) }
  return d.fim()
}

export function pdfPedido(p, a, logo) {
  const orc = p.estado === 'orcamento'; const d = documento(`${a.empresa}. Este documento não é nota fiscal.`)
  cabecalho(d, { nome: a.empresa, ...a }, orc ? 'Proposta comercial' : 'Pedido', `Número ${p.id}, ${dia(p.criado)}`, logo)
  d.texto('Para', d.M, 9, { c: '#756d72' }); d.y += 13; d.texto(p.cliente, d.M, 13, { forte: true, max: 480 }); d.y += 18; if (p.contato) { d.texto(p.contato, d.M, 9.5, { max: 480 }); d.y += 14 }
  d.y += 8; tabela(d, [{ t: 'Item', x: 0, w: 270 }, { t: 'Quantidade', x: 340, d: true }, { t: 'Preço', x: 420, d: true }, { t: 'Total', x: d.util, d: true }], p.itens.map((i) => [i.nome, i.quantidade, reais(i.preco), reais(i.preco * i.quantidade)]))
  const soma = (t, v, o = {}) => { d.cabe(20); d.texto(t, 430, o.tam || 10, { direita: true, forte: o.forte }); d.texto(v, d.L - d.M - 6, o.tam || 10, { direita: true, forte: o.forte }); d.y += (o.tam || 10) + 8 }
  if (p.desconto) soma('Desconto', `-${reais(p.desconto)}`); if (p.frete) soma('Frete', reais(p.frete)); soma('Total', reais(p.total), { forte: true, tam: 14 }); if (!orc && p.pago) { soma('Pago', reais(p.pago)); if (p.falta) soma('Falta', reais(p.falta), { forte: true }) }
  d.y += 10; if (p.entrega) d.paragrafo(`Entrega até ${dia(p.entrega)}.`); if (orc && p.validade) d.paragrafo(`Proposta válida até ${dia(p.validade)}.`); if (a.pix) d.paragrafo(`Pagamento por Pix: ${a.pix}`)
  return d.fim()
}
