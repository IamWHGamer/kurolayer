// Entende o que está escrito na etiqueta de um rolo e descobre a cor numa foto.

export const CORES = [
  ['Preto', '#1b1b1d', ['preto', 'black']], ['Branco', '#f4f4f0', ['branco', 'white']], ['Cinza', '#8b8f94', ['cinza', 'grey', 'gray']],
  ['Prata', '#b9bec4', ['prata', 'silver']], ['Vermelho', '#c8202b', ['vermelho', 'red']], ['Vinho', '#6d1a2b', ['vinho', 'wine', 'burgundy']],
  ['Laranja', '#f0731e', ['laranja', 'orange']], ['Amarelo', '#f6c915', ['amarelo', 'yellow']], ['Dourado', '#c39a3b', ['dourado', 'ouro', 'gold']],
  ['Verde', '#2f9a4b', ['verde', 'green']], ['Azul', '#1f5fbf', ['azul', 'blue']], ['Ciano', '#1fb3cf', ['ciano', 'cyan', 'turquesa', 'turquoise']],
  ['Roxo', '#6b3fa0', ['roxo', 'purple', 'violeta', 'violet']], ['Rosa', '#ee7fa8', ['rosa', 'pink']], ['Magenta', '#c9237e', ['magenta']],
  ['Marrom', '#6f4a30', ['marrom', 'brown', 'chocolate']], ['Bege', '#dcc7a1', ['bege', 'beige', 'skin', 'pele']], ['Cobre', '#a65b36', ['cobre', 'copper', 'bronze']],
  ['Natural', '#e9e3d0', ['natural']], ['Transparente', '#dfe8ea', ['transparente', 'transparent', 'clear']],
]
/** Misturas comuns: nome, cores e se elas mudam ao longo do fio (degrade) ou correm lado a lado (paralelo). */
export const MISTURAS = [
  ['Arco-íris', ['#e0312f', '#f39a1e', '#f6d32d', '#2f9a4b', '#1f6fd0', '#7a3fb0'], 'degrade'], ['Pôr do sol', ['#f6c915', '#f0731e', '#c9237e', '#6b3fa0'], 'degrade'], ['Oceano', ['#0c2f6b', '#1f6fd0', '#1fb3cf', '#d6f2f4'], 'degrade'], ['Floresta', ['#1d4d2b', '#2f9a4b', '#b9c94a'], 'degrade'],
  ['Azul e roxo', ['#1f5fbf', '#6b3fa0'], 'paralelo'], ['Vermelho e dourado', ['#c8202b', '#c39a3b'], 'paralelo'], ['Preto e vermelho', ['#1b1b1d', '#c8202b'], 'paralelo'], ['Verde e azul', ['#2f9a4b', '#1f5fbf'], 'paralelo'], ['Vermelho, azul e dourado', ['#c8202b', '#1f5fbf', '#c39a3b'], 'paralelo'],
]
/** Como pintar uma bolinha com a cor do filamento, de uma cor só ou de várias. */
export function pintura(f) {
  const l = f?.efeito && f.cores?.length > 1 ? f.cores : null; if (!l) return f?.hex
  if (f.efeito === 'degrade') return `linear-gradient(90deg,${l.join(',')})`
  const p = 100 / l.length; return `linear-gradient(90deg,${l.map((c, i) => `${c} ${i * p}% ${(i + 1) * p}%`).join(',')})`
}

