// Lê planilhas de marketplace (.xlsx ou .csv) e devolve linhas de texto.
import { abrirZip, semXml } from './zip.js'

const MAX = 5000
function csv(t) {
  const cab = t.slice(0, t.search(/\r?\n|$/)); const sep = [';', '\t', ','].sort((a, b) => cab.split(b).length - cab.split(a).length)[0]
  const linhas = []; let l = []; let c = ''; let aspas = false
  for (let i = 0; i < t.length && linhas.length < MAX; i++) {
    const x = t[i]
    if (aspas) { if (x === '"' && t[i + 1] === '"') { c += '"'; i++ } else if (x === '"') aspas = false; else c += x }
    else if (x === '"') aspas = true
    else if (x === sep) { l.push(c); c = '' }
    else if (x === '\n') { l.push(c.replace(/\r$/, '')); linhas.push(l); l = []; c = '' }
    else c += x
  }
  if (c || l.length) { l.push(c); linhas.push(l) }
  return linhas
}
function xlsx(b) {
  const z = abrirZip(b); const ler = (n) => z.ler(n)?.toString('utf8') || ''
  const textos = [...ler('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>|<si\/>/g)].map((m) => semXml([...(m[1] || '').replace(/<rPh[\s\S]*?<\/rPh>/g, '').matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((x) => x[1]).join('')))
  const folhas = z.nomes.filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort((a, c) => Number(a.match(/\d+/)[0]) - Number(c.match(/\d+/)[0]))
  let melhor = []
  for (const f of folhas.slice(0, 5)) {
    const linhas = []
    for (const [, corpo] of ler(f).matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
      if (linhas.length >= MAX) break
      const l = []
      for (const [, attr, dentro] of corpo.matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const letra = attr.match(/r="([A-Z]+)/)?.[1]; const col = letra ? [...letra].reduce((s, x) => s * 26 + x.charCodeAt(0) - 64, 0) - 1 : l.length
        if (col > 300) continue
        const v = dentro?.match(/<v>([\s\S]*?)<\/v>/)?.[1]
        l[col] = /t="s"/.test(attr) ? textos[Number(v)] || '' : /t="inlineStr"/.test(attr) ? semXml([...(dentro || '').matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((x) => x[1]).join('')) : semXml(v || '')
      }
      linhas.push(Array.from(l, (x) => x ?? ''))
    }
    if (linhas.length > melhor.length) melhor = linhas
  }
  return melhor
}

const PISTAS = {
  externo: /(n[ºo°.]*|id|n[uú]mero).*(pedido|venda|order)|^order/i, cliente: /comprador|destinat|cliente|nome de usu/i, nome: /(nome|t[ií]tulo).*(produto|an[uú]ncio)|^produto|^t[ií]tulo/i,
  quantidade: /quantidade|unidades|^qtd/i, preco: /pre[cç]o.*(acordado|unit|venda)|pre[cç]o/i, rastreio: /rastre|tracking/i,
}
export function lerPlanilha(b) {
  let linhas
  if (b.subarray(0, 2).toString('latin1') === 'PK') linhas = xlsx(b)
  else { let t = b.toString('utf8'); if (t.includes('\ufffd')) t = b.toString('latin1'); linhas = csv(t.replace(/^\ufeff/, '')) }
  linhas = linhas.filter((l) => l.some((c) => String(c).trim()))
  // Alguns relatórios têm avisos no topo: o cabeçalho é a linha que mais parece um cabeçalho.
  const pontos = (l) => Object.values(PISTAS).filter((r) => l.some((c) => r.test(c))).length
  let i = 0; linhas.slice(0, 15).forEach((l, k) => { if (pontos(l) > pontos(linhas[i])) i = k })
  const colunas = (linhas[i] || []).map((c, k) => String(c).trim() || `Coluna ${k + 1}`)
  const mapa = Object.fromEntries(Object.entries(PISTAS).map(([k, r]) => [k, colunas.findIndex((c) => r.test(c))]))
  return { colunas, mapa, linhas: linhas.slice(i + 1).map((l) => colunas.map((_, k) => String(l[k] ?? '').trim().slice(0, 300))) }
}
