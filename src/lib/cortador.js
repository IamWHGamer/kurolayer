// Percebe quando alguém começa e termina de falar, comparando com o barulho do lugar.
export class Cortador {
  constructor(taxa, { fim = 0.75, minimo = 0.3, maximo = 13 } = {}) { Object.assign(this, { taxa, fim, minimo, maximo }); this.barulho = 0.004; this.zerar() }
  zerar() { this.antes = []; this.antesN = 0; this.fala = null; this.falaN = 0; this.quieto = 0; this.voz = 0; this.nivel = 0 }
  /** Recebe um pedaço de som. Devolve a fala inteira quando ela termina. */
  por(b) {
    let e = 0; for (let i = 0; i < b.length; i++) e += b[i] * b[i]; const v = Math.sqrt(e / b.length); const seg = b.length / this.taxa; this.nivel = v
    const corte = Math.max(0.007, this.barulho * (this.fala ? 2 : 2.8))
    // O barulho de fundo desce rápido e sobe devagar, para a própria fala não virar "fundo".
    this.barulho = v < this.barulho ? this.barulho * 0.7 + v * 0.3 : Math.min(0.05, this.barulho + (v - this.barulho) * (this.fala ? 0.004 : 0.03))
    if (!this.fala) {
      this.antes.push(b.slice()); this.antesN += b.length; while (this.antesN > this.taxa * 0.45 && this.antes.length > 1) this.antesN -= this.antes.shift().length
      if (v > corte) { this.fala = this.antes; this.falaN = this.antesN; this.antes = []; this.antesN = 0; this.voz = seg; this.quieto = 0 }
      return null
    }
    this.fala.push(b.slice()); this.falaN += b.length
    if (v > corte) { this.voz += seg; this.quieto = 0 } else this.quieto += seg
    if (this.quieto < this.fim && this.falaN < this.taxa * this.maximo) return null
    const junto = new Float32Array(this.falaN); let i = 0; for (const p of this.fala) { junto.set(p, i); i += p.length }
    const vale = this.voz >= this.minimo; this.zerar(); return vale ? junto : null
  }
}
export function paraBase64(f) { const u = new Uint8Array(f.length * 2); const d = new DataView(u.buffer); for (let i = 0; i < f.length; i++) d.setInt16(i * 2, Math.max(-1, Math.min(1, f[i])) * 32767, true); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s) }