export const MATERIAIS = ['PLA', 'PLA+', 'PLA SILK', 'PLA MATTE', 'PETG', 'ABS', 'ASA', 'TPU', 'NYLON', 'PC', 'PVA', 'HIPS', 'PLA-CF', 'PETG-CF']
const PADROES = [
  ['PETG-CF', /\bPETG[\s-]*(CF|CARBON)/], ['PLA-CF', /\bPLA[\s-]*(CF|CARBON)/], ['PLA SILK', /\bPLA\W*(SILK|SEDA)|\bSILK\W*PLA|\bSILK\b/],
  ['PLA MATTE', /\bPLA\W*(MATTE?|FOSCO|VELVET)|\bMATTE?\W*PLA/], ['PLA+', /\bPLA\s*(\+|PLUS|PRO\b|MAX\b)|\bEPLA/], ['PETG', /\bP[EF]T-?G\b|\bPETG/], ['PLA', /\bPLA\b/],
  ['ABS', /\bABS\b/], ['ASA', /\bASA\b/], ['TPU', /\bTPU\b|\bTPE\b|\bFLEX(IVEL|IBLE)?\b/], ['NYLON', /\bNYLON\b|\bPA6\b|\bPA12\b|\bPAHT\b/], ['PVA', /\bPVA\b/], ['HIPS', /\bHIPS\b/], ['PC', /\bPOLYCARBONATE\b|\bPOLICARBONATO\b/],
]
const MARCAS = [
  ['Bambu Lab', /BAMBU/], ['3D Fila', /3D\s*FILA\b/], ['3D Lab', /3D\s*LAB\b/], ['Voolt3D', /VOOLT/], ['GTMax3D', /GT\s*MAX/], ['National 3D', /NATIONAL\s*3D/], ['F3D', /\bF3D\b/],
  ['Slim 3D', /SLIM\s*3D/], ['Masterprint', /MASTER\s*PRINT/], ['Cliever', /CLIEVER/], ['Creality', /CREALITY|\bENDER\b/], ['eSUN', /\bE\s?SUN\b/], ['Sunlu', /SUNLU/], ['Polymaker', /POLYMAKER|POLYTERRA|POLYLITE/],
  ['Elegoo', /ELEGOO/], ['Prusament', /PRUSA/], ['Overture', /OVERTURE/], ['Hatchbox', /HATCHBOX/], ['Anycubic', /ANYCUBIC/], ['Flashforge', /FLASH\s*FORGE/], ['Eryone', /ERYONE/], ['Kingroon', /KINGROON/], ['Jayo', /\bJAYO\b/],
]

const semAcento = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '')

export function lerEtiqueta(texto) {
  const t = semAcento(String(texto || '')).toUpperCase().replace(/[|_]/g, ' ').replace(/\s+/g, ' ')
  const r = {}
  r.marca = MARCAS.find(([, re]) => re.test(t))?.[0] || ''
  r.material = PADROES.find(([, re]) => re.test(t))?.[0] || ''
  const achadas = CORES.map(([nome, hex, nomes]) => ({ nome, hex, i: Math.min(...nomes.map((n) => { const m = t.search(new RegExp(`\\b${n.toUpperCase()}\\b`)); return m < 0 ? Infinity : m })) })).filter((c) => c.i < Infinity).sort((a, b) => a.i - b.i); const cor = achadas[0]
  if (cor) Object.assign(r, { cor: cor.nome, hex: cor.hex })

  // Várias cores no mesmo fio. Sem os nomes na etiqueta, começa pelo arco-íris e a pessoa ajusta.
  const mistura = /RAINBOW|ARCO\W?IRIS|GRADIENT|GRADIENTE|DEGRADE|MULTI\W?(COLOU?R|CORES|COR)\b/.test(t) ? 'degrade' : /\b(DUAL|DUO|TRI|TRIPLE|BI)\W?(COLOU?R|TONE|CORES?|SILK)|\b[23]\s*(CORES|COLOU?RS)\b|CO\W?EXTRU/.test(t) ? 'paralelo' : ''
  if (mistura && (achadas.length > 1 || mistura === 'degrade')) {
    const l = achadas.length > 1 ? achadas.slice(0, 8) : null; const nomes = l?.map((c, i) => (i ? c.nome.toLowerCase() : c.nome))
    Object.assign(r, { efeito: mistura, cores: l ? l.map((c) => c.hex) : MISTURAS[0][1], cor: l ? nomes.join(', ').replace(/, ([^,]*)$/, ' e $1') : 'Arco-íris' }); r.hex = r.cores[0]
  }

  // Peso: aceita 1KG, 1,0 kg, 750 g, 1000G. Ignora números fora do tamanho de um rolo.
  for (const m of t.matchAll(/(\d+(?:[.,]\d+)?)\s*(KG|GR?|GRAMAS)\b/g)) {
    const g = Number(m[1].replace(',', '.')) * (m[2] === 'KG' ? 1000 : 1)
    if (g >= 100 && g <= 10000) { r.peso_rolo = g; break }
  }
  if (/\b2[.,]85\b|\b3[.,]00?\s*MM/.test(t)) r.diametro = 2.85
  else if (/\b1[.,]75/.test(t)) r.diametro = 1.75

  // Faixas de temperatura: a mais quente é o bico, a mais fria é a mesa.
  const faixas = [...t.matchAll(/(\d{2,3})\s*(?:°|º|O)?\s*C?\s*(?:-|–|~|A|ATE|TO)\s*(\d{2,3})\s*(?:°|º|O)?\s*C?\b/g)].map((m) => [Number(m[1]), Number(m[2])]).filter(([a, b]) => a < b)
  const bico = faixas.find(([a, b]) => a >= 170 && b <= 320); const mesa = faixas.find(([a, b]) => a >= 20 && b <= 130)
  if (bico) r.bico = `${bico[0]}-${bico[1]}`
  if (mesa) r.mesa = `${mesa[0]}-${mesa[1]}`
  return r
}

