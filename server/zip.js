// Leitor de zip pequeno. Serve para .3mf (Bambu) e .xlsx (planilhas), que por dentro são zips.
import zlib from 'node:zlib'

/** Devolve { nomes, ler(nome) }. Lê só o arquivo pedido, sem abrir o resto. */
export function abrirZip(b) {
  let fim = b.length - 22
  while (fim >= 0 && b.readUInt32LE(fim) !== 0x06054b50) fim--
  if (fim < 0) throw new Error('não é um zip')
  const n = b.readUInt16LE(fim + 10); let p = b.readUInt32LE(fim + 16); const itens = new Map()
  for (let i = 0; i < n; i++) {
    if (b.readUInt32LE(p) !== 0x02014b50) throw new Error('zip com defeito')
    const nome = b.toString('utf8', p + 46, p + 46 + b.readUInt16LE(p + 28)).replace(/\\/g, '/')
    itens.set(nome, { metodo: b.readUInt16LE(p + 10), tamanho: b.readUInt32LE(p + 20), inicio: b.readUInt32LE(p + 42) })
    p += 46 + b.readUInt16LE(p + 28) + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32)
  }
  return {
    nomes: [...itens.keys()],
    ler(nome, limite = 64 * 1024 * 1024) {
      const i = itens.get(nome); if (!i) return null
      const d = i.inicio + 30 + b.readUInt16LE(i.inicio + 26) + b.readUInt16LE(i.inicio + 28); const dados = b.subarray(d, d + i.tamanho)
      if (i.metodo === 0) return dados
      if (i.metodo === 8) return zlib.inflateRawSync(dados, { maxOutputLength: limite })
      throw new Error('compactação desconhecida')
    },
  }
}

export const semXml = (t) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, '&')
