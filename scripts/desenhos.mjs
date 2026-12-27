// Gera os desenhos em linha do app (impressora, câmera, peça e mesa) a partir de formas 3D simples.
// Uso: node scripts/desenhos.mjs   → grava src/lib/desenhos.js
import fs from 'node:fs'
const giro = (a) => [Math.cos(a), Math.sin(a)]
function cena(yaw, pitch) {
  const [cy, sy] = giro(yaw); const [cp, sp] = giro(pitch); const faces = []
  const olhar = ([x, y, z]) => { const a = x * cy - y * sy; const b = x * sy + y * cy; const p = 1 / (1 + (b * cp - z * sp) * 0.0011); return [a * p, -(z * cp + b * sp) * p, b * cp - z * sp] }
  const face = (pts, k = 'a', virada = true, puxa = 0) => { const q = pts.map(olhar); const area = q.reduce((s, p, i) => { const n = q[(i + 1) % q.length]; return s + p[0] * n[1] - n[0] * p[1] }, 0); if (virada && area <= 0.01) return; faces.push({ q, k, fundo: q.reduce((s, p) => s + p[2], 0) / q.length - puxa }) }
  const caixa = (x, y, z, l, p, a, k, puxa) => {
    const v = (i, j, m) => [x + i * l, y + j * p, z + m * a]
    for (const f of [[[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], [[1, 1, 0], [0, 1, 0], [0, 1, 1], [1, 1, 1]], [[0, 1, 0], [0, 0, 0], [0, 0, 1], [0, 1, 1]], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], [[0, 1, 0], [1, 1, 0], [1, 0, 0], [0, 0, 0]]]) face(f.map((c) => v(...c)).reverse(), k, true, puxa)
  }
  /** Tubo no eixo dado, com raio que pode mudar. eixo 'y' aponta para quem olha. */
  const tubo = (c, eixo, r1, r2, comp, k, n = 24, puxa = 0) => {
    const pt = (r, d, i) => { const [a, b] = giro((i / n) * 2 * Math.PI); return eixo === 'y' ? [c[0] + r * a, c[1] - d, c[2] + r * b] : [c[0] + r * a, c[1] + r * b, c[2] + d] }
    for (let i = 0; i < n; i++) { const f = [pt(r1, 0, i), pt(r1, 0, i + 1), pt(r2, comp, i + 1), pt(r2, comp, i)]; face(eixo === 'y' ? f.reverse() : f.reverse(), k, true, puxa) }
    const t = Array.from({ length: n }, (_, i) => pt(r2, comp, i)); face(t.reverse(), `${k} tampa`, true, puxa + 0.5)
  }
  const linha = (pts, k, puxa = 0) => { const q = pts.map(olhar); faces.push({ q, k, aberta: true, fundo: q.reduce((s, p) => s + p[2], 0) / q.length - puxa }) }
  const sair = () => {
    const xs = faces.flatMap((f) => f.q.map((p) => p[0])); const ys = faces.flatMap((f) => f.q.map((p) => p[1])); const m = 10; const n = (v) => Math.round(v * 10) / 10
    const x0 = Math.min(...xs) - m; const y0 = Math.min(...ys) - m
    faces.sort((a, b) => b.fundo - a.fundo)
    return { v: `0 0 ${Math.ceil(Math.max(...xs) + m - x0)} ${Math.ceil(Math.max(...ys) + m - y0)}`, f: faces.map((f) => [f.k, `M${f.q.map((p) => `${n(p[0] - x0)} ${n(p[1] - y0)}`).join('L')}${f.aberta ? '' : 'z'}`]) }
  }
  return { face, caixa, tubo, linha, sair }
}