export const paraHex = (r, g, b) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
const paraRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))

function lab(r, g, b) {
  const l = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
  const [R, G, B] = [l(r), l(g), l(b)]
  const a = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B); const c = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B); const d = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B)
  return [0.2104542553 * a + 0.793617785 * c - 0.0040720468 * d, 1.9779984951 * a - 2.428592205 * c + 0.4505937099 * d, 0.0259040371 * a + 0.7827717662 * c - 0.808675766 * d]
}
const dist = (a, b) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * 2, (a[2] - b[2]) * 2)

/** Nome em português da cor mais parecida. */
export function nomeDaCor(hex) {
  const alvo = lab(...paraRgb(hex))
  return CORES.slice(0, -1).map(([nome, h]) => ({ nome, d: dist(alvo, lab(...paraRgb(h))) })).sort((a, b) => a.d - b.d)[0].nome
}

/**
 * As cores que mais aparecem na foto (dados RGBA). O centro e as cores vivas pesam mais,
 * porque o rolo costuma estar no meio e a mesa ou a parede costumam ser neutras.
 */
export function coresDaFoto(dados, largura, altura, quantas = 5) {
  const baldes = new Map()
  for (let y = 0; y < altura; y++) for (let x = 0; x < largura; x++) {
    const i = (y * largura + x) * 4; const r = dados[i]; const g = dados[i + 1]; const b = dados[i + 2]
    const centro = 1 - Math.min(1, Math.hypot(x / largura - 0.5, y / altura - 0.5) / 0.6)
    const viva = (Math.max(r, g, b) - Math.min(r, g, b)) / 255
    const peso = (0.15 + centro) * (0.35 + viva * 2)
    const k = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5)
    const c = baldes.get(k) || [0, 0, 0, 0]
    c[0] += r * peso; c[1] += g * peso; c[2] += b * peso; c[3] += peso
    baldes.set(k, c)
  }
  const grupos = []
  for (const [r, g, b, p] of [...baldes.values()].sort((a, b) => b[3] - a[3])) {
    const cor = [r / p, g / p, b / p]; const l = lab(...cor)
    const perto = grupos.find((x) => dist(x.l, l) < 0.14)
    if (perto) perto.p += p; else if (grupos.length < 24) grupos.push({ cor, l, p })
  }
  return grupos.sort((a, b) => b.p - a.p).slice(0, quantas).map((x) => paraHex(...x.cor))
}
