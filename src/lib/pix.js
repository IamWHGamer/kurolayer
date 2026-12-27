// Pix "copia e cola" com valor, montado aqui mesmo, sem banco no meio e sem taxa.
// Segue o Manual do BR Code do Banco Central.
export const TIPOS_PIX = { cpf: 'CPF', cnpj: 'CNPJ', telefone: 'Celular', email: 'E-mail', aleatoria: 'Chave aleatória' }

const digitos = (v) => String(v || '').replace(/\D/g, '')
// Desde 2026 o CNPJ também pode ter letras. A conta do dígito é a mesma, usando o código da letra.
function confere(v, pesos) {
  for (const p of pesos) {
    const s = p.reduce((t, x, i) => t + (v.charCodeAt(i) - 48) * x, 0); const r = s % 11
    if (Number(v[p.length]) !== (r < 2 ? 0 : 11 - r)) return false
  }
  return true
}
const cpfOk = (d) => d.length === 11 && !/^(\d)\1+$/.test(d) && confere(d, [[10, 9, 8, 7, 6, 5, 4, 3, 2], [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]])
const cnpjOk = (d) => /^[A-Z0-9]{12}\d\d$/.test(d) && !/^(.)\1+$/.test(d) && confere(d, [[5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2], [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]])

/** Que tipo de chave parece ser. CPF e celular têm 11 números, por isso a pessoa pode corrigir. */
export function adivinharTipo(v) {
  const t = String(v || '').trim(); const d = digitos(t)
  if (!t) return ''
  if (t.includes('@')) return 'email'
  if (/^[0-9a-f]{8}-?([0-9a-f]{4}-?){3}[0-9a-f]{12}$/i.test(t)) return 'aleatoria'
  if (/^\+|\(/.test(t)) return 'telefone'
  if (cpfOk(d)) return 'cpf'
  if (cnpjOk(t.replace(/[^\w]/g, '').toUpperCase())) return 'cnpj'
  return d.length >= 10 && d.length <= 13 ? 'telefone' : ''
}

/** A chave do jeito que o banco espera, ou null se não parece certa. */
export function chavePix(v, tipo) {
  const t = String(v || '').trim(); const d = digitos(t)
  switch (tipo || adivinharTipo(t)) {
    case 'cpf': return cpfOk(d) ? d : null
    case 'cnpj': { const c = t.replace(/[^\w]/g, '').toUpperCase(); return cnpjOk(c) ? c : null }
    case 'telefone': { const n = d.length > 11 && d.startsWith('55') ? d.slice(2) : d; return /^[1-9]\d9?\d{8}$/.test(n) ? `+55${n}` : null }
    case 'email': return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t) && t.length <= 77 ? t.toLowerCase() : null
    case 'aleatoria': { const h = t.replace(/-/g, '').toLowerCase(); return /^[0-9a-f]{32}$/.test(h) ? h.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5') : null }
    default: return null
  }
}

export function crc16(t) {
  let c = 0xffff
  for (let i = 0; i < t.length; i++) { c ^= t.charCodeAt(i) << 8; for (let b = 0; b < 8; b++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff }
  return c.toString(16).toUpperCase().padStart(4, '0')
}
const campo = (id, v) => `${id}${String(v.length).padStart(2, '0')}${v}`
const simples = (t, max) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 .-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max).trim()

/** valor em centavos. Devolve null quando falta algum dado. */
export function pixCopiaCola({ chave, tipo, nome, cidade, valor, codigo }) {
  const k = chavePix(chave, tipo); const n = simples(nome, 25); const c = simples(cidade, 15)
  if (!k || !n || !c) return null
  const id = String(codigo || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***'
  const t = campo('00', '01') + campo('26', campo('00', 'br.gov.bcb.pix') + campo('01', k)) + campo('52', '0000') + campo('53', '986')
    + (valor > 0 ? campo('54', (valor / 100).toFixed(2)) : '') + campo('58', 'BR') + campo('59', n) + campo('60', c) + campo('62', campo('05', id)) + '6304'
  return t + crc16(t)
}
