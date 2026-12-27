// Gera o logo sem fundo e o ícone em todos os tamanhos a partir de recursos/logo-original.webp.
// Uso: npx electron recursos/gerar-icones.cjs
const { app, BrowserWindow } = require('electron')
const fs = require('fs'); const path = require('path')
const r = (n) => path.join(__dirname, n)

function desenhar(url) {
  return new Promise((ok) => {
    const i = new Image(); i.onload = () => {
      const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0)
      const W = c.width; const H = c.height; const im = x.getImageData(0, 0, W, H); const d = im.data; const visto = new Uint8Array(W * H)
      // Só o preto ligado à borda é fundo. O contorno preto de dentro das garras fica.
      const pilha = []; for (let k = 0; k < W; k++) pilha.push(k, (H - 1) * W + k); for (let k = 0; k < H; k++) pilha.push(k * W, k * W + W - 1)
      while (pilha.length) {
        const p = pilha.pop(); if (visto[p]) continue; const m = Math.max(d[p * 4], d[p * 4 + 1], d[p * 4 + 2]); if (m > 120) continue
        visto[p] = 1; d[p * 4 + 3] = m < 14 ? 0 : Math.min(255, Math.round((m / 160) * 255)); if (m >= 14) { d[p * 4] = 19; d[p * 4 + 1] = 72; d[p * 4 + 2] = 160 } if (m >= 90) continue
        const a = p % W; if (a > 0) pilha.push(p - 1); if (a < W - 1) pilha.push(p + 1); if (p >= W) pilha.push(p - W); if (p < W * (H - 1)) pilha.push(p + W)
      }
      x.putImageData(im, 0, 0)
      let x0 = W; let y0 = H; let x1 = 0; let y1 = 0; for (let y = 0; y < H; y++) for (let a = 0; a < W; a++) if (d[(y * W + a) * 4 + 3] > 40) { x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
      const L = Math.max(x1 - x0, y1 - y0) + 1; const q = document.createElement('canvas'); q.width = q.height = 640; const qx = q.getContext('2d'); qx.imageSmoothingQuality = 'high'
      qx.drawImage(c, x0 - (L - (x1 - x0)) / 2, y0 - (L - (y1 - y0)) / 2, L, L, 0, 0, 640, 640); window.logo = q
      ok(q.toDataURL('image/png'))
    }; i.src = url
  })
}
function icone(t, redondo) {
  const c = document.createElement('canvas'); c.width = c.height = t; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'
  if (redondo) { x.beginPath(); x.roundRect(0, 0, t, t, t * 0.22); x.clip() }
  x.fillStyle = '#070a16'; x.fillRect(0, 0, t, t); const m = t * (t <= 32 ? 0.06 : 0.13)
  // Pequeno, o azul da marca some no escuro: clareia para continuar visível perto do relógio.
  x.filter = t <= 48 ? 'brightness(1.6)' : 'brightness(1.2)'
  let f = window.logo; while (f.width > (t - 2 * m) * 2) { const q = document.createElement('canvas'); q.width = q.height = f.width / 2; const y = q.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(f, 0, 0, q.width, q.width); f = q }
  x.drawImage(f, m, m, t - 2 * m, t - 2 * m); return c.toDataURL('image/png')
}

app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false }); await w.loadURL('data:text/html,<p>'); const buf = (u) => Buffer.from(u.split(',')[1], 'base64')
  fs.writeFileSync(r('logo.png'), buf(await w.webContents.executeJavaScript(`(${desenhar})('data:image/webp;base64,${fs.readFileSync(r('logo-original.webp')).toString('base64')}')`)))
  const png = async (t, redondo) => buf(await w.webContents.executeJavaScript(`(${icone})(${t},${redondo})`))
  fs.writeFileSync(r('icon.png'), await png(512, true)); fs.writeFileSync(r('bandeja.png'), await png(32, true)); fs.writeFileSync(r('icone-ios.png'), await png(1024, false)); fs.writeFileSync(path.join(__dirname, '..', 'public', 'icone.png'), await png(128, true))
  const tam = [16, 24, 32, 48, 64, 128, 256]; const imgs = await Promise.all(tam.map((t) => png(t, true)))
  const cab = Buffer.alloc(6 + 16 * tam.length); cab.writeUInt16LE(1, 2); cab.writeUInt16LE(tam.length, 4); let pos = cab.length
  tam.forEach((t, i) => { const o = 6 + 16 * i; cab[o] = cab[o + 1] = t % 256; cab.writeUInt16LE(1, o + 4); cab.writeUInt16LE(32, o + 6); cab.writeUInt32LE(imgs[i].length, o + 8); cab.writeUInt32LE(pos, o + 12); pos += imgs[i].length })
  fs.writeFileSync(r('icon.ico'), Buffer.concat([cab, ...imgs])); app.quit()
})
