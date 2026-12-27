// Rotas da área Criador de Conteúdo. Só o dono entra aqui.
import { corOk } from '../src/lib/tema.js'
import { agora, hoje } from './banco.js'
import { Erro } from './seguranca.js'
import { ESTADOS_C, FORMATOS, PLATAFORMAS, ideias, localISO } from '../src/lib/criador.js'

export function rotasCriador({ rota, db, texto, exigido, numero, dia, achar, foto, segredos, mudou, criarRede }) {
  const rede = criarRede(mudou); const um = (v, o, msg) => { if (!Object.hasOwn(o, v)) throw new Erro(400, msg); return v }
  const url = (v) => { const t = texto(v, 500); if (!t) return ''; try { const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`); if (!/^https?:$/.test(u.protocol)) throw 0; return u.href } catch { throw new Erro(400, 'Esse endereço não parece certo.') } }
  const quando = (v) => { if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(v || '') || Number.isNaN(+new Date(v))) throw new Erro(400, 'Escolha o dia e a hora.'); return v }
  const conta = (v) => (v == null || v === '' ? null : numero(v, 'número', { max: 1e12, inteiro: true }))

  rota('GET', 'criador', 'dono', () => ({
    perfis: db.todos('SELECT * FROM perfis WHERE arquivado=0 ORDER BY id'), removidos: db.todos('SELECT id, nome, foto, cor FROM perfis WHERE arquivado=1 ORDER BY id DESC'),
    contas: db.todos('SELECT c.* FROM contas c JOIN perfis f ON f.id=c.perfil_id WHERE c.arquivado=0 AND f.arquivado=0 ORDER BY c.uso, c.id').map((c) => ({ ...c, medidas: db.todos('SELECT dia, seguidores FROM medidas WHERE conta_id=? ORDER BY dia DESC LIMIT 60', c.id).reverse() })),
    conteudos: db.todos('SELECT c.*, pr.nome peca, pr.foto peca_foto FROM conteudos c JOIN perfis f ON f.id=c.perfil_id LEFT JOIN projetos pr ON pr.id=c.projeto_id WHERE c.arquivado=0 AND f.arquivado=0 ORDER BY c.atualizado DESC LIMIT 800'),
    postagens: db.todos('SELECT p.* FROM postagens p JOIN contas c ON c.id=p.conta_id JOIN perfis f ON f.id=c.perfil_id WHERE c.arquivado=0 AND f.arquivado=0 ORDER BY p.quando DESC LIMIT 3000'),
    chaves: { youtube: !!segredos.ler('youtube'), twitch: !!segredos.ler('twitch') },
  }))

  // ---------- perfis ----------
  const lerPerfil = (c) => ({ nome: exigido(c.nome, 'nome do perfil', 60), foto: foto(c.foto) || '', cor: corOk(c.cor) ? c.cor : '#1537d1', tema: texto(c.tema, 300), loja: c.loja ? 1 : 0 })
  const perfil = (v) => { const p = achar('perfis', v, 'Escolha o perfil.'); if (p.arquivado) throw new Erro(409, 'Esse perfil foi removido.'); return p }
  const nomeLivre = (nome, id = 0) => { if (db.todos('SELECT id, nome FROM perfis WHERE arquivado=0').some((p) => p.id !== id && p.nome.toLowerCase() === nome.toLowerCase())) throw new Erro(409, 'Já existe um perfil com esse nome.') }
  rota('POST', 'criador/perfis', 'dono', ({ corpo }) => { const d = lerPerfil(corpo); nomeLivre(d.nome); return { id: db.inserir('perfis', { ...d, criado: agora() }) } })
  rota('PUT', 'criador/perfis/:id', 'dono', ({ corpo, p }) => { const x = perfil(p.id); const d = lerPerfil(corpo); nomeLivre(d.nome, x.id); db.mudar('perfis', x.id, d) })
  // Remover só esconde: contas, ideias e agenda voltam junto se a pessoa restaurar.
  rota('DELETE', 'criador/perfis/:id', 'dono', ({ p }) => db.mudar('perfis', perfil(p.id).id, { arquivado: 1 }))
  rota('POST', 'criador/perfis/:id/voltar', 'dono', ({ p }) => { const x = db.um('SELECT * FROM perfis WHERE id=?', p.id); if (!x) throw new Erro(404, 'Não achei esse perfil.'); nomeLivre(x.nome, x.id); db.mudar('perfis', x.id, { arquivado: 0 }) })

  // ---------- contas ----------
  async function lerConta(c, antes) {
    const plataforma = um(antes?.plataforma || c.plataforma, PLATAFORMAS, 'Escolha a plataforma.'); const endereco = texto(c.endereco, 200)
    const d = { plataforma, endereco, nome: texto(c.nome, 80) || endereco.replace(/^.*\//, '') || PLATAFORMAS[plataforma].nome, uso: c.uso === 'referencia' ? 'referencia' : 'propria', perfil_id: perfil(c.perfil_id).id, meta_semana: numero(c.meta_semana ?? 3, 'posts por semana', { max: 50, inteiro: true }) }
    if (plataforma === 'youtube' && endereco && (endereco !== antes?.endereco || !antes?.externo)) d.externo = await rede.acharCanal(endereco)
    if (plataforma === 'twitch' && endereco) rede.loginTwitch(endereco)
    if (plataforma === 'youtube' && d.uso === 'referencia' && !endereco) throw new Erro(400, 'Cole o endereço do canal que você quer acompanhar.')
    const s = conta(c.seguidores); if (s != null) d.seguidores = s
    return d
  }
  rota('POST', 'criador/contas', 'dono', async ({ corpo }) => { const d = await lerConta(corpo); const id = db.inserir('contas', { ...d, criado: agora() }); if (d.seguidores != null) rede.medir(id, d.seguidores); await rede.atualizar(id); return { id } })
  rota('PUT', 'criador/contas/:id', 'dono', async ({ corpo, p }) => { const c = achar('contas', p.id); const d = await lerConta(corpo, c); db.mudar('contas', c.id, d); if (d.seguidores != null) rede.medir(c.id, d.seguidores); if (d.externo) await rede.atualizar(c.id) })
  rota('POST', 'criador/contas/:id/atualizar', 'dono', async ({ p }) => { const c = achar('contas', p.id); await rede.atualizar(c.id); const e = achar('contas', c.id).erro; if (e) throw new Erro(502, e) })
  rota('DELETE', 'criador/contas/:id', 'dono', ({ p }) => db.mudar('contas', achar('contas', p.id).id, { arquivado: 1 }))
  rota('PUT', 'criador/chaves', 'dono', async ({ corpo }) => {
    if ('youtube' in corpo) { const k = texto(corpo.youtube, 100); if (k) { if (!/^[\w-]{20,80}$/.test(k)) throw new Erro(400, 'Essa chave do YouTube não parece certa.'); await rede.testarYouTube(k) } segredos.guardar('youtube', k || null) }
    if ('twitch_id' in corpo) {
      const antes = segredos.ler('twitch'); const id = texto(corpo.twitch_id, 80); const segredo = texto(corpo.twitch_segredo, 120); if (id && !segredo) throw new Erro(400, 'Preencha as duas chaves da Twitch.')
      segredos.guardar('twitch', id ? { id, segredo } : null); if (id) try { await rede.testarTwitch() } catch (e) { segredos.guardar('twitch', antes); throw e }
    }
    rede.esquecer()
  })

  // ---------- conteúdos ----------
  const lerConteudo = (c) => ({ titulo: exigido(c.titulo, 'título', 200), gancho: texto(c.gancho, 1000), roteiro: texto(c.roteiro, 20000), legenda: texto(c.legenda, 5000), formato: um(c.formato || 'curto', FORMATOS, 'Escolha o formato.'), perfil_id: perfil(c.perfil_id).id, estado: um(c.estado || 'ideia', ESTADOS_C, 'Etapa desconhecida.'), projeto_id: c.projeto_id ? achar('projetos', c.projeto_id).id : null, atualizado: agora(),
    ...('prazo' in c && { prazo: dia(c.prazo) }), ...('progresso' in c && { progresso: numero(c.progresso, 'progresso', { max: 100, inteiro: true }) }), ...('falta' in c && { falta: texto(c.falta, 200) }), ...('foto' in c && { foto: foto(c.foto) || '' }) })
  rota('POST', 'criador/conteudos', 'dono', ({ corpo }) => ({ id: db.inserir('conteudos', { ...lerConteudo(corpo), criado: agora() }) }))
  rota('PUT', 'criador/conteudos/:id', 'dono', ({ corpo, p }) => db.mudar('conteudos', achar('conteudos', p.id).id, lerConteudo(corpo)))
  rota('POST', 'criador/conteudos/:id/etapa', 'dono', ({ corpo, p }) => db.mudar('conteudos', achar('conteudos', p.id).id, { estado: um(corpo.estado, ESTADOS_C, 'Etapa desconhecida.'), atualizado: agora() }))
  rota('DELETE', 'criador/conteudos/:id', 'dono', ({ p }) => db.transacao(() => { const c = achar('conteudos', p.id); db.rodar('DELETE FROM postagens WHERE conteudo_id=? AND feito=0', c.id); db.mudar('conteudos', c.id, { arquivado: 1 }) }))

  // ---------- postagens ----------
  function lerPostagem(c) {
    const ct = achar('contas', c.conta_id, 'Escolha a conta.'); const cont = c.conteudo_id ? achar('conteudos', c.conteudo_id) : null
    return { conta_id: ct.id, conteudo_id: cont?.id ?? null, titulo: texto(c.titulo, 200) || cont?.titulo || exigido('', 'título'), formato: um(c.formato || cont?.formato || 'curto', FORMATOS, 'Escolha o formato.'), quando: quando(c.quando), feito: c.feito ? 1 : 0, link: url(c.link), views: conta(c.views), curtidas: conta(c.curtidas), comentarios: conta(c.comentarios), medido: conta(c.views) == null ? null : agora() }
  }
  /** Quando não sobra nada agendado, o conteúdo vai para Postado. */
  const fechar = (id) => { if (id && db.um('SELECT 1 FROM postagens WHERE conteudo_id=? AND feito=1', id) && !db.um('SELECT 1 FROM postagens WHERE conteudo_id=? AND feito=0', id)) db.mudar('conteudos', id, { estado: 'postado', atualizado: agora() }) }
  rota('POST', 'criador/postagens', 'dono', ({ corpo }) => db.transacao(() => { const d = lerPostagem(corpo); const id = db.inserir('postagens', d); fechar(d.conteudo_id); return { id } }))
  rota('PUT', 'criador/postagens/:id', 'dono', ({ corpo, p }) => db.transacao(() => { const x = achar('postagens', p.id); const d = lerPostagem(corpo); db.mudar('postagens', x.id, d); fechar(d.conteudo_id) }))
  rota('POST', 'criador/postagens/:id/feito', 'dono', ({ corpo, p }) => db.transacao(() => { const x = achar('postagens', p.id); const n = localISO(new Date()); db.mudar('postagens', x.id, { feito: 1, link: url(corpo.link), quando: x.quando > n || corpo.agora ? n : x.quando }); fechar(x.conteudo_id) }))
  rota('DELETE', 'criador/postagens/:id', 'dono', ({ p }) => { const x = achar('postagens', p.id); if (x.externo) throw new Erro(409, 'Esse post veio do canal e voltaria na próxima atualização.'); db.rodar('DELETE FROM postagens WHERE id=?', x.id) })

  // ---------- em alta e ideias ----------
  rota('GET', 'criador/alta', 'dono', async ({ busca }) => {
    const [google, youtube, twitch] = await Promise.all([rede.google(), rede.doPais(), rede.jogos()]); const desde = localISO(new Date(Date.now() - 30 * 864e5))
    // Vistas por dia: um vídeo de ontem com 5 mil vale mais que um de um mês com 10 mil.
    const acompanhados = db.todos("SELECT p.*, c.nome conta FROM postagens p JOIN contas c ON c.id=p.conta_id WHERE c.uso='referencia' AND c.arquivado=0 AND c.perfil_id=? AND p.quando>=? AND p.views>0", Number(busca.get('perfil')) || 0, desde).map((p) => ({ ...p, por_dia: Math.round(p.views / Math.max(1, (Date.now() - new Date(p.quando)) / 864e5)) })).sort((a, b) => b.por_dia - a.por_dia).slice(0, 20)
    return { google, youtube, twitch, acompanhados }
  })
  rota('GET', 'criador/nicho', 'dono', ({ busca }) => rede.nicho(exigido(busca.get('termo'), 'assunto', 80)))
  rota('POST', 'criador/ideias', 'dono', async ({ corpo }) => {
    const dono = perfil(corpo.perfil_id); const uso = dono.loja ? 'empresa' : 'pessoal'; const g = await rede.google()
    const temas = dono.tema.split(/[,;\n]/).map((t) => t.trim()).filter(Boolean)
    const fios = db.todos("SELECT material, cor FROM filamentos WHERE arquivado=0 AND efeito<>'' AND (fechados>0 OR aberto_g>0)").map((f) => `${f.material} ${f.cor}`)
    return { tem_tema: temas.length > 0, lista: ideias({ uso, temas, fios, pecas: db.todos('SELECT id, nome FROM projetos WHERE arquivado=0 ORDER BY id DESC LIMIT 60'), altas: g.itens.slice(0, 8).map((x) => x.termo), semente: numero(corpo.semente || 1, 'semente', { max: 1e9 }), formato: Object.hasOwn(FORMATOS, corpo.formato) ? corpo.formato : '' }) }
  })

  return { ...rede, naHora: () => db.todos("SELECT p.id, p.titulo, p.quando, c.nome conta, c.plataforma, f.id perfil_id, f.nome perfil FROM postagens p JOIN contas c ON c.id=p.conta_id JOIN perfis f ON f.id=c.perfil_id WHERE p.feito=0 AND c.arquivado=0 AND f.arquivado=0 AND p.quando<=? AND p.quando>=? ORDER BY p.quando", localISO(new Date(Date.now() + 10 * 6e4)), `${hoje(new Date(Date.now() - 864e5))}T00:00`) }
}
