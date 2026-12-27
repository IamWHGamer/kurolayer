// Busca o que as plataformas mostram em público: seus vídeos, o que está em alta e os canais que você acompanha.
// YouTube e Google Trends funcionam sem cadastro. Com chaves grátis, dá para ver mais.
import { agora, hoje } from './banco.js'
import { Erro } from './seguranca.js'
import { localISO } from '../src/lib/criador.js'

const limpo = (t) => String(t || '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos);/gi, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" })[e.toLowerCase()] ?? String.fromCodePoint(Number(e[1].toLowerCase() === 'x' ? `0x${e.slice(2)}` : e.slice(1)))).trim()
const tag = (x, n) => limpo(x.match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`))?.[1])
const segundos = (d) => { const m = String(d || '').match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/) || []; return (m[1] || 0) * 86400 + (m[2] || 0) * 3600 + (m[3] || 0) * 60 + Number(m[4] || 0) }

export function criarRede({ db, segredos, mudou, vigiar = true, bases = {} }) {
  const B = { yt: 'https://www.youtube.com', api: 'https://www.googleapis.com/youtube/v3', trends: 'https://trends.google.com', tid: 'https://id.twitch.tv', tw: 'https://api.twitch.tv/helix', ...bases }
  async function pegar(url, { json, ...o } = {}) {
    let r; try { r = await fetch(url, { signal: AbortSignal.timeout(15e3), ...o, headers: { 'accept-language': 'pt-BR,pt;q=0.9', 'user-agent': 'Mozilla/5.0', ...o.headers } }) } catch { throw new Erro(502, 'Sem resposta da internet. Tente de novo daqui a pouco.') }
    if (r.status === 404) throw new Erro(404, 'Não achei esse canal. Confira o endereço.')
    if (!r.ok) { const e = new Erro(502, `O serviço respondeu com erro ${r.status}. Tente mais tarde.`); e.codigo = r.status; throw e }
    return json ? r.json() : r.text()
  }

  // ---------- YouTube ----------
  async function api(caminho, chave = segredos.ler('youtube')) {
    try { return await pegar(`${B.api}/${caminho}&key=${encodeURIComponent(chave)}`, { json: true }) } catch (e) { if ([400, 403].includes(e.codigo)) throw new Erro(400, 'O Google recusou a chave do YouTube ou o limite grátis de hoje acabou.'); throw e }
  }
  async function acharCanal(endereco) {
    const t = String(endereco || '').trim(); const id = t.match(/(?:^|\/)(UC[\w-]{22})/)?.[1]; if (id) return id
    const nome = t.replace(/^https?:\/\/(www\.|m\.)?youtube\.com\//i, '').replace(/[/?#].*$/, '').replace(/^@/, ''); if (!/^[\p{L}\p{N}._-]{2,60}$/u.test(nome)) throw new Erro(400, 'Cole o endereço do canal, como youtube.com/@nome.')
    if (segredos.ler('youtube')) { const r = await api(`channels?part=id&forHandle=${encodeURIComponent(nome)}`); if (r.items?.[0]) return r.items[0].id }
    const h = await pegar(`${B.yt}/@${encodeURIComponent(nome)}`); const c = h.match(/<link rel="canonical" href="[^"]*\/channel\/(UC[\w-]{22})"/)?.[1] || h.match(/"externalId":"(UC[\w-]{22})"/)?.[1]
    if (!c) throw new Erro(404, 'Não achei esse canal. Tente colar o endereço que tem /channel/UC no meio.')
    return c
  }
  async function videosDoFeed(id) {
    const x = await pegar(`${B.yt}/feeds/videos.xml?channel_id=${id}`)
    return { nome: tag(x, 'title'), videos: x.split('<entry>').slice(1).map((e) => { const link = limpo(e.match(/<link rel="alternate" href="([^"]+)"/)?.[1]); return { externo: tag(e, 'yt:videoId'), titulo: tag(e, 'title'), link, formato: /\/shorts\//.test(link) ? 'curto' : 'longo', quando: tag(e, 'published'), views: Number(e.match(/<media:statistics views="(\d+)"/)?.[1] || 0), curtidas: Number(e.match(/<media:starRating count="(\d+)"/)?.[1] || 0) || null } }).filter((v) => /^[\w-]{11}$/.test(v.externo)) }
  }
  async function doYouTube(c) {
    const f = await videosDoFeed(c.externo); let seguidores = null; const v = new Map(f.videos.map((x) => [x.externo, x]))
    if (segredos.ler('youtube')) {
      const r = (await api(`channels?part=statistics,contentDetails&id=${c.externo}`)).items?.[0]
      if (r) {
        if (!r.statistics.hiddenSubscriberCount) seguidores = Number(r.statistics.subscriberCount)
        const l = await api(`playlistItems?part=contentDetails&maxResults=50&playlistId=${r.contentDetails.relatedPlaylists.uploads}`).catch(() => ({ items: [] })); const ids = l.items.map((i) => i.contentDetails.videoId)
        if (ids.length) for (const x of (await api(`videos?part=snippet,statistics,contentDetails&id=${ids.join(',')}`)).items) v.set(x.id, { externo: x.id, titulo: x.snippet.title, link: `https://www.youtube.com/watch?v=${x.id}`, formato: v.get(x.id)?.formato || (segundos(x.contentDetails.duration) <= 180 ? 'curto' : 'longo'), quando: x.snippet.publishedAt, views: Number(x.statistics.viewCount || 0), curtidas: x.statistics.likeCount == null ? null : Number(x.statistics.likeCount), comentarios: x.statistics.commentCount == null ? null : Number(x.statistics.commentCount) })
      }
    }
    return { seguidores, videos: [...v.values()] }
  }

  // ---------- Twitch ----------
  let passe = null
  async function twitch(caminho) {
    const k = segredos.ler('twitch'); if (!k) throw new Erro(409, 'Falta a chave da Twitch.')
    if (!passe || passe.ate < Date.now() || passe.de !== k.id) {
      try { const r = await pegar(`${B.tid}/oauth2/token`, { json: true, method: 'POST', body: new URLSearchParams({ client_id: k.id, client_secret: k.segredo, grant_type: 'client_credentials' }) }); passe = { t: r.access_token, ate: Date.now() + (r.expires_in - 300) * 1000, de: k.id } } catch (e) { if ([400, 401, 403].includes(e.codigo)) throw new Erro(400, 'A Twitch recusou essas chaves.'); throw e }
    }
    return pegar(`${B.tw}/${caminho}`, { json: true, headers: { 'client-id': k.id, authorization: `Bearer ${passe.t}` } })
  }
  const loginTwitch = (t) => { const n = String(t || '').trim().replace(/^https?:\/\/(www\.)?twitch\.tv\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '').toLowerCase(); if (!/^\w{3,25}$/.test(n)) throw new Erro(400, 'Cole o endereço do canal, como twitch.tv/nome.'); return n }
  async function daTwitch(c) {
    const u = (await twitch(`users?login=${loginTwitch(c.endereco)}`)).data[0]; if (!u) throw new Erro(404, 'Não achei esse canal na Twitch.')
    const v = (await twitch(`videos?user_id=${u.id}&first=30&type=archive`)).data
    return { seguidores: null, videos: v.map((x) => ({ externo: x.id, titulo: x.title, link: x.url, formato: 'live', quando: x.created_at, views: x.view_count })) }
  }

  const busca = (c) => (c.plataforma === 'youtube' ? !!c.externo : c.plataforma === 'twitch' && !!segredos.ler('twitch'))
  async function atualizar(id) {
    const c = db.um('SELECT * FROM contas WHERE id=?', id); if (!c || !busca(c)) return
    try {
      const r = c.plataforma === 'youtube' ? await doYouTube(c) : await daTwitch(c)
      db.transacao(() => {
        for (const v of r.videos) {
          const q = new Date(v.quando); if (Number.isNaN(+q)) continue
          const d = { titulo: v.titulo.slice(0, 200), link: v.link, formato: v.formato, quando: localISO(q), feito: 1, views: v.views, curtidas: v.curtidas ?? null, comentarios: v.comentarios ?? null, medido: agora(), imagem: c.plataforma === 'youtube' ? v.externo : '' }
          const ja = db.um('SELECT id FROM postagens WHERE conta_id=? AND externo=?', c.id, v.externo)
          // Um post que você agendou aqui e apareceu lá é o mesmo vídeo: junta em vez de repetir.
          const meu = !ja && db.um("SELECT id FROM postagens WHERE conta_id=? AND externo='' AND (link LIKE ? OR (lower(titulo)=lower(?) AND abs(julianday(quando)-julianday(?))<3))", c.id, `%${v.externo}%`, d.titulo, d.quando)
          if (ja || meu) db.mudar('postagens', (ja || meu).id, { ...d, externo: v.externo }); else db.inserir('postagens', { conta_id: c.id, externo: v.externo, ...d })
        }
        db.mudar('contas', c.id, { atualizado: agora(), erro: '', ...(r.seguidores != null && { seguidores: r.seguidores }) })
        if (r.seguidores != null) medir(c.id, r.seguidores)
      })
    } catch (e) { db.mudar('contas', c.id, { erro: e instanceof Erro ? e.message : 'Não consegui atualizar.' }); if (!(e instanceof Erro)) console.error(e) }
    mudou()
  }
  const medir = (id, n) => db.rodar('INSERT INTO medidas (conta_id, dia, seguidores) VALUES (?,?,?) ON CONFLICT(conta_id, dia) DO UPDATE SET seguidores=excluded.seguidores', id, hoje(), n)

  // ---------- em alta ----------
  const guardado = new Map()
  async function lembrar(k, minutos, fn) {
    const g = guardado.get(k); if (g && g.ate > Date.now()) return g.v
    try { const v = { itens: await fn(), quando: agora(), erro: '' }; guardado.set(k, { v, ate: Date.now() + minutos * 6e4 }); return v } catch (e) {
      // Falhou? Mostra o que tinha antes e tenta de novo logo.
      const v = { itens: g?.v.itens || [], quando: g?.v.quando || null, erro: e instanceof Erro ? e.message : 'Não consegui carregar.' }; guardado.set(k, { v, ate: Date.now() + 2 * 6e4 }); return v
    }
  }
  const google = () => lembrar('google', 30, async () => (await pegar(`${B.trends}/trending/rss?geo=BR`)).split('<item>').slice(1).map((i) => ({ termo: tag(i, 'title'), buscas: tag(i, 'ht:approx_traffic'), noticia: tag(i, 'ht:news_item_title'), link: tag(i, 'ht:news_item_url'), fonte: tag(i, 'ht:news_item_source') })).map((x) => ({ ...x, link: /^https?:\/\//.test(x.link) ? x.link : '' })))
  const video = (x) => ({ id: typeof x.id === 'string' ? x.id : x.id.videoId, titulo: limpo(x.snippet.title), canal: limpo(x.snippet.channelTitle), quando: x.snippet.publishedAt, views: x.statistics ? Number(x.statistics.viewCount || 0) : null })
  const doPais = () => (segredos.ler('youtube') ? lembrar('pais', 120, async () => (await api('videos?part=snippet,statistics&chart=mostPopular&regionCode=BR&maxResults=20')).items.map(video)) : null)
  const jogos = () => (segredos.ler('twitch') ? lembrar('jogos', 30, async () => { const m = {}; for (const s of (await twitch('streams?first=100&language=pt')).data) { const g = m[s.game_name || 'Sem categoria'] ||= { nome: s.game_name || 'Sem categoria', publico: 0, canais: 0 }; g.publico += s.viewer_count; g.canais++ } return Object.values(m).sort((a, b) => b.publico - a.publico).slice(0, 15) }) : null)
  /** Os vídeos mais vistos do seu assunto nas últimas duas semanas. A busca do Google é cara no limite grátis, por isso fica guardada por 12 horas. */
  function nicho(termo) {
    if (!segredos.ler('youtube')) throw new Erro(409, 'Para buscar por assunto, coloque a chave grátis do YouTube em Contas.')
    return lembrar(`nicho ${termo.toLowerCase()}`, 720, async () => {
      const r = await api(`search?part=snippet&type=video&order=viewCount&regionCode=BR&relevanceLanguage=pt&maxResults=20&publishedAfter=${encodeURIComponent(new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 19) + 'Z')}&q=${encodeURIComponent(termo)}`); const ids = r.items.map((x) => x.id.videoId).filter(Boolean)
      return ids.length ? (await api(`videos?part=snippet,statistics&id=${ids.join(',')}`)).items.map(video).sort((a, b) => b.views - a.views) : []
    })
  }

  let vivo = true
  async function ronda() { const antes = new Date(Date.now() - 3 * 36e5).toISOString(); for (const c of db.todos("SELECT * FROM contas WHERE arquivado=0 AND perfil_id IN (SELECT id FROM perfis WHERE arquivado=0) AND (atualizado IS NULL OR atualizado<?)", antes)) { if (!vivo) return; if (busca(c)) await atualizar(c.id) } }
  const relogios = vigiar ? [setTimeout(ronda, 8000), setInterval(ronda, 30 * 6e4)] : []; relogios.forEach((r) => r.unref())
  return { acharCanal, loginTwitch, atualizar, medir, google, doPais, jogos, nicho, testarYouTube: (k) => api('videos?part=id&id=dQw4w9WgXcQ', k), testarTwitch: async () => { passe = null; await twitch('games/top?first=1') }, esquecer: () => guardado.clear(), parar: () => { vivo = false; relogios.forEach((r) => clearInterval(r)) } }
}
