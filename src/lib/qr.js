// QR code sem depender de nada: o app e o site público usam este mesmo arquivo.
// Texto em bytes, correção média, até a versão 20 (666 bytes), que sobra para o Pix.
const EC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26]
const BLOCOS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16]

const EXP = new Uint8Array(512); const LOG = new Uint8Array(256)
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x = (x << 1) ^ (x & 128 ? 0x11d : 0) }
const vezes = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0)
function correcao(dados, n) {
  let g = [1]; for (let i = 0; i < n; i++) { const p = new Array(g.length + 1).fill(0); g.forEach((c, j) => { p[j] ^= c; p[j + 1] ^= vezes(c, EXP[i]) }); g = p }
  const r = [...dados, ...new Array(n).fill(0)]
  for (let i = 0; i < dados.length; i++) { const f = r[i]; if (f) g.forEach((c, j) => { r[i + j] ^= vezes(c, f) }) }
  return r.slice(dados.length)
}
const modulos = (v) => { let r = (16 * v + 128) * v + 64; if (v > 1) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v > 6) r -= 36 } return r }
const cabe = (v) => (modulos(v) >> 3) - EC[v] * BLOCOS[v]
const MASCARAS = [(x, y) => (x + y) % 2, (_, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2]

export function qrMatriz(texto) {
  const b = new TextEncoder().encode(texto); let v = 1
  while (v <= 20 && cabe(v) * 8 < 4 + (v < 10 ? 8 : 16) + b.length * 8) v++
  if (v > 20) throw new Error('Texto longo demais para o QR code.')
  const bits = []; const por = (n, q) => { for (let i = q - 1; i >= 0; i--) bits.push((n >> i) & 1) }
  por(4, 4); por(b.length, v < 10 ? 8 : 16); b.forEach((x) => por(x, 8)); const total = cabe(v) * 8
  por(0, Math.min(4, total - bits.length)); while (bits.length % 8) bits.push(0)
  for (let p = 0xec; bits.length < total; p ^= 0xfd) por(p, 8)
  const dados = []; for (let i = 0; i < bits.length; i += 8) dados.push(parseInt(bits.slice(i, i + 8).join(''), 2))

  const tudo = modulos(v) >> 3; const curtos = BLOCOS[v] - (tudo % BLOCOS[v]); const tam = Math.floor(tudo / BLOCOS[v]) - EC[v]; const bl = []; let pos = 0
  for (let i = 0; i < BLOCOS[v]; i++) { const n = tam + (i < curtos ? 0 : 1); const d = dados.slice(pos, pos + n); pos += n; bl.push([d, correcao(d, EC[v])]) }
  const sai = []; for (let i = 0; i <= tam; i++) for (const [d] of bl) if (i < d.length) sai.push(d[i])
  for (let i = 0; i < EC[v]; i++) for (const [, e] of bl) sai.push(e[i])

  const n = v * 4 + 17; const m = Array.from({ length: n }, () => new Uint8Array(n)); const fixo = Array.from({ length: n }, () => new Uint8Array(n))
  const marcar = (x, y, c) => { if (x >= 0 && y >= 0 && x < n && y < n) { m[y][x] = c ? 1 : 0; fixo[y][x] = 1 } }
  for (let i = 0; i < n; i++) { marcar(6, i, i % 2 === 0); marcar(i, 6, i % 2 === 0) }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); marcar(cx + x, cy + y, d !== 2 && d !== 4) }
  if (v > 1) {
    const q = Math.floor(v / 7) + 2; const passo = Math.ceil((n - 13) / (q * 2 - 2)) * 2; const l = [6]; for (let i = q - 2; i >= 0; i--) l.push(n - 7 - i * passo)
    l.forEach((cx, i) => l.forEach((cy, j) => { if ((!i && !j) || (!i && j === q - 1) || (i === q - 1 && !j)) return; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) marcar(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) !== 1) }))
  }
  function formato(k) {
    let r = k; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >> 9) * 0x537); const f = ((k << 10) | r) ^ 0x5412; const bit = (i) => (f >> i) & 1
    for (let i = 0; i <= 5; i++) marcar(8, i, bit(i)); marcar(8, 7, bit(6)); marcar(8, 8, bit(7)); marcar(7, 8, bit(8)); for (let i = 9; i < 15; i++) marcar(14 - i, 8, bit(i))
    for (let i = 0; i < 8; i++) marcar(n - 1 - i, 8, bit(i)); for (let i = 8; i < 15; i++) marcar(8, n - 15 + i, bit(i)); marcar(8, n - 8, 1)
  }
  formato(0)
  if (v > 6) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >> 11) * 0x1f25); const f = (v << 12) | r; for (let i = 0; i < 18; i++) { const a = n - 11 + (i % 3); const c = Math.floor(i / 3); marcar(a, c, (f >> i) & 1); marcar(c, a, (f >> i) & 1) } }
  let i = 0
  for (let d = n - 1; d >= 1; d -= 2) { if (d === 6) d = 5; for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) { const x = d - j; const y = ((d + 1) & 2) === 0 ? n - 1 - k : k; if (!fixo[y][x] && i < sai.length * 8) { m[y][x] = (sai[i >> 3] >> (7 - (i & 7))) & 1; i++ } } }

  // Escolhe a máscara que deixa o desenho mais fácil de ler.
  const aplicar = (k) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fixo[y][x] && MASCARAS[k](x, y) === 0) m[y][x] ^= 1 }
  function nota() {
    let p = 0; let escuros = 0; const linhas = [...m.map((l) => l.join('')), ...m.map((_, x) => m.map((l) => l[x]).join(''))]
    for (const l of linhas) { for (const r of l.match(/0{5,}|1{5,}/g) || []) p += r.length - 2; for (const r of ['10111010000', '00001011101']) for (let a = l.indexOf(r); a >= 0; a = l.indexOf(r, a + 1)) p += 40 }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { escuros += m[y][x]; if (y && x && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) p += 3 }
    return p + Math.floor(Math.abs((escuros * 20) / (n * n) - 10)) * 10
  }
  let melhor = 0; let menor = Infinity
  for (let k = 0; k < 8; k++) { aplicar(k); formato(k); const q = nota(); if (q < menor) { menor = q; melhor = k } aplicar(k) }
  aplicar(melhor); formato(melhor)
  return m
}

/** Desenho em SVG, sempre preto no branco para qualquer banco conseguir ler. */
export function qrSvg(texto, nome = 'QR code') {
  const m = qrMatriz(texto); const n = m.length + 8; let d = ''
  m.forEach((l, y) => l.forEach((c, x) => { if (c) d += `M${x + 4} ${y + 4}h1v1h-1z` }))
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" role="img" aria-label="${nome}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`
}
