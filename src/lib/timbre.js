// As vozes do Kuro, separadas pelo tom medido de cada uma. A primeira de cada grupo é a que ele usa se a pessoa não escolher outra.
export const TIMBRES = [
  { id: 8, genero: 'masculina', nome: 'Média' }, { id: 7, genero: 'masculina', nome: 'Leve' }, { id: 9, genero: 'masculina', nome: 'Grave' }, { id: 6, genero: 'masculina', nome: 'Bem grave' },
  { id: 5, genero: 'neutra', nome: 'Clara' }, { id: 4, genero: 'neutra', nome: 'Suave' },
  { id: 2, genero: 'feminina', nome: 'Média' }, { id: 3, genero: 'feminina', nome: 'Leve' }, { id: 0, genero: 'feminina', nome: 'Clara' }, { id: 1, genero: 'feminina', nome: 'Aguda' },
]
export const timbreDe = ({ genero, timbre }) => TIMBRES.find((t) => t.genero === genero && t.id === timbre) || TIMBRES.find((t) => t.genero === genero) || TIMBRES[0]
/** Símbolos viram palavras antes de falar. */
export const porExtenso = (t) => String(t || '').replace(/R\$\s?([\d.]+)(?:,(\d\d))?/g, (_, r, c) => { const n = Number(r.replace(/\./g, '')); return `${n} ${n === 1 ? 'real' : 'reais'}${Number(c) ? ` e ${Number(c)} centavos` : ''}` }).replace(/(\d)\s?%/g, '$1 por cento').replace(/\b(\d+) h\b/g, (_, n) => `${n} ${n === '1' ? 'hora' : 'horas'}`).replace(/\b(\d+) min\b/g, (_, n) => `${n} ${n === '1' ? 'minuto' : 'minutos'}`).replace(/#0*(\d)/g, '$1').replace(/\s+/g, ' ').trim()

// Reserva: a voz do próprio aparelho, para quando a do Kuro não responder.
const ELE = /daniel|felipe|antonio|antônio|joaquim|ricardo|eddy|reed|rocko|grandpa|\bmale|masculin/i; const ELA = /maria|luciana|francisca|heloisa|joana|catarina|fernanda|camila|vitoria|flo\b|sandy|shelley|grandma|female|feminin/i
export const generoDe = (nome) => (ELA.test(nome) ? 'feminina' : ELE.test(nome) ? 'masculina' : '')
export function escolherVoz(lista, genero = 'masculina') {
  const l = [...lista].sort((a, b) => /pt.BR/i.test(b.lang) - /pt.BR/i.test(a.lang)); const de = (g) => l.find((v) => generoDe(v.name) === g); const ele = de('masculina'); const ela = de('feminina')
  if (genero === 'neutra') return ela ? { voz: ela, tom: 0.8 } : { voz: ele || l[0] || null, tom: ele ? 1.25 : 1 }
  if (genero === 'feminina') return ela ? { voz: ela, tom: 1 } : { voz: ele || l[0] || null, tom: ele ? 1.5 : 1 }
  return ele ? { voz: ele, tom: 1 } : { voz: ela || l[0] || null, tom: ela ? 0.6 : 1 }
}
