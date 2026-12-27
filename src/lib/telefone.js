/** Só os números, sempre do mesmo jeito: DDD + número, sem +55 e com o 9 dos celulares. É isso que permite achar a pessoa. */
export function soFone(v) {
  let n = String(v ?? '').replace(/\D/g, ''); const fora = /^\s*\+(?!55)/.test(String(v ?? ''))
  if (fora) return n.slice(0, 15)
  if ((n.length === 12 || n.length === 13) && n.startsWith('55')) n = n.slice(2)
  if (n.length === 11 && n[0] === '0' || n.length === 12 && n[0] === '0') n = n.slice(1)
  if (n.length === 10 && /[6-9]/.test(n[2])) n = `${n.slice(0, 2)}9${n.slice(2)}`
  return n.slice(0, 15)
}
/** Número completo o bastante para identificar alguém. */
export const foneCompleto = (v) => soFone(v).length >= 10
export function mostraFone(v) {
  const n = soFone(v)
  if (n.length === 11) return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`
  if (n.length === 10) return `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`
  return n.length > 11 ? `+${n}` : n
}
export const linkZap = (v) => { const n = soFone(v); return n.length < 10 ? null : `https://wa.me/${n.length <= 11 ? '55' + n : n}` }
/** O campo antigo era um só, "WhatsApp ou e-mail". Aqui vira os dois. */
export function separarContato(v) {
  const t = String(v ?? '').trim(); const email = t.match(/[^\s@,;<>()]+@[^\s@,;<>()]+\.[^\s@,;<>()]+/)?.[0].toLowerCase() || ''
  const resto = t.replace(/[^\s@,;<>()]+@[^\s@,;<>()]+/, ''); return { telefone: foneCompleto(resto) ? soFone(resto) : '', email }
}
export const CAMPOS_CLIENTE = ['nome', 'telefone', 'email', 'cep', 'endereco', 'bairro', 'cidade', 'uf', 'notas']
export const enderecoDe = (c) => [c.endereco, c.bairro, [c.cidade, c.uf].filter(Boolean).join('/'), c.cep && `CEP ${c.cep}`].filter(Boolean).join(', ')
