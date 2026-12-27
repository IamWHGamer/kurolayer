// Prova de identidade entre o iPhone e o PC. A chave de acesso nunca viaja depois do primeiro login:
// o PC prova que a conhece antes de o iPhone falar com ele, e cada pedido do iPhone vai assinado.
// SHA-256 escrito aqui porque o crypto.subtle pode não existir dentro do app do iPhone.
const K = new Uint32Array(64); const H0 = new Uint32Array(8)
{
  const parte = (x) => ((x - Math.floor(x)) * 4294967296) >>> 0
  for (let n = 2, i = 0; i < 64; n++) { let primo = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) { primo = false; break } if (primo) { if (i < 8) H0[i] = parte(Math.sqrt(n)); K[i++] = parte(Math.cbrt(n)) } }
}
const bytes = (t) => (typeof t === 'string' ? new TextEncoder().encode(t) : t)
export const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
export function sha256(dado) {
  const m = bytes(dado); const n = ((m.length + 9 + 63) >> 6) << 6; const b = new Uint8Array(n); b.set(m); b[m.length] = 128
  const v = new DataView(b.buffer); v.setUint32(n - 8, Math.floor(m.length / 536870912)); v.setUint32(n - 4, (m.length << 3) >>> 0)
  const h = Uint32Array.from(H0); const w = new Uint32Array(64); const g = (x, k) => (x >>> k) | (x << (32 - k))
  for (let p = 0; p < n; p += 64) {
    for (let i = 0; i < 16; i++) w[i] = v.getUint32(p + i * 4)
    for (let i = 16; i < 64; i++) { const a = w[i - 15]; const c = w[i - 2]; w[i] = w[i - 16] + (g(a, 7) ^ g(a, 18) ^ (a >>> 3)) + w[i - 7] + (g(c, 17) ^ g(c, 19) ^ (c >>> 10)) }
    let [A, B, C, D, E, F, G, I] = h
    for (let i = 0; i < 64; i++) {
      const t1 = (I + (g(E, 6) ^ g(E, 11) ^ g(E, 25)) + ((E & F) ^ (~E & G)) + K[i] + w[i]) | 0; const t2 = ((g(A, 2) ^ g(A, 13) ^ g(A, 22)) + ((A & B) ^ (A & C) ^ (B & C))) | 0
      I = G; G = F; F = E; E = (D + t1) | 0; D = C; C = B; B = A; A = (t1 + t2) | 0
    }
    h[0] += A; h[1] += B; h[2] += C; h[3] += D; h[4] += E; h[5] += F; h[6] += G; h[7] += I
  }
  const r = new Uint8Array(32); const rv = new DataView(r.buffer); h.forEach((x, i) => rv.setUint32(i * 4, x)); return r
}
export function hmac(chave, texto) {
  let k = bytes(chave); if (k.length > 64) k = sha256(k)
  const m = bytes(texto); const a = new Uint8Array(64 + m.length).fill(0x36, 0, 64); const b = new Uint8Array(96).fill(0x5c, 0, 64)
  k.forEach((x, i) => { a[i] ^= x; b[i] ^= x }); a.set(m, 64); b.set(sha256(a), 64); return hex(sha256(b))
}
/** A chave das assinaturas é o resumo do token, que é só o que o PC guarda. */
export const chaveDe = (token) => hex(sha256(token))
export const quemE = (chave) => hex(sha256(`quem|${chave}`)).slice(0, 32)
export const textoDoPC = (sorteio, hora) => `pc|${sorteio}|${hora}`
export const textoDoPedido = (metodo, caminho, hora, sorteio) => `pedido|${metodo}|${caminho}|${hora}|${sorteio}`
export const sortear = () => hex(crypto.getRandomValues(new Uint8Array(16)))
