// Movimento do celular: arrastar para o lado troca de aba, e o realce dos atalhos desliza até o escolhido.
// Com o dedo na tela, a página anda junto com ele. Ao soltar, uma mola termina na velocidade do gesto.
import { useEffect, useLayoutEffect, useRef } from 'react'
import { flushSync } from 'react-dom'

const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const FORA = 'dialog, input[type=range], input:focus, textarea:focus, canvas, [contenteditable], .editor'
const elastico = (d) => Math.sign(d) * (Math.sqrt(1 + Math.abs(d) * 6) - 1) * 1.6
/** O toque começou numa faixa que ainda rola para esse lado? Então o gesto é dela. No fim da faixa, volta a ser da aba. */
function rolaDeLado(el, ate, lado) { for (let e = el; e && e !== ate; e = e.parentElement) if (e.scrollWidth > e.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(e).overflowX) && (lado > 0 ? e.scrollLeft < e.scrollWidth - e.clientWidth - 2 : e.scrollLeft > 2)) return true; return false }

/**
 * abas: ids na ordem da barra ('menu' abre o painel). indice: onde estamos.
 * preparar(id) monta a página vizinha; escolher(id) troca de vez.
 */
export function useDeslizar({ ativo, abas, indice, menu, chave, ordem, preparar, escolher }) {
  const caixa = useRef(); const P = useRef(); P.current = { ativo, abas, indice, menu, preparar, escolher }
  const g = useRef(null); const antes = useRef(null)

  const limpar = () => {
    const s = g.current; if (!s) return; cancelAnimationFrame(s.raf); g.current = null
    for (const e of [s.pagina, s.vizinha, s.painel]) if (e) { e.style.transform = ''; e.style.transition = '' }
    if (s.fundo) s.fundo.style.backgroundColor = ''
    if (s.marca) s.marca.style.transform = `translateX(${P.current.indice * 100}%)`
    delete caixa.current?.dataset.arrastando
  }

  // Mudou de tela por um toque: a nova entra vindo do lado em que ela fica.
  useLayoutEffect(() => {
    const a = antes.current; antes.current = { chave, ordem }; if (g.current) { limpar(); P.current.preparar(null) }
    if (!ativo || !a || a.chave === chave || a.arrastou === chave) return
    const p = caixa.current?.querySelector('main > .pagina:not(.vizinha)'); const d = Math.sign(ordem - a.ordem)
    p?.animate(calmo() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: `translateX(${d * 32}px)` }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' })
  }, [chave, ativo]) // eslint-disable-line

  useEffect(() => {
    const c = caixa.current; if (!c || !ativo) return
    let toque = null

    const pintar = (s, x) => {
      s.x = x; const t = (e, v) => { if (e) e.style.transform = `translateX(${v}px)` }
      if (s.modo === 'pagina') { t(s.pagina, x); t(s.vizinha, x + s.lado * s.L) } else if (s.modo === 'borda') t(s.pagina, x)
      else { const p = s.modo === 'abre' ? s.L + x : x; t(s.painel, Math.max(0, p)); s.fundo.style.backgroundColor = `rgb(5 4 6 / ${0.72 * (1 - Math.min(1, Math.max(0, p / s.L)))})` }
      if (s.marca && s.modo !== 'borda') s.marca.style.transform = `translateX(${(s.de - x / s.L * (s.passo || 1)) * 100}%)`
    }
    const comecar = (lado) => {
      const { abas: l, indice: i, menu: m, preparar: prep } = P.current; const principal = c.querySelector('.palco > main'); const alvo = l[i + lado]
      const s = { lado, alvo, L: principal.clientWidth, de: i, x: 0, v: 0, principal, pagina: principal.querySelector('.pagina:not(.vizinha)'), marca: c.querySelector('.marcador') }
      s.pagina?.getAnimations().forEach((a) => a.cancel()); c.dataset.arrastando = ''
      if (m) { s.modo = lado < 0 ? 'fecha' : 'borda'; if (s.modo === 'fecha') s.passo = i - m.volta; else s.pagina = null } else if (!alvo) s.modo = 'borda'
      else { s.modo = alvo === 'menu' ? 'abre' : 'pagina'; flushSync(() => prep(alvo)) }
      if (s.modo === 'abre' || s.modo === 'fecha') { s.fundo = c.querySelector('.mais'); s.painel = s.fundo?.firstElementChild; if (!s.painel) s.modo = 'borda'; else { s.fundo.getAnimations({ subtree: true }).forEach((a) => a.cancel()); s.painel.style.transition = 'none' } }
      if (s.modo === 'pagina') { s.vizinha = principal.querySelector('.vizinha'); if (s.vizinha) s.vizinha.style.top = `${s.pagina.offsetTop + principal.scrollTop}px` }
      g.current = s; return s
    }
    const terminar = (s, foi) => {
      const { escolher: vai, preparar: prep } = P.current
      if (!foi) { limpar(); flushSync(() => prep(null)); return }
      // A vizinha já montada vira a página atual, sem carregar de novo.
      if (s.modo === 'pagina') { const topo = s.vizinha?.getBoundingClientRect().top; antes.current = { ...antes.current, arrastou: s.alvo }; g.current = null; flushSync(() => vai(s.alvo)); g.current = s; limpar(); if (s.vizinha) { s.vizinha.style.top = ''; const d = topo - s.vizinha.getBoundingClientRect().top; if (Math.abs(d) > 1 && !calmo()) s.vizinha.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }) } } else { g.current = null; flushSync(() => (s.modo === 'fecha' ? prep(null) : vai('menu'))); g.current = s; limpar() }
    }
    const soltar = (s, v, volta) => {
      const frente = -s.lado * v; const feito = (-s.lado * s.x) / s.L
      const foi = !volta && s.modo !== 'borda' && frente > -0.1 && (frente > 0.4 || feito > 0.4); const fim = foi ? -s.lado * s.L : 0
      if (calmo()) return terminar(s, foi)
      // A mola freia sozinha até parar. Um peteleco muito forte é limitado para nunca bater no fim com velocidade.
      const F = 15.5; const falta = fim - s.x; let x = s.x; let vel = v * 1000; if (vel * falta > 0) vel = Math.sign(vel) * Math.min(Math.abs(vel), F * 0.96 * Math.abs(falta)); let t0 = performance.now() - 8
      const passo = (t) => {
        const total = Math.min(0.05, Math.max(0, (t - t0) / 1000)); t0 = t
        for (let r = total; r > 0; r -= 0.004) { const dt = Math.min(r, 0.004); vel += (-F * F * (x - fim) - 2 * F * vel) * dt; x += vel * dt }
        // Não passa do ponto: abriria um vão entre as páginas.
        if ((foi && (x - fim) * -s.lado >= 0) || (Math.abs(x - fim) < 0.4 && Math.abs(vel) < 12)) { pintar(s, fim); return terminar(s, foi) }
        pintar(s, x); s.raf = requestAnimationFrame(passo)
      }
      s.raf = requestAnimationFrame(passo)
    }

    const pegar = (e) => {
      if (toque || e.touches.length > 1) { if (toque && !toque.travou) toque = null; return }
      const s = g.current; const a = e.target
      if (!s && (!a.closest?.('.palco > main, .mais') || a.closest(FORA))) return
      const p = e.touches[0]; if (s) cancelAnimationFrame(s.raf)
      toque = { alvo: a, id: p.identifier, x: p.clientX, y: p.clientY, travou: !!s, base: s?.x || 0, ux: p.clientX, t: e.timeStamp, v: 0 }
      // Se a tela trocar no meio do gesto, o fim do toque só chega neste elemento.
      a.addEventListener('touchend', largar); a.addEventListener('touchcancel', largar)
    }
    const mover = (e) => {
      const p = toque && [...e.touches].find((q) => q.identifier === toque.id); if (!p) return
      const dx = p.clientX - toque.x; const dy = p.clientY - toque.y
      if (!toque.travou) {
        if (Math.abs(dx) < 7 && Math.abs(dy) < 7) return
        if (Math.abs(dx) < Math.abs(dy) * 1.3 || !e.cancelable || rolaDeLado(toque.alvo, toque.alvo.closest('main, .mais'), dx < 0 ? 1 : -1)) { toque = null; return }
        toque.travou = true; toque.x = p.clientX - Math.sign(dx); toque.t = e.timeStamp; toque.ux = p.clientX; e.preventDefault(); comecar(dx < 0 ? 1 : -1); return
      }
      e.preventDefault(); const s = g.current; if (!s) { toque = null; return }
      const dt = e.timeStamp - toque.t; if (dt > 0) toque.v = (p.clientX - toque.ux) / Math.max(dt, 4); toque.ux = p.clientX; toque.t = e.timeStamp
      let x = toque.base + p.clientX - toque.x
      if (s.modo === 'borda' || x * s.lado > 0) x = elastico(x)
      pintar(s, Math.max(-s.L, Math.min(s.L, x)))
    }
    const largar = (e) => {
      e.target.removeEventListener?.('touchend', largar); e.target.removeEventListener?.('touchcancel', largar)
      const t = toque; if (!t || [...e.touches].some((q) => q.identifier === t.id)) return
      toque = null; const s = g.current; if (!t.travou || !s) return
      if (e.cancelable) e.preventDefault() // o arrasto não vira clique
      if (e.type === 'touchcancel') return soltar(s, 0, true)
      soltar(s, e.timeStamp - t.t > 60 ? 0 : t.v)
    }
    c.addEventListener('touchstart', pegar, { passive: true }); c.addEventListener('touchmove', mover, { passive: false }); c.addEventListener('touchend', largar); c.addEventListener('touchcancel', largar)
    return () => { c.removeEventListener('touchstart', pegar); c.removeEventListener('touchmove', mover); c.removeEventListener('touchend', largar); c.removeEventListener('touchcancel', largar); limpar() }
  }, [ativo]) // eslint-disable-line
  return caixa
}