function impressora() {
  const c = cena(-0.62, 0.42)
  c.caixa(-70, -70, 0, 140, 150, 14, 'a', -200); c.caixa(-96, 5, 0, 26, 26, 14, 'a'); c.caixa(70, 5, 0, 26, 26, 14, 'a')
  c.caixa(-92, 8, 14, 16, 18, 170, 'a'); c.caixa(76, 8, 14, 16, 18, 170, 'a'); c.caixa(-92, 8, 184, 184, 18, 14, 'a')
  c.caixa(-10, -76, 14, 20, 156, 5, 'a', -160); c.caixa(-58, -66, 22, 116, 116, 6, 'a', -120)
  for (let i = 1; i < 6; i++) { const t = -58 + (116 * i) / 6; c.linha([[t, -66, 28.4], [t, 50, 28.4]], 'c', -110); c.linha([[-58, -66 + (116 * i) / 6, 28.4], [58, -66 + (116 * i) / 6, 28.4]], 'c', -110) }
  c.caixa(-22, -30, 28, 44, 44, 44, 'b', 10)
  for (let i = 1; i < 5; i++) { const z = 28 + i * 8.8; c.linha([[-22, -30, z], [22, -30, z], [22, 14, z]], 'b fina', 60) }
  c.caixa(-100, -2, 118, 200, 9, 13, 'a', 20); c.caixa(-20, -24, 98, 40, 24, 42, 'a', 60); c.tubo([0, -26, 119], 'y', 13, 13, 3, 'a', 20, 90); c.tubo([0, -30, 119], 'y', 6, 6, 1, 'b', 14, 100)
  c.caixa(-7, -16, 84, 14, 12, 14, 'a', 60); c.face([[-4, -11, 84], [4, -11, 84], [0, -11, 75]].reverse(), 'b', false, 70)
  c.caixa(-112, -4, 112, 20, 22, 24, 'a', 30); c.caixa(-58, -104, 0, 74, 30, 12, 'a', 60); c.face([[-52, -98, 12.4], [-4, -98, 12.4], [-4, -80, 12.4], [-52, -80, 12.4]], 'b', false, 80); c.tubo([6, -89, 12], 'z', 6, 6, 4, 'a', 16, 80)
  c.linha(Array.from({ length: 26 }, (_, i) => { const t = i / 25; return [-14 + 78 * t, 6, 140 + Math.sin(t * Math.PI) * 52 + 44 * t] }), 'b', 30)
  return c.sair()
}
function camera() {
  const c = cena(0.55, 0.3)
  c.caixa(-100, 0, 0, 200, 62, 112, 'a', -60); c.caixa(-104, -14, 0, 44, 20, 106, 'a', 0)
  c.caixa(-38, -8, 112, 76, 66, 16, 'a', -10); c.caixa(-28, -4, 128, 56, 56, 16, 'a', -6); c.caixa(-15, 6, 144, 30, 34, 5, 'a', -4)
  c.tubo([-72, 24, 112], 'z', 19, 19, 13, 'a', 22); c.tubo([-72, 24, 125], 'z', 11, 11, 5, 'b', 18, 4); c.tubo([72, 26, 112], 'z', 21, 21, 16, 'a', 24); c.tubo([72, 26, 128], 'z', 14, 14, 4, 'a', 20, 4)
  c.tubo([12, 0, 55], 'y', 57, 57, 14, 'a', 36, 40); c.tubo([12, -14, 55], 'y', 52, 50, 34, 'a', 36, 60); c.tubo([12, -48, 55], 'y', 54, 54, 20, 'a', 36, 90); c.tubo([12, -68, 55], 'y', 50, 47, 26, 'a', 36, 120)
  const aro = (r, y, k) => c.linha(Array.from({ length: 41 }, (_, i) => { const [a, b] = giro((i / 40) * 2 * Math.PI); return [12 + r * a, y, 55 + r * b] }), k, 190)
  aro(41, -94, 'b'); aro(33, -93, 'a'); aro(24, -92, 'b'); aro(13, -91, 'a')
  c.face(Array.from({ length: 24 }, (_, i) => { const [a, b] = giro((i / 24) * 2 * Math.PI); return [12 + 24 * a, -92, 55 + 24 * b] }), 'b vidro', false, 185)
  c.caixa(-94, -15, 78, 16, 2, 16, 'a', 40); c.caixa(76, -2, 84, 16, 3, 12, 'b', 20)
  return c.sair()
}
const chao = (c, m, passos, k) => { for (let i = 0; i <= passos; i++) { const t = -m + (2 * m * i) / passos; c.linha([[t, -m, 0], [t, m, 0]], k, -500); c.linha([[-m, t, 0], [m, t, 0]], k, -500) } }
function peca() {
  const c = cena(-0.7, 0.5); chao(c, 100, 8, 'c'); c.caixa(-62, -62, 0, 124, 124, 5, 'a', -90)
  const perfil = [[26, 0], [36, 16], [44, 36], [42, 58], [30, 80], [21, 96], [22, 108], [31, 122]]; const n = 14
  for (let j = 0; j < perfil.length - 1; j++) for (let i = 0; i < n; i++) { const p = (q, k) => { const [a, b] = giro(((k + j * 0.0 + q * 0.5) / n) * 2 * Math.PI); return [perfil[j + q][0] * a, perfil[j + q][0] * b, 5 + perfil[j + q][1]] }; for (const f of [[p(0, i), p(0, i + 1), p(1, i)], [p(0, i + 1), p(1, i + 1), p(1, i)]]) c.face(f.reverse(), 'b', true) }
  return c.sair()
}
function mesa() {
  const c = cena(-0.78, 0.5); const m = 60; const a = 74
  c.caixa(-m, -m, 0, 2 * m, 2 * m, 14, 'a', -90)
  for (let i = 1; i < 10; i++) { const t = -m + 8 + ((2 * m - 16) * i) / 10; c.linha([[t, -m + 8, 14.4], [t, m - 8, 14.4]], 'a', -60) }
  for (const [x, y] of [[-m, -m], [m, -m], [m, m], [-m, m]]) c.linha([[x, y, 14], [x, y, a]], 'c'); c.linha([[-m, -m, a], [m, -m, a], [m, m, a], [-m, m, a], [-m, -m, a]], 'c')
  return c.sair()
}
const r = { impressora: impressora(), camera: camera(), peca: peca(), mesa: mesa() }
// Junta trechos seguidos do mesmo tipo quando são só linhas, para o arquivo ficar menor.
for (const d of Object.values(r)) d.f = d.f.reduce((l, [k, p]) => { const u = l.at(-1); if (u && u[0] === k && !p.endsWith('z') && !u[1].endsWith('z')) u[1] += p; else l.push([k, p]); return l }, [])
fs.writeFileSync('src/lib/desenhos.js', `// Gerado por scripts/desenhos.mjs. Não edite à mão.\nexport const DESENHOS = ${JSON.stringify(r)}\n`)
const css = `<style>body{background:#12161c;display:flex;gap:30px}svg{height:330px;filter:drop-shadow(0 0 14px #1e66ff88)}path{fill:#0e2136b0;stroke:#58a9e8;stroke-width:1.1;stroke-linejoin:round}.b{fill:#2f8fe855;stroke:#9ad8ff}.c{stroke:#58a9e855;fill:none}.fina{stroke-width:.6}</style>`
if (process.argv[2]) fs.writeFileSync(process.argv[2], css + Object.values(r).map((d) => `<svg viewBox="${d.v}">${d.f.map(([k, p]) => `<path class="${k}" d="${p}"${p.endsWith('z') ? '' : ' fill="none" style="fill:none"'}/>`).join('')}</svg>`).join(''))
