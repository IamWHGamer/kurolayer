// As cores do app a partir de duas escolhas: a cor da marca e a cor do fundo.
// O resto é calculado para o texto continuar legível com qualquer combinação.
export const corOk = (v) => /^#[0-9a-f]{6}$/i.test(v || '')
export const PALETAS = {
  ashiko: ['3D Ashiko', '#1e66ff', '#0d0f12'], grafite: ['Cinza macio', '#2456d6', '#1b1e26'], dia: ['Dia claro', '#1537d1', '#fafbfd'], oficina: ['Bico aceso', '#f08030', '#211e20'], floresta: ['Verde noite', '#23925f', '#1a211e'],
  roxo: ['Roxo', '#7c55dc', '#201d29'], noite: ['Preto', '#1f5fd0', '#080a14'], claro: ['Cinza e preto', '#22252b', '#f1f3f5'], papel: ['Papel e laranja', '#c9500c', '#f7f3ec'],
}

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
export const misturar = (a, b, q) => { const x = rgb(a); const y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * q).toString(16).padStart(2, '0')).join('') }
const luz = (h) => { const [r, g, b] = rgb(h).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
export const contraste = (a, b) => { const x = luz(a); const y = luz(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
export const textoSobre = (c) => (contraste(c, '#ffffff') >= 4.5 || contraste(c, '#ffffff') > contraste(c, '#0b0b0d') ? '#ffffff' : '#0b0b0d')
/** Aproxima a cor do texto até dar para ler em cima dos fundos. */
function legivel(c, alvo, fundos, minimo = 4.6) { for (let q = 0; q <= 1; q += 0.05) { const x = misturar(c, alvo, q); if (fundos.every((f) => contraste(x, f) >= minimo)) return x } return alvo }

/** O tema da casa tem os valores exatos do DESIGN.md. Os outros são calculados. */
const CASA = {
  '--fundo': '#0d0f12', '--folha': '#161b22', '--suave': '#1c212b', '--linha': '#212836', '--borda': '#3b465a', '--forte': '#0f1217', '--lado': '#0f1318', '--lado-t': '#c9d1dd', '--ativo': '#17233a', '--ativo-t': '#6ba0ff', '--ladrilho': '#1c212b',
  '--cheia': '#1e66ff', '--sobre-cheia': '#ffffff', '--peso': '400', '--tinta': '#e8ecf2', '--tinta2': '#98a3b5', '--gema': '#1e66ff', '--sobre': '#ffffff', '--petroleo': '#6ba0ff', '--realce': '#152544', '--gema2': '#1a59e0',
  '--verde': '#43d17f', '--vermelho': '#ff6b66', '--azul': '#6ba0ff', '--ambar': '#ff9f43', '--ciano': '#00d2ff', '--roxo': '#b794f6', esquema: 'dark',
}
export function variaveis({ cor, fundo } = {}) {
  const c = corOk(cor) ? cor : PALETAS.ashiko[1]; const f = corOk(fundo) ? fundo : PALETAS.ashiko[2]
  if (c.toLowerCase() === '#1e66ff' && f.toLowerCase() === '#0d0f12') return { ...CASA }
  const claro = contraste(f, '#101218') > contraste(f, '#ffffff'); const medio = contraste(f, claro ? '#15171c' : '#dfe2e9') < 7
  // No escuro o texto é cinza bem claro, não branco: com astigmatismo, branco puro no preto espalha e embaça.
  // Fundo de tom médio: letra no preto ou branco puro, e os cartões se afastam dela em vez de chegar perto.
  const tinta = medio ? (claro ? '#000000' : '#ffffff') : claro ? '#15171c' : '#dfe2e9'; const longe = claro ? '#ffffff' : '#000000'
  const folha = medio ? misturar(f, longe, 0.12) : claro ? misturar(f, '#ffffff', 0.8) : misturar(f, tinta, 0.055); const suave = medio ? misturar(f, longe, 0.22) : misturar(f, tinta, claro ? 0.07 : 0.115); const fs = [f, folha, suave]
  const macio = !claro && textoSobre(c) === '#ffffff' && contraste('#eef1f7', c) >= 4.5 ? '#eef1f7' : textoSobre(c); const cheia = claro ? c : misturar(c, f, 0.2)
  return {
    '--fundo': f, '--folha': folha, '--suave': suave, '--linha': misturar(f, tinta, claro ? 0.14 : 0.15), '--borda': misturar(f, tinta, 0.36), '--forte': claro ? misturar(f, '#ffffff', 0.5) : misturar(f, '#000000', 0.25),
    '--lado': claro ? misturar(c, '#000000', 0.74) : misturar(f, '#000000', 0.25), '--lado-t': claro ? '#ffffff' : tinta, '--ativo': claro ? '#ffffff' : misturar(f, tinta, 0.17), '--ativo-t': claro ? '#10131f' : tinta, '--ladrilho': claro ? '#ffffff' : '#e3e6ed',
    '--cheia': cheia, '--sobre-cheia': textoSobre(cheia) === '#ffffff' && !claro ? '#eef1f7' : textoSobre(cheia), '--peso': claro ? '400' : '450',
    '--tinta': tinta, '--tinta2': legivel(misturar(tinta, f, 0.36), tinta, fs, 5), '--gema': c, '--sobre': macio, '--petroleo': legivel(c, tinta, fs), '--realce': misturar(folha, c, claro ? 0.13 : 0.26), '--gema2': misturar(c, textoSobre(c) === '#ffffff' ? '#000000' : '#ffffff', 0.16),
    '--verde': legivel(claro ? '#0f7a4b' : '#55cf95', tinta, fs), '--vermelho': legivel(claro ? '#b3261e' : '#ff857b', tinta, fs), '--azul': legivel(claro ? '#0b6480' : '#7fd3ec', tinta, fs), '--ambar': legivel(claro ? '#9a4b00' : '#ff9f43', tinta, fs), '--ciano': legivel(claro ? '#006d8a' : '#4fd8f5', tinta, fs), '--roxo': legivel(claro ? '#6a3fc4' : '#b794f6', tinta, fs), esquema: claro ? 'light' : 'dark',
  }
}