/** Atalhos do topo. A cor é uma cópia da fila recortada em volta do escolhido: o recorte desliza e o texto troca de cor junto. */
export function Atalhos({ itens, atual, ir }) {
  const faixa = useRef(); const cor = useRef(); const pronto = useRef(false)
  useLayoutEffect(() => {
    const f = faixa.current; const medir = (anda) => {
      const b = f?.querySelector('[aria-current]'); const c = cor.current; if (!c) return; if (!b) { c.style.opacity = 0; return } if (c.style.opacity === '0') anda = false; c.style.opacity = 1; const L = c.offsetWidth
      c.style.transition = anda ? '' : 'none'; c.style.clipPath = `inset(0 ${L - b.offsetLeft - b.offsetWidth}px 0 ${b.offsetLeft}px round 99px)`
      if (!anda) void c.offsetWidth
      f.scrollTo({ left: b.offsetLeft - (f.clientWidth - b.offsetWidth) / 2 + 16, behavior: anda && !calmo() ? 'smooth' : 'instant' })
    }
    medir(pronto.current); pronto.current = true
    let primeira = true; const o = new ResizeObserver(() => { if (primeira) primeira = false; else medir(false) }); o.observe(cor.current); return () => o.disconnect()
  }, [atual])
  return <nav className="atalhos" aria-label="Atalhos" ref={faixa}><div>
    {itens.map(([k, n]) => <button key={k} aria-current={k === atual ? 'page' : undefined} onClick={() => ir(k)}>{n}</button>)}
    <p className="realce" aria-hidden="true" ref={cor}>{itens.map(([k, n]) => <span key={k}>{n}</span>)}</p>
  </div></nav>
}
