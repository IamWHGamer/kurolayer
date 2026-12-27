// O site da empresa: do desenho guardado para a página pronta.
// O editor e o site publicado usam este mesmo código, por isso o que você vê no editor é o que sai.

import { pintura } from './filamento.js'
import { GARRA, MIOLO } from './garra.js'
import { misturar, textoSobre } from './tema.js'

export const LARGURA = 1200
export const FONTES = {
  archivo: ['Archivo', 'sans-serif', '100 900;font-stretch:62% 125%'],
  jakarta: ['Plus Jakarta Sans', 'sans-serif', '200 800'], figtree: ['Figtree', 'sans-serif', '300 900'], grotesk: ['Space Grotesk', 'sans-serif', '300 700'],
  fraunces: ['Fraunces', 'serif', '100 900'], baloo: ['Baloo 2', 'sans-serif', '400 800'], bebas: ['Bebas Neue', 'sans-serif', '400'],
}
export const fontesCss = Object.entries(FONTES).map(([k, [n, , p]]) => `@font-face{font-family:'St ${n}';src:url(/fontes/${k}.woff2) format('woff2');font-weight:${p};font-display:swap}`).join('')

/** Vetores num quadro de 100 por 100. `$` vira a cor principal e `@` a segunda cor. */
export const VETORES = {
  garra: ['Garras', `<path d="${GARRA}" fill="$"/><path d="${MIOLO}" fill="@"/>`],
  retangulo: ['Retângulo', '<rect width="100" height="100" fill="$"/>'], circulo: ['Círculo', '<ellipse cx="50" cy="50" rx="50" ry="50" fill="$"/>'], anel: ['Anel', '<ellipse cx="50" cy="50" rx="44" ry="44" fill="none" stroke="$" stroke-width="10"/>'],
  triangulo: ['Triângulo', '<path d="M50 2 98 98H2z" fill="$"/>'], losango: ['Losango', '<path d="M50 0 100 50 50 100 0 50z" fill="$"/>'], hexagono: ['Hexágono', '<path d="M50 0 95 25v50L50 100 5 75V25z" fill="$"/>'],
  estrela: ['Estrela', '<path d="m50 2 14.6 31.8 34.4 4.1-25.4 23.6 6.8 34.3L50 78.6 19.6 95.8l6.8-34.3L1 37.9l34.4-4.1z" fill="$"/>'], coracao: ['Coração', '<path d="M50 92C10 62 2 42 6 26 12 6 38 4 50 26 62 4 88 6 94 26c4 16-4 36-44 66z" fill="$"/>'], raio: ['Raio', '<path d="M60 0 14 58h28L34 100 86 38H56z" fill="$"/>'],
  mancha: ['Mancha', '<path d="M78 14c16 13 24 36 17 54S68 98 46 96 6 80 4 58 14 14 34 6s31-4 44 8z" fill="$"/>'], gota: ['Gota', '<path d="M50 0c22 30 36 46 36 64a36 36 0 0 1-72 0C14 46 28 30 50 0z" fill="$"/>'], arco: ['Arco', '<path d="M0 100V50a50 50 0 0 1 100 0v50z" fill="$"/>'],
  onda: ['Onda', '<path d="M0 40c17-30 33-30 50 0s33 30 50 0v60H0z" fill="$"/>'], linha: ['Linha', '<rect y="46" width="100" height="8" rx="4" fill="$"/>'], traco: ['Rabisco', '<path d="M4 60c12-34 20-34 26-6s16 24 22-6 16-26 22-2 14 16 22 0" fill="none" stroke="$" stroke-width="7" stroke-linecap="round"/>'],
  seta: ['Seta', '<path d="M4 50h84M60 20l30 30-30 30" fill="none" stroke="$" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>'], certo: ['Certo', '<path d="m12 54 26 26 50-60" fill="none" stroke="$" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>'], balao: ['Balão', '<path d="M10 6h80a8 8 0 0 1 8 8v50a8 8 0 0 1-8 8H46L24 96V72H10a8 8 0 0 1-8-8V14a8 8 0 0 1 8-8z" fill="$"/>'],
  pontos: ['Pontos', Array.from({ length: 36 }, (_, i) => `<circle cx="${8 + (i % 6) * 16.8}" cy="${8 + Math.floor(i / 6) * 16.8}" r="3" fill="$"/>`).join('')], camadas: ['Camadas', Array.from({ length: 8 }, (_, i) => `<rect x="${[22, 16, 11, 8, 8, 11, 16, 22][i]}" y="${4 + i * 11.8}" width="${100 - 2 * [22, 16, 11, 8, 8, 11, 16, 22][i]}" height="10" rx="5" fill="${i % 2 ? '@' : '$'}"/>`).join('')],
  cubo: ['Cubo', '<path d="M50 3 93 26 50 50 7 26z" fill="@"/><path d="M7 26 50 50v47L7 73z" fill="$"/><path d="M93 26 50 50v47l43-24z" fill="$" opacity=".72"/>'], bico: ['Bico', '<path d="M22 4h56v34H22z" fill="$"/><path d="M22 42h56L60 74H40z" fill="@"/><rect x="45" y="76" width="10" height="20" rx="5" fill="$"/>'],
  rolo: ['Rolo', '<circle cx="50" cy="50" r="48" fill="@"/><circle cx="50" cy="50" r="38" fill="$"/><g fill="none" stroke="#000" stroke-opacity=".18"><circle cx="50" cy="50" r="33"/><circle cx="50" cy="50" r="28"/><circle cx="50" cy="50" r="23"/></g><circle cx="50" cy="50" r="17" fill="@"/><circle cx="50" cy="50" r="8" fill="#0008"/>'],
}

// ---------- conferência: nada do desenho entra na página sem passar por aqui ----------
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const num = (v, min, max, pad = min) => { const n = Number(v); return Number.isFinite(n) ? Math.round(Math.min(max, Math.max(min, n)) * 100) / 100 : pad }
const cor = (v, pad = 'transparent') => (/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(v || '') ? v : pad)
const arq = (v) => (/^[\w-]{20,40}\.(jpg|png|webp|svg)$/.test(v || '') ? v : null)
const um = (v, lista) => (lista.includes(v) ? v : lista[0])
export const caminhoLimpo = (v) => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50)
const digitos = (v) => String(v || '').replace(/\D/g, '')
const zap = (v) => { const d = digitos(v); return d.length <= 11 ? `55${d}` : d }
const reais = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export function destino(link, site, dados = {}) {
  const v = String(link?.valor || '').trim()
  switch (link?.tipo) {
    case 'pagina': { const p = site.paginas.find((x) => x.id === v); return p ? `/${caminhoLimpo(p.caminho)}` : null }
    case 'produto': return /^\d+$/.test(v) ? `/produto/${v}` : null
    case 'secao': return /^[\w-]+$/.test(v) ? `#s-${v}` : null
    case 'whatsapp': { const n = digitos(v || dados.contato?.whatsapp); return n.length >= 8 ? `https://wa.me/${zap(n)}` : null }
    case 'telefone': return digitos(v).length >= 8 ? `tel:+${zap(v)}` : null
    case 'email': { const e = v || dados.contato?.email || ''; return /^[^\s@]+@[^\s@]+$/.test(e) ? `mailto:${e}` : null }
    case 'url': {
      if (/^\/[a-z0-9/?=&%-]*$/i.test(v) && !v.startsWith('//')) return v
      const u = /^https?:\/\//i.test(v) ? v : v ? `https://${v}` : ''; try { return new URL(u).href } catch { return null } }
    default: return null
  }
}
const abrirLink = (h, classe, estilo, atr = '') => `<a class="${classe}" href="${esc(h)}"${/^https?:/.test(h) ? ' target="_blank" rel="noopener noreferrer"' : ''} style="${estilo}" ${atr}>`

// ---------- peças ----------
const tamCel = (t) => (t <= 20 ? Math.max(15, t) : Math.round(17 + (t - 20) * 0.44))
function item(i, z, site, dados, editor) {
  const x = num(i.x, -2000, 3000, 0); const y = num(i.y, -2000, 5000, 0); const w = num(i.w, 4, 3000, 100); const h = num(i.h, 2, 5000, 50)
  const href = destino(i.link, site, dados); const vetor = i.tipo === 'vetor'; const some = !i.atras && (i.semCelular ?? vetor)
  let e = `--x:${x};--y:${y};--w:${w};--h:${h};z-index:${z + 1};`
  if (i.giro) e += `transform:rotate(${num(i.giro, -360, 360)}deg);`
  if (i.opacidade != null && i.opacidade < 100) e += `opacity:${num(i.opacidade, 0, 100) / 100};`
  let classe = `i ${um(i.tipo, ['texto', 'botao', 'imagem', 'vetor'])}${some ? ' some' : ''}${i.atras ? ' atras' : ''}`; let dentro = ''
  if (i.tipo === 'texto') {
    const t = num(i.tam, 8, 300, 18); e += `--t:${t};--tc:${tamCel(t)}px;color:${cor(i.cor, 'inherit')};font-weight:${num(i.peso, 100, 900, 400)};text-align:${um(i.alinhar, ['left', 'center', 'right'])};line-height:${num(i.entrelinha, 0.8, 3, t > 34 ? 1.1 : 1.5)};${i.fonte === 'titulo' ? 'font-family:var(--ft);font-stretch:var(--fl);letter-spacing:-.02em;' : ''}${i.italico ? 'font-style:italic;' : ''}`
    dentro = esc(i.texto).replace(/\n/g, '<br>')
  } else if (i.tipo === 'botao') {
    const t = num(i.tam, 8, 80, 17); classe += ' bt'
    e += `--t:${t};--tc:${Math.max(16, t)}px;background:${cor(i.fundo)};color:${cor(i.cor, '#ffffff')};border-radius:${num(i.raio, 0, 200, 10)}px;border:${num(i.borda, 0, 12, 0)}px solid ${cor(i.corBorda, 'transparent')};font-weight:${num(i.peso, 100, 900, 650)};${i.sublinhado ? 'text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:.35em;padding:0;justify-content:flex-start;' : ''}`
    dentro = esc(i.texto)
  } else if (i.tipo === 'imagem') {
    const f = arq(i.foto); e += `border-radius:${i.redonda ? '50%' : `${num(i.raio, 0, 400, 0)}px`};${i.sombra ? 'box-shadow:0 18px 44px #0005;' : ''}`
    dentro = f ? `<img src="/fotos/${f}" alt="${esc(i.alt)}" loading="lazy" style="object-fit:${um(i.ajuste, ['cover', 'contain'])}">` : editor ? '<span class="semfoto">Escolha uma imagem</span>' : ''
    if (!f && !editor) return ''
  } else if (vetor) {
    const v = VETORES[i.forma]?.[1]; if (!v) return ''
    dentro = `<svg viewBox="0 0 100 100" preserveAspectRatio="${i.esticar === false ? 'xMidYMid meet' : 'none'}" aria-hidden="true">${v.replace(/\$/g, cor(i.cor, '#ff8420')).replace(/@/g, cor(i.cor2, '#ffffff'))}</svg>`
    if (i.sombra) e += 'filter:drop-shadow(0 14px 22px #0005);'
  } else return ''
  const atr = `data-id="${esc(i.id)}"`
  const nivel = i.tipo === 'texto' && um(i.nivel, ['p', 'h1', 'h2', 'h3'])
  if (href && !editor) return `${abrirLink(href, classe, e, `${atr}${!i.texto && !i.alt ? ' aria-label="Abrir"' : ''}`)}${dentro}</a>`
  return `<${nivel || 'div'} class="${classe}" style="${e}" ${atr}>${dentro}</${nivel || 'div'}>`
}

function fundo(f = {}) {
  if (f.tipo === 'degrade') return `background:linear-gradient(${num(f.angulo, 0, 360, 135)}deg,${cor(f.cor, '#111111')},${cor(f.cor2, '#333333')});`
  if (f.tipo === 'foto' && arq(f.foto)) { const v = Math.round(num(f.escurecer, 0, 95, 35) * 2.55).toString(16).padStart(2, '0'); return `background:linear-gradient(#000000${v},#000000${v}),url(/fotos/${arq(f.foto)}) center/cover;` }
  return `background:${cor(f.cor)};`
}

const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const tinta = (f) => esc(pintura({ ...f, hex: cor(f.hex, '#888888'), cores: (f.cores || []).filter((x) => cor(x, null)) }))
/** As cores da peça viram fios esticados embaixo da foto. */
const fios = (p) => ((p.cores || []).length ? `<span class="fios">${p.cores.slice(0, 8).map((f) => `<i style="background:${tinta(f)}" title="${esc(f.cor)}"></i>`).join('')}</span>` : '')
/** Sem foto, a peça aparece como camadas impressas na cor do filamento dela. */
const retrato = (p, alt = '') => (arq(p.foto) ? `<img src="/fotos/${arq(p.foto)}" alt="${esc(alt)}" loading="lazy">` : `<span class="camadas" style="background:${p.cores?.length ? tinta(p.cores[0]) : 'var(--destaque)'}"></span>`)
const bolinhas = (p) => { const l = (p.cores || []).slice(0, 6); return l.length ? `<span class="bolas">${l.map((f) => `<i style="background:${esc(pintura({ ...f, hex: cor(f.hex, '#888888'), cores: (f.cores || []).filter((x) => cor(x, null)) }))}" title="${esc(f.cor)}"></i>`).join('')}</span>` : '' }
const prazo = (p) => (p.pronta ? '<em class="ja">Pronta entrega</em>' : p.prazo_dias ? `<em>Feita em até ${Number(p.prazo_dias)} ${Number(p.prazo_dias) === 1 ? 'dia' : 'dias'}</em>` : '')
export const categorias = (projetos) => [...new Set((projetos || []).map((p) => p.categoria).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
const cartaoLoja = (p) => `<li><a href="/produto/${Number(p.id)}">${retrato(p)}${fios(p)}<strong>${reais(p.preco)}</strong><span class="nome">${esc(p.nome)}</span>${prazo(p)}</a></li>`
const listaLoja = (l, colunas = 4, abre) => `<ul class="loja${abre && l.length > 4 ? ' abre' : ''}" style="--c:${num(colunas, 2, 5, 4)}">${l.map(cartaoLoja).join('')}</ul>`

/** Página de busca e de categoria. */
export function corpoBusca(projetos, { q = '', categoria = '', ordem = '' }) {
  const termos = semAcento(q).split(/\s+/).filter(Boolean); let l = projetos.filter((p) => (!categoria || p.categoria === categoria) && termos.every((t) => semAcento(`${p.nome} ${p.descricao} ${p.categoria} ${(p.cores || []).map((c) => `${c.cor} ${c.material}`).join(' ')}`).includes(t)))
  if (ordem === 'menor') l = [...l].sort((a, b) => a.preco - b.preco); if (ordem === 'maior') l = [...l].sort((a, b) => b.preco - a.preco); if (ordem === 'pronta') l = [...l].sort((a, b) => b.pronta - a.pronta)
  const op = (v, t) => `<option value="${v}"${v === ordem ? ' selected' : ''}>${t}</option>`
  return `<div class="bloco busca"><div class="cabo"><div><h1>${esc(q ? `"${q}"` : categoria || 'Todas as peças')}</h1><p>${l.length === 1 ? '1 peça' : `${l.length} peças`}</p></div><form action="/busca"><input type="hidden" name="q" value="${esc(q)}"><input type="hidden" name="categoria" value="${esc(categoria)}"><label>Ordem<select name="ordem">${op('', 'Mais novas')}${op('pronta', 'Pronta entrega primeiro')}${op('menor', 'Menor preço')}${op('maior', 'Maior preço')}</select></label><button class="bt cheio">Ordenar</button></form></div>${l.length ? listaLoja(l) : '<p class="nada">Nenhuma peça combina com essa busca. Tente outra palavra ou peça um orçamento.</p>'}</div>`
}

export function cartoes(projetos, s, comCategorias = true) {
  if (s.estilo === 'loja') {
    const l = projetos.filter((p) => !s.categoria || p.categoria === s.categoria); const n = num(s.quantos, 1, 60, 10); const cats = s.categoria || !comCategorias ? [] : categorias(projetos)
    if (!l.length) return '<p class="nada">Em breve, peças novas por aqui.</p>'
    return `${cats.length > 1 ? `<ul class="cats">${cats.map((c) => `<li><a href="/busca?categoria=${encodeURIComponent(c)}">${esc(c)}</a></li>`).join('')}</ul>` : ''}${listaLoja(l.slice(0, n), s.colunas, true)}${l.length > n ? `<p class="todas"><a class="bt cheio" href="/busca${s.categoria ? `?categoria=${encodeURIComponent(s.categoria)}` : ''}">Ver todas as ${l.length} peças</a></p>` : ''}`
  }
  const l = projetos.filter((p) => !s.categoria || p.categoria === s.categoria).slice(0, num(s.quantos, 1, 60, 8))
  return l.length ? `<ul class="cartoes" style="--c:${num(s.colunas, 2, 5, 4)}">${l.map((p) => `<li><a href="/produto/${Number(p.id)}">${retrato(p)}<strong>${esc(p.nome)}</strong><span>${reais(p.preco)}</span></a></li>`).join('')}</ul>` : '<p class="nada">Em breve, peças novas por aqui.</p>'
}
export const formularioPedido = (id) => `<form class="ficha" method="post" action="/pedido"><input type="hidden" name="projeto_id" value="${Number(id)}"><label>Quantidade<input type="number" name="quantidade" value="1" min="1" max="500" required></label><label>Seu nome<input name="nome" maxlength="80" autocomplete="name" required></label><label>WhatsApp ou e-mail<input name="contato" maxlength="120" required></label><label>Recado (opcional)<textarea name="recado" rows="3" maxlength="1000" placeholder="Cor, tamanho, prazo"></textarea></label><label class="pote" aria-hidden="true">Deixe vazio<input name="site" tabindex="-1" autocomplete="off"></label><button class="bt cheio">Fazer pedido</button><small>Você não paga agora. Primeiro a gente confirma que consegue fazer, depois o pagamento é liberado.</small></form>`
const formularioOrcamento = `<form class="ficha" method="post" action="/orcamento"><label>Seu nome<input name="nome" maxlength="80" autocomplete="name" required></label><label>WhatsApp ou e-mail<input name="contato" maxlength="120" required></label><label>O que você precisa<textarea name="recado" rows="5" maxlength="1000" required></textarea></label><label class="pote" aria-hidden="true">Deixe vazio<input name="site" tabindex="-1" autocomplete="off"></label><button class="bt cheio">Pedir orçamento</button></form>`

function listaContatos(site, dados, editor) {
  const c = dados.contato || {}; const so = (v, casa) => encodeURIComponent(v.replace(new RegExp(`.*${casa}/`), '').replace(/^@/, '').replace(/[/?].*$/, ''))
  const l = [['WhatsApp', c.whatsapp, destino({ tipo: 'whatsapp' }, site, dados)], ['E-mail', c.email, destino({ tipo: 'email' }, site, dados)], ['Instagram', c.instagram, c.instagram && `https://instagram.com/${so(c.instagram, 'instagram\\.com')}`], ['TikTok', c.tiktok, c.tiktok && `https://www.tiktok.com/@${so(c.tiktok, 'tiktok\\.com')}`], ['YouTube', c.youtube, c.youtube && destino({ tipo: 'url', valor: /[./]/.test(c.youtube) ? c.youtube : `youtube.com/@${c.youtube.replace(/^@/, '')}` }, site, dados)], ['Endereço', c.endereco], ['Horário', c.horario]].filter((x) => x[1])
  return l.length ? `<dl class="contatos">${l.map(([t, v, h]) => `<div><dt>${t}</dt><dd>${h && !editor ? `${abrirLink(h, '', '')}${esc(v)}</a>` : esc(v)}</dd></div>`).join('')}</dl>` : ''
}
function secao(s, n, site, dados, editor) {
  const itens = (s.itens || []).map((i, z) => ({ i, z })).sort((a, b) => (a.i.ordem || 0) - (b.i.ordem || 0) || a.i.y - b.i.y || a.i.x - b.i.x).map(({ i, z }) => item(i, z, site, dados, editor)).join('')
  let bloco = ''
  if (s.tipo && s.tipo !== 'livre') {
    if (s.tipo === 'produtos') bloco = cartoes(dados.projetos || [], s, !site.menu?.categorias)
    if (s.tipo === 'avaliacoes') bloco = dados.avaliacoes?.length ? `<ul class="falas">${dados.avaliacoes.slice(0, 6).map((a) => `<li><span class="nota" role="img" aria-label="${num(a.estrelas, 1, 5)} de 5 estrelas">${'★'.repeat(num(a.estrelas, 1, 5))}</span>${a.texto ? `<p>${esc(a.texto)}</p>` : ''}<strong>${esc(a.nome)}</strong></li>`).join('')}</ul>` : editor ? '<p class="nada">As avaliações dos clientes aparecem aqui.</p>' : ''
    if (s.tipo === 'orcamento') bloco = formularioOrcamento
    if (s.tipo === 'contato') bloco = listaContatos(site, dados, editor) || (editor ? '<p class="nada">Preencha seus contatos em Configurações.</p>' : '')
    if (!bloco && !editor) return ''
    bloco = `<div class="bloco">${s.titulo ? `<h2>${esc(s.titulo)}</h2>` : ''}${bloco}</div>`
  }
  return `<section id="s-${esc(s.id)}" class="s ${bloco ? 'auto' : ''}" data-sec="${n}" style="--h:${num(s.altura, 40, 5000, 500)};${fundo(s.fundo)}color:${cor(s.texto, 'inherit')}">${bloco}<div class="palco">${itens}</div></section>`
}

export function estiloSite(site) {
  const c = site.cores || {}; const f = (k, p) => { const x = FONTES[k] || FONTES[p]; return `'St ${x[0]}',${x[1]}` }
  return `.site{--ft:${f(site.fonteTitulo, 'archivo')};--fl:${(site.fonteTitulo || 'archivo') === 'archivo' ? '116%' : '100%'};--destaque:${cor(c.destaque, '#ff8420')};--sobre:${cor(c.sobre, '#1f0e00')};--u:calc(min(100cqw,${LARGURA}px)/${LARGURA});container-type:inline-size;background:${cor(c.fundo, '#ffffff')};color:${cor(c.texto, '#1d1a1f')};font:400 17px/1.55 ${f(site.fonteTexto, 'figtree')};-webkit-font-smoothing:antialiased;min-height:100%;overflow-x:clip}
.site *{box-sizing:border-box;margin:0}.site a{color:inherit}.site img{display:block;max-width:100%}.site ul{list-style:none;padding:0}.site h1,.site h2{font-family:var(--ft);font-stretch:var(--fl);font-weight:800;line-height:1.12;letter-spacing:-.02em;text-wrap:balance}.site :focus-visible{outline:3px solid var(--destaque);outline-offset:3px}
.s{position:relative;overflow:hidden}.palco{position:relative;width:min(100cqw,${LARGURA}px);height:calc(var(--u)*var(--h));margin:0 auto}.s.auto .palco{position:absolute;inset:0 auto auto 50%;transform:translateX(-50%);pointer-events:none}.s.auto .i{pointer-events:auto}
.i{position:absolute;display:block;left:calc(var(--u)*var(--x));top:calc(var(--u)*var(--y));width:calc(var(--u)*var(--w));height:calc(var(--u)*var(--h));text-decoration:none}.i.texto{height:auto;min-height:calc(var(--u)*var(--h));font-size:calc(var(--u)*var(--t));overflow-wrap:break-word;text-wrap:pretty}
.i.bt,.bt{display:flex;align-items:center;justify-content:center;text-align:center;font-size:calc(var(--u)*var(--t,17));cursor:pointer;transition:filter .15s;padding:0 .8em;line-height:1.2}.bt:hover{filter:brightness(1.1)}.i.imagem{overflow:hidden}.i.imagem img,.i svg{width:100%;height:100%;display:block}
.camadas{display:block;position:relative;overflow:hidden}.camadas::after{content:'';position:absolute;inset:0;background:repeating-linear-gradient(#0000 0 6px,#00000026 6px 7px,#ffffff2e 7px 8px)}
.semfoto{display:grid;place-items:center;width:100%;height:100%;min-height:120px;background:#8883;font-size:15px}
.bloco{position:relative;z-index:1;max-width:${LARGURA}px;margin:0 auto;padding:72px 24px}.bloco h2{font-size:clamp(28px,4cqw,42px);margin-bottom:30px}.nada{opacity:.75}
.cartoes{display:grid;grid-template-columns:repeat(var(--c),1fr);gap:24px}.cartoes a{display:grid;gap:4px;text-decoration:none}.cartoes img,.cartoes .camadas{width:100%;aspect-ratio:1;object-fit:cover;margin-bottom:8px}.cartoes strong{font-size:18px}.cartoes a:hover strong{text-decoration:underline;text-underline-offset:4px}
.loja{display:grid;grid-template-columns:repeat(var(--c),minmax(0,1fr));gap:34px 18px}.loja a{display:flex;flex-direction:column;height:100%;text-decoration:none}.loja img,.loja .camadas{width:100%;min-width:0;aspect-ratio:1;object-fit:cover}.fios{display:flex;height:7px;margin-top:3px}.fios i{flex:1}.loja strong{font:750 23px/1.1 var(--ft);margin-top:13px}.loja .nome{font-size:16px;line-height:1.35;margin-top:4px}.loja a:hover .nome{text-decoration:underline;text-underline-offset:4px}.loja em,.ficha-produto em{font-style:normal;font-size:14px;opacity:.72;margin-top:3px}.loja em.ja,.ficha-produto em.ja{opacity:1;font-weight:700}.bolas{display:flex;gap:4px;margin-top:3px}.bolas i{width:16px;height:16px;border:1px solid #0003}
.loja.abre li:first-child{grid-column:span 2;grid-row:span 2}.loja.abre li:first-child img,.loja.abre li:first-child .camadas{flex:1;aspect-ratio:auto;min-height:0}.loja.abre li:first-child img{height:0}.loja.abre li:first-child strong{font-size:38px}.loja.abre li:first-child .nome{font-size:20px}
.cats{display:flex;flex-wrap:wrap;gap:6px 24px;margin-bottom:22px}.cats a{display:block;padding:6px 0;font-weight:650;text-underline-offset:5px}.todas{margin-top:34px;display:flex}.bloco:has(.loja){padding-block:56px 72px}.bloco:has(.loja) h2{font-size:clamp(28px,3.4cqw,40px);margin-bottom:24px}
.busca{min-height:60vh}.cabo{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:end;gap:16px;margin-bottom:22px}.cabo h1{font-size:28px;overflow-wrap:anywhere}.cabo form{display:flex;gap:8px;align-items:end}.cabo label{display:grid;gap:4px;font-size:14px;font-weight:600}.cabo select{font:inherit;font-size:16px;min-height:44px;padding:0 10px;border-radius:0;border:2px solid currentColor;background:#fff;color:#1b1d22}.cabo .cheio{min-height:44px;font-size:16px;font-family:inherit;border:0;padding:0 18px}
.procurar{flex:1;max-width:560px;display:flex;border:2px solid currentColor}.procurar input{flex:1;min-width:0;font:inherit;font-size:16px;height:44px;padding:0 14px;border:0;background:transparent;color:inherit}.procurar input::placeholder{color:inherit;opacity:.65}.procurar button{padding:0 20px;border:0;background:var(--destaque);color:var(--sobre);font:700 16px/1 inherit;font-family:inherit;cursor:pointer}.faixa-cats{max-width:${LARGURA}px;margin:0 auto;padding:0 24px 12px;display:flex;gap:22px;overflow-x:auto;scrollbar-width:none}.topo .faixa-cats{justify-content:flex-start;min-height:0;padding-block:0 12px}.faixa-cats a{white-space:nowrap;text-decoration:none;font-size:16px;font-weight:600;padding:4px 0}.faixa-cats a:hover{text-decoration:underline;text-underline-offset:5px}
.pedido{max-width:820px;margin:0 auto;padding:40px 24px 72px;display:grid;gap:18px}.pedido h1{font-size:34px}.placa{background:#fff;color:#0a0d24;border-top:3px solid #0a0d24;padding:20px 0 14px}.pedido:has(.placa){background:#fff;color:#0a0d24}.placa h2{font-size:21px;margin-bottom:8px}.placa ul li{display:flex;justify-content:space-between;gap:16px;padding:9px 0;border-top:1px solid #0000001a}.placa ul li:first-child{border-top:0}.placa .total{font-weight:700;font-size:19px}.passos{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.site .passos li{display:block;border:0;border-top:5px solid #0000001f;padding:9px 0 0;font-size:15px;color:#565b66}.site .placa .passos li:first-child{border-top:5px solid #0000001f}.site .placa .passos .foi:first-child,.site .passos .foi{border-color:var(--destaque);color:#1b1d22;font-weight:650}.pagarpix{display:grid;grid-template-columns:220px 1fr;gap:24px;align-items:center}.pagarpix svg{display:block;width:100%}.pagarpix textarea{width:100%;font:13px/1.4 ui-monospace,Consolas,monospace;padding:10px;border:1px solid #0003;resize:none;margin:10px 0;color:inherit;background:#f5f6f8}.placa .cheio{font-family:inherit;border:0;display:inline-flex}.placa .claro{background:#fff;color:#1b1d22;border:1.5px solid #0004}.site a.claro{color:#1b1d22}.avisa{margin-top:12px;color:#565b66;font-size:15px}.outras{max-width:1100px;margin:0 auto;padding:0 24px 60px}.outras h2{font-size:24px;margin-bottom:16px}.caminho{max-width:1100px;margin:0 auto;padding:22px 24px 0;font-size:15px}.ficha-produto .bolas{margin:0 0 18px}.ficha-produto .bolas i{width:26px;height:26px}
.falas{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:36px 48px}.falas p{margin:8px 0 12px;font-size:20px;line-height:1.4}.nota{color:var(--destaque);font-size:20px;letter-spacing:2px}.contatos{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:24px}.contatos dt{opacity:.75;font-size:15px}.contatos dd{font-size:19px;font-weight:600;overflow-wrap:anywhere}
.ficha{display:grid;gap:16px;max-width:560px}.ficha label{display:grid;gap:6px;font-weight:600}.ficha input,.ficha textarea{font:inherit;font-weight:400;color:inherit;background:transparent;border:1.5px solid currentColor;padding:11px 13px;width:100%}.ficha .bt{font:650 17px/1.2 inherit;font-family:inherit;border:0}.cheio{background:var(--destaque);color:var(--sobre);min-height:52px;padding:0 26px;font-size:17px;font-weight:650;text-decoration:none}.site a.cheio{color:var(--sobre)}.pote{position:absolute!important;left:-9999px}
.topo{position:relative;z-index:9;color:${cor(site.menu?.texto, 'inherit')};background:${cor(site.menu?.fundo, 'transparent')}}.topo>div{max-width:${LARGURA}px;margin:0 auto;min-height:76px;padding:10px 24px;display:flex;align-items:center;justify-content:space-between;gap:24px}.topo .marca{display:flex;align-items:center;gap:12px;font:850 25px/1.05 var(--ft);font-stretch:var(--fl);letter-spacing:-.02em;text-decoration:none}.topo .marca img{height:56px;width:auto}.topo ul{display:flex;gap:26px;flex-wrap:wrap}.topo li a{text-decoration:none;font-weight:600;padding:12px 0;display:block}.topo li a:hover,.topo [aria-current]{text-decoration:underline!important;text-underline-offset:7px;text-decoration-thickness:2px!important}.topo summary{display:none}
.pe{color:${cor(site.rodape?.texto2, 'inherit')};background:${cor(site.rodape?.fundo, 'transparent')}}.pe>div{max-width:${LARGURA}px;margin:0 auto;padding:54px 24px 60px;display:grid;grid-template-columns:5fr 7fr;gap:40px;align-items:start}.pe strong{font:850 clamp(30px,4.4cqw,54px)/1 var(--ft);font-stretch:var(--fl);letter-spacing:-.03em;white-space:pre-line;overflow-wrap:anywhere}.pe .contatos dd{font-size:17px}
.ficha-produto{max-width:1100px;margin:0 auto;padding:48px 24px 72px;display:grid;grid-template-columns:1fr 1fr;gap:48px;align-items:start}.ficha-produto .retrato img,.ficha-produto .retrato .camadas{width:100%;aspect-ratio:1;object-fit:cover}.ficha-produto .retrato .fios{height:12px;margin-top:5px}.ficha-produto h1{font-size:clamp(28px,4cqw,44px)}.ficha-produto .preco{font:700 30px var(--ft);margin:12px 0}.ficha-produto p{white-space:pre-line;margin-bottom:20px}.recado{max-width:640px;margin:0 auto;padding:110px 24px;text-align:center;display:grid;gap:18px;justify-items:center}.recado h1{font-size:40px}
@container (max-width:760px){.palco,.s.auto .palco{position:static;transform:none;width:auto;height:auto;display:flex;flex-direction:column;align-items:stretch;gap:18px;padding:46px 22px}.palco:empty{padding:0}.s.auto .palco:not(:has(.i:not(.some))){padding:0}.i,.i.texto{position:static;width:100%;height:auto;min-height:0;font-size:var(--tc)}.i.some{display:none}.i.bt{width:auto;min-height:52px;font-size:var(--tc)}.i.imagem{aspect-ratio:var(--w)/var(--h);width:min(100%,calc(var(--w)*1px));margin:0 auto}.i.vetor{width:min(60%,calc(var(--w)*1px));aspect-ratio:var(--w)/var(--h);margin:0 auto}.bloco{padding:48px 22px}.cartoes{grid-template-columns:1fr 1fr;gap:18px 14px}.cartoes strong{font-size:16px}.ficha-produto{grid-template-columns:1fr;gap:26px;padding-top:24px}
.loja{grid-template-columns:repeat(2,minmax(0,1fr));gap:26px 12px}.loja strong{font-size:20px}.loja .nome{font-size:15px}.loja.abre li:first-child{grid-row:auto}.loja.abre li:first-child img,.loja.abre li:first-child .camadas{flex:none;height:auto;aspect-ratio:5/4}.loja.abre li:first-child strong{font-size:30px}.i.vetor.atras{position:absolute;top:auto;left:auto;margin:0;right:-14%;bottom:-9%;width:74%;min-height:0;z-index:0!important}.s:has(.atras) .palco{padding-bottom:60cqw}.pe>div{grid-template-columns:1fr;padding:40px 22px}.i.bt[style*=underline]{min-height:44px;align-self:flex-start}.topo>div:has(.procurar){flex-wrap:wrap;gap:10px 16px}.procurar{order:3;flex-basis:100%;max-width:none}.topo .marca img{height:40px}.faixa-cats{padding-inline:22px}.pagarpix{grid-template-columns:1fr}.pagarpix svg{max-width:240px;margin:0 auto}.passos{grid-template-columns:1fr 1fr}.cabo form{width:100%}.cabo label{flex:1}
.topo summary{display:grid;place-items:center;min-width:48px;min-height:48px;cursor:pointer;list-style:none;font-weight:650}.topo summary::-webkit-details-marker{display:none}.topo details:not([open]) ul{display:none}.topo details[open] ul{position:absolute;left:0;right:0;top:100%;flex-direction:column;gap:0;padding:8px 24px 18px;background:${cor(site.menu?.fundo, cor(site.cores?.fundo, '#ffffff'))};box-shadow:0 18px 30px #0004}}
@media(prefers-reduced-motion:reduce){.site *{transition:none!important}}`
}

function topo(site, pagina, dados, editor, q = '') {
  if (site.menu?.ativo === false) return ''
  const inicio = site.paginas[0]; const logo = arq(site.menu?.logo) || arq(dados.logo)
  const links = site.paginas.filter((p) => p.noMenu !== false).map((p) => `<li><a ${editor ? '' : `href="/${p === inicio ? '' : caminhoLimpo(p.caminho)}"`}${p.id === pagina?.id ? ' aria-current="page"' : ''}>${esc(p.nome)}</a></li>`).join('')
  return `<header class="topo"><div><a class="marca" ${editor ? '' : 'href="/"'}>${logo ? `<img src="/fotos/${logo}" alt="${esc(site.nome)}">` : esc(site.nome)}${logo && site.menu?.comNome ? `<span>${esc(site.nome)}</span>` : ''}</a>${site.menu?.busca ? `<form class="procurar" action="/busca" role="search"><input type="search" name="q" value="${esc(q)}" aria-label="Buscar peças" placeholder="Buscar peças" maxlength="80"><button>Buscar</button></form>` : ''}<nav aria-label="Páginas"><details><summary>Menu</summary><ul>${links}</ul></details><ul class="largo">${links}</ul></nav></div>${site.menu?.categorias && categorias(dados.projetos).length > 1 ? `<div class="faixa-cats">${['', ...categorias(dados.projetos)].map((c) => `<a ${editor ? '' : `href="/busca${c ? `?categoria=${encodeURIComponent(c)}` : ''}"`}>${esc(c || 'Todas as peças')}</a>`).join('')}</div>` : ''}</header>`
}
const pe = (site, dados = {}, editor) => (site.rodape?.ativo === false ? '' : `<footer class="pe"><div><strong>${esc(site.rodape?.texto || site.nome)}</strong>${listaContatos(site, dados, editor)}</div></footer>`)
// No computador só a lista larga aparece. No celular, só o botão de menu.
const MENU = '.topo details{display:none}@container (max-width:760px){.topo details{display:block}.topo .largo{display:none}}'

export const cssPagina = (site) => estiloSite(site) + MENU
export const corpoPagina = (site, pagina, dados, editor) => `<div class="site">${topo(site, pagina, dados, editor)}<main>${pagina.secoes.map((s, n) => secao(s, n, site, dados, editor)).join('')}</main>${pe(site, dados, editor)}</div>`

/** HTML completo, sem nenhum JavaScript. */
export function paginaHtml(site, { titulo, descricao, corpo, pagina, dados, imagem, raiz = '', busca = '', privada }) {
  const t = titulo && titulo !== site.nome ? `${titulo} | ${site.nome}` : site.nome; const d = String(descricao || '').slice(0, 300)
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${privada ? '<meta name="robots" content="noindex">' : ''}<title>${esc(t)}</title>${d ? `<meta name="description" content="${esc(d)}"><meta property="og:description" content="${esc(d)}">` : ''}<meta property="og:title" content="${esc(t)}"><meta property="og:type" content="website">${arq(imagem) && raiz ? `<meta property="og:image" content="${esc(raiz)}/fotos/${arq(imagem)}">` : ''}<style>html,body{margin:0;height:100%}${fontesCss}${cssPagina(site)}</style></head><body>${corpo != null ? `<div class="site">${topo(site, null, dados, false, busca)}<main>${corpo}</main>${pe(site, dados)}</div>` : corpoPagina(site, pagina, dados)}</body></html>`
}
export const SCRIPT_COPIAR = "document.querySelectorAll('[data-copiar]').forEach(function(b){b.hidden=false;b.onclick=function(){var t=document.getElementById('pix');navigator.clipboard.writeText(t.value).then(function(){b.textContent='Código copiado'},function(){t.select()})}})"
const PASSOS = ['Pedido recebido', 'Aprovado', 'Imprimindo', 'Pronto']
/** O que o cliente vê com o link do pedido: em que pé está e como pagar. */
export function corpoAcompanhar(p, { copia, qr, cartao, vencida, volta, veioDoCartao }) {
  const passo = { novo: 0, orcamento: 0, aceito: 1, imprimindo: 2, pronto: 3, enviado: 3, entregue: 3 }[p.estado]; const dia = (d) => d.split('-').reverse().join('/')
  const pago = p.total > 0 && !p.falta && p.pago > 0
  const fala = { novo: ['Recebemos seu pedido', 'Agora a gente vai ver se consegue fazer. O pagamento só aparece aqui depois do nosso sim. Guarde este link.'], orcamento: vencida ? ['Esta proposta venceu', 'Fale com a gente para receber uma nova.'] : ['Sua proposta está pronta', `Vale até ${p.validade ? dia(p.validade) : 'a gente combinar'}. Você só paga depois de aprovar.`], aceito: ['Pedido aprovado', pago ? 'Pagamento recebido. Em breve começa a impressão.' : 'A gente consegue fazer. Falta só o pagamento.'], imprimindo: ['Imprimindo sua peça', ''], pronto: ['Ficou pronto', p.envio ? 'Vamos postar e colocar o rastreio aqui.' : 'Combine a retirada com a gente.'], enviado: ['Está a caminho', p.rastreio ? `Rastreio ${p.transportadora || ''}: ${p.rastreio}` : 'O rastreio aparece aqui em breve.'], entregue: ['Entregue', 'Obrigado por comprar com a gente.'], cancelado: ['Pedido cancelado', p.motivo || 'Se tiver dúvida, fale com a gente.'] }[p.estado]
  const linha = (a, b, k = '') => `<li class="${k}"><span>${esc(a)}</span><span>${b}</span></li>`
  return `<div class="pedido"><div><h1>${esc(fala[0])}</h1>${fala[1] ? `<p>${esc(fala[1])}</p>` : ''}</div>
${passo != null ? `<div class="placa"><ul class="passos">${PASSOS.map((t, i) => `<li class="${i <= passo ? 'foi' : ''}"${i === passo ? ' aria-current="step"' : ''}>${p.envio && i === 3 && passo === 3 && p.estado !== 'pronto' ? (p.estado === 'enviado' ? 'Enviado' : 'Entregue') : t}</li>`).join('')}</ul></div>` : ''}
<div class="placa"><h2>Pedido ${Number(p.id)}</h2><ul>${p.itens.map((i) => linha(`${i.quantidade}x ${i.nome}`, i.preco ? reais(i.preco * i.quantidade) : 'a definir')).join('')}${p.desconto ? linha('Desconto', `-${reais(p.desconto)}`) : ''}${p.frete ? linha('Frete', reais(p.frete)) : ''}${p.total ? linha('Total', reais(p.total), 'total') : ''}${p.pago ? linha('Pago', reais(p.pago)) : ''}</ul>${p.entrega && !['entregue', 'cancelado'].includes(p.estado) ? `<p class="avisa">Previsão: até ${dia(p.entrega)}.</p>` : ''}${p.estado === 'orcamento' && !vencida ? `<form method="post" action="${volta}/aprovar" style="margin-top:16px"><button class="bt cheio">Aprovar proposta de ${reais(p.total)}</button></form>` : ''}</div>
${copia || cartao ? `<div class="placa"><h2>Pagar ${reais(p.falta)}</h2>${copia ? `<div class="pagarpix">${qr}<div><p>Abra o app do seu banco, escolha Pix e aponte para o código. Ou copie:</p><textarea id="pix" readonly rows="4" aria-label="Pix copia e cola">${esc(copia)}</textarea><button type="button" class="bt cheio" data-copiar hidden>Copiar código Pix</button></div></div><p class="avisa">O Pix cai direto na nossa conta. A gente confere e marca como pago aqui.</p>` : ''}${cartao ? `<p style="margin-top:18px"><a class="bt cheio ${copia ? 'claro' : ''}" href="${volta}/cartao">Pagar com cartão</a></p><p class="avisa">O cartão é digitado na página do Mercado Pago. A gente não vê os números.${veioDoCartao ? ' Já pagou? Atualize esta página em um minuto.' : ''}</p>` : ''}</div>` : ''}</div>${copia ? `<script>${SCRIPT_COPIAR}</script>` : ''}`
}

export function corpoProduto(p, todos = []) {
  const outras = todos.filter((x) => x.id !== p.id).sort((a, b) => (b.categoria === p.categoria) - (a.categoria === p.categoria)).slice(0, 5)
  return `${p.categoria ? `<p class="caminho"><a href="/busca?categoria=${encodeURIComponent(p.categoria)}">${esc(p.categoria)}</a></p>` : ''}<article class="ficha-produto"><div class="retrato">${retrato(p, p.nome)}${fios(p)}</div><div><h1>${esc(p.nome)}</h1><div class="preco">${reais(p.preco)}</div>${p.cores?.length ? `<p>${p.cores.map((x) => esc(`${x.material} ${x.cor}`)).join(', ')}</p>` : ''}${p.descricao ? `<p>${esc(p.descricao)}</p>` : ''}<p>${prazo(p)}</p>${formularioPedido(p.id)}</div></article>${outras.length ? `<section class="outras"><h2>Veja também</h2>${listaLoja(outras)}</section>` : ''}`
}
export const corpoRecado = (t, p) => `<div class="recado"><h1>${esc(t)}</h1><p>${esc(p)}</p><a class="bt cheio" href="/">Voltar ao início</a></div>`

// ---------- pontos de partida ----------
let contador = 0
export const novoId = () => `${Date.now().toString(36)}${(contador++).toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`
const T = (texto, x, y, w, h, o = {}) => ({ id: novoId(), tipo: 'texto', texto, x, y, w, h, tam: 18, peso: 400, ...o })
const B = (texto, x, y, w, link, o = {}) => ({ id: novoId(), tipo: 'botao', texto, x, y, w, h: 56, tam: 17, fundo: '#1537d1', cor: '#ffffff', raio: 0, link, ...o })
const V = (forma, x, y, w, h, c, o = {}) => ({ id: novoId(), tipo: 'vetor', forma, x, y, w, h, cor: c, cor2: '#e4dfdb', ...o })
const F = (x, y, w, h, o = {}) => ({ id: novoId(), tipo: 'imagem', x, y, w, h, raio: 0, ajuste: 'cover', alt: '', ...o })
/** Fundo claro com um toque da marca, frase grande e a garra contida à direita. No celular a garra sai e fica a frase. */
function capaMarca(frase, c, um, dois) {
  const sobre = textoSobre(c); const escuro = '#0a0d24'; const tam = frase.length <= 24 ? 80 : frase.length <= 46 ? 64 : frase.length <= 80 ? 52 : 42
  return { altura: 420, texto: escuro, fundo: { tipo: 'cor', cor: misturar(c, '#ffffff', 0.92) }, itens: [V('garra', 930, 90, 220, 220, c, { cor2: misturar(c, '#000000', 0.45) }), T(frase, 24, 56, 800, 220, { nivel: 'h1', fonte: 'titulo', tam, peso: 850, entrelinha: 1 }), B(um[0], 24, 304, 230, um[1], { fundo: c, cor: sobre, peso: 700, tam: 18, h: 58, raio: 8 }), B(dois[0], 286, 304, 240, dois[1], { fundo: '#00000000', cor: escuro, sublinhado: true, tam: 19, h: 60 })] }
}
export const SECOES = {
  livre: ['Em branco', () => ({ altura: 420, itens: [] })],
  capa: ['Capa', (n = 'Sua empresa', c = '#1537d1', um = ['Ver as peças', { tipo: 'url', valor: '/busca' }], dois = ['Falar com a gente', { tipo: 'whatsapp', valor: '' }]) => capaMarca(n, c, um, dois)],
  foto: ['Texto e foto', () => ({ altura: 520, itens: [F(60, 60, 500, 400), T('Conte sua história', 640, 110, 500, 60, { nivel: 'h2', fonte: 'titulo', tam: 42, peso: 750 }), T('Clique duas vezes para trocar este texto. Fale de como você trabalha, dos materiais e do cuidado com cada peça.', 640, 200, 480, 130, { tam: 19 })] })],
  galeria: ['Galeria', () => ({ altura: 560, itens: [F(60, 50, 520, 460), F(600, 50, 260, 220), F(880, 50, 260, 220), F(600, 290, 540, 220)] })],
  chamada: ['Chamada', () => ({ altura: 260, fundo: { tipo: 'cor', cor: '#0a0d24' }, texto: '#ffffff', itens: [T('Tem uma ideia? A gente imprime.', 24, 70, 800, 120, { nivel: 'h2', fonte: 'titulo', tam: 52, peso: 850, entrelinha: 1.05 }), B('Pedir orçamento', 940, 100, 236, { tipo: 'whatsapp', valor: '' }, { fundo: '#ffffff', cor: '#0a0d24' })] })],
  produtos: ['Produtos', () => ({ tipo: 'produtos', titulo: 'Nossas peças', quantos: 9, colunas: 4, estilo: 'loja', itens: [] })],
  avaliacoes: ['Avaliações', () => ({ tipo: 'avaliacoes', titulo: 'Quem já comprou', itens: [] })],
  orcamento: ['Pedido de orçamento', () => ({ tipo: 'orcamento', titulo: 'Peça um orçamento', itens: [] })],
  contato: ['Contatos', () => ({ tipo: 'contato', titulo: 'Fale com a gente', itens: [] })],
}
export const novaSecao = (k, ...a) => ({ id: novoId(), tipo: 'livre', fundo: { tipo: 'cor', cor: '#00000000' }, ...SECOES[k][1](...a) })
/** Loja: divulgação em cima, produtos no resto. As cores vêm da marca escolhida em Ajustes. */
export function modeloLoja({ empresa, frase, cor: c = '#1537d1', tiktok, logo } = {}) {
  const n = empresa || 'Sua empresa'; const sobre = textoSobre(c); const orc = { id: novoId(), nome: 'Orçamento', caminho: 'orcamentos', noMenu: true, secoes: [novaSecao('orcamento')] }; const cont = { id: novoId(), nome: 'Contato', caminho: 'contato', noMenu: true, secoes: [novaSecao('contato'), novaSecao('avaliacoes')] }
  const capa = { id: novoId(), tipo: 'livre', ...capaMarca(frase || 'Sua ideia sai da tela e vai para a sua mão', c, ['Ver as peças', { tipo: 'url', valor: '/busca' }], ['Pedir sob medida', { tipo: 'pagina', valor: orc.id }]) }
  const usuario = (tiktok || '').replace(/.*tiktok\.com\//, '').replace(/^@/, '')
  const aviso = { id: novoId(), tipo: 'livre', altura: 104, texto: '#0a0d24', fundo: { tipo: 'cor', cor: '#00000000' }, itens: [T('Você pede, a gente confirma se dá para fazer, e só então você paga.', 24, 36, 800, 34, { tam: 21, peso: 650 }), usuario ? B('Ver impressões no TikTok', 960, 37, 216, { tipo: 'url', valor: `https://www.tiktok.com/@${usuario}` }, { fundo: '#00000000', cor: '#0a0d24', sublinhado: true, h: 32 }) : B('Tirar uma dúvida', 1020, 37, 156, { tipo: 'pagina', valor: cont.id }, { fundo: '#00000000', cor: '#0a0d24', sublinhado: true, h: 32 })] }
  return {
    nome: n, modelo: 'loja', cores: { fundo: '#ffffff', texto: '#0a0d24', destaque: c, sobre }, fonteTitulo: 'archivo', fonteTexto: 'figtree', menu: { ativo: true, fundo: '#ffffff', texto: '#0a0d24', busca: true, categorias: true, comNome: !!logo }, rodape: { ativo: true, texto: n, fundo: misturar(c, '#000000', 0.74), texto2: '#ffffff' },
    paginas: [{ id: novoId(), nome: 'Início', caminho: '', noMenu: true, descricao: frase || '', secoes: [capa, aviso, { ...novaSecao('produtos'), titulo: 'Peças da loja', estilo: 'loja', quantos: 21, colunas: 4 }, novaSecao('avaliacoes')] }, orc, cont],
  }
}
export function modeloInicial({ empresa, frase, cor: c = '#1537d1' } = {}) {
  const pecas = { id: novoId(), nome: 'Peças', caminho: 'pecas', noMenu: true, secoes: [{ ...novaSecao('produtos'), quantos: 40, estilo: '', colunas: 4 }] }
  const capa = novaSecao('capa', frase || empresa || 'Peças impressas em 3D', c, ['Ver as peças', { tipo: 'pagina', valor: pecas.id }])
  return {
    nome: empresa || 'Sua empresa', cores: { fundo: '#ffffff', texto: '#0a0d24', destaque: c, sobre: textoSobre(c) }, fonteTitulo: 'archivo', fonteTexto: 'figtree', menu: { ativo: true, fundo: '#ffffff', texto: '#0a0d24' }, rodape: { ativo: true, texto: empresa || 'Sua empresa', fundo: misturar(c, '#000000', 0.74), texto2: '#ffffff' },
    paginas: [{ id: novoId(), nome: 'Início', caminho: '', noMenu: true, descricao: frase || '', secoes: [capa, { ...novaSecao('produtos'), estilo: '', colunas: 4, quantos: 8 }, novaSecao('avaliacoes'), novaSecao('chamada')] }, pecas, { id: novoId(), nome: 'Contato', caminho: 'contato', noMenu: true, secoes: [novaSecao('contato'), novaSecao('orcamento')] }],
  }
}
