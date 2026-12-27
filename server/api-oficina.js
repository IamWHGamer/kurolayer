// Oficina (impressoras ao vivo e fila), clientes, busca geral e a pasta de arquivos do estúdio.
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { agora, hoje } from './banco.js'
import { Erro } from './seguranca.js'
import { criarImpressoras, ipDeCasa } from './impressora.js'

export const PASTAS = { footage: ['Footage', 'Gravações dos vídeos'], modelos: ['Modelos STL', 'Peças para gravar e mostrar'], thumbs: ['Thumbnails', 'Capas e rascunhos'], broll: ['B-Roll', 'Cenas de apoio'], audio: ['Banco de Áudio', 'Músicas e efeitos'] }
const TIPOS = /\.(mp4|mov|m4v|webm|mkv|avi|jpe?g|png|webp|gif|heic|psd|stl|3mf|step|stp|obj|gcode|mp3|wav|m4a|aac|ogg|flac|srt|txt|pdf)$/i
const TOCA = { mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', flac: 'audio/flac', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' }

export function rotasOficina({ rota, db, neg, texto, exigido, numero, dia, achar, segredos, mudou, ligado, portas }) {
  const maquinas = criarImpressoras({ db, segredos, mudou, ligado, portas })
  const minutosDe = (p) => p.itens.reduce((s, i) => s + i.minutos * i.quantidade, 0)
  const nomeDe = (p) => p.itens.map((i) => (i.quantidade > 1 ? `${i.quantidade}x ` : '') + i.nome).join(', ')
  function fioDe(p) {
    const soma = new Map(); for (const i of p.itens) for (const m of i.materiais) soma.set(m.filamento_id, (soma.get(m.filamento_id) || 0) + m.gramas * i.quantidade)
    const [id, g] = [...soma].sort((a, b) => b[1] - a[1])[0] || []; const f = id && db.um('SELECT material, cor, hex FROM filamentos WHERE id=?', id)
    return f ? { nome: `${f.material} ${f.cor}`, hex: f.hex, gramas: Math.round([...soma.values()].reduce((s, x) => s + x, 0)), de: Math.round(g), cores: soma.size } : null
  }
  const curto = (p) => ({ id: p.id, nome: nomeDe(p), cliente: p.cliente, foto: p.itens.find((i) => i.foto)?.foto || null, minutos: minutosDe(p), fio: fioDe(p), estado: p.estado, impressora_id: p.impressora_id, entrega: p.entrega })
  const nomeI = (i, n) => `Impressora #${String(n + 1).padStart(2, '0')}`

  function impressoras() {
    return db.todos('SELECT * FROM impressoras WHERE arquivado=0 ORDER BY id').map((i, n) => {
      const ao = maquinas.situacao(i.id); const p = db.um("SELECT * FROM pedidos WHERE impressora_id=? AND estado='imprimindo' ORDER BY iniciado IS NULL, iniciado, id", i.id); const pedido = p && curto(neg.pedidoCompleto(p))
      const r = { id: i.id, numero: nomeI(i, n), nome: i.nome, modelo: i.modelo, estado: i.estado, minutos: i.minutos, conexao: i.ip ? ao || { online: false, erro: 'Conexão desligada' } : null, pedido, pct: null, restante: null, estimado: false }
      if (ao?.online) { Object.assign(r, { pct: ao.pct, restante: ao.restante }); if (i.estado !== 'manutencao' && !(ao.estado === 'livre' && pedido)) r.estado = ao.estado }
      else if (pedido && pedido.minutos > 0) { const foi = (Date.now() - new Date(p.iniciado || p.atualizado)) / 6e4; Object.assign(r, { estimado: true, pct: Math.max(0, Math.min(99, Math.round((foi / pedido.minutos) * 100))), restante: Math.max(0, Math.round(pedido.minutos - foi)) }) }
      return r
    })
  }
  /** O que está parado esperando alguém. */
  function alertas() {
    return impressoras().flatMap((i) => {
      const s = i.estado === 'pausada' ? `${i.numero} pausada${i.conexao?.codigo ? `: erro ${i.conexao.codigo}` : ''}` : i.estado === 'falhou' ? `${i.numero}: a impressão falhou` : i.estado === 'terminou' && i.pedido ? `${i.numero} terminou o pedido ${i.pedido.id}` : i.estado === 'manutencao' ? `${i.numero} em manutenção` : i.pedido && i.estimado && i.restante === 0 ? `${i.numero}: o pedido ${i.pedido.id} já deve ter terminado` : ''
      return s ? [{ texto: s, impressora_id: i.id, grave: ['pausada', 'falhou'].includes(i.estado) }] : []
    })
  }

  rota('GET', 'oficina', 'equipe', ({ sessao }) => {
    const r = { impressoras: impressoras(), alertas: alertas(), fila: db.todos("SELECT * FROM pedidos WHERE estado IN ('novo','aceito','imprimindo','pronto') ORDER BY CASE estado WHEN 'imprimindo' THEN 0 WHEN 'aceito' THEN 1 WHEN 'novo' THEN 2 ELSE 3 END, entrega IS NULL, entrega, id").map((p) => curto(neg.pedidoCompleto(p))) }
    if (sessao.papel === 'dono') {
      const p = db.todos("SELECT * FROM projetos WHERE arquivado=0 AND minutos>0 AND materiais<>'[]' ORDER BY id DESC LIMIT 1")[0]
      if (p) { const custo = neg.custoDe([{ ...p, quantidade: 1, materiais: JSON.parse(p.materiais), insumos: JSON.parse(p.insumos) }]); r.conta = { id: p.id, nome: p.nome, custo, sugerido: neg.precoSugerido(custo), margem: neg.ajustes().margem } }
    }
    return r
  })

  // ---------- impressoras ----------
  const ler = (c) => ({ nome: exigido(c.nome, 'nome da impressora', 60), modelo: texto(c.modelo, 60), watts: numero(c.watts || 150, 'consumo', { max: 10000, inteiro: true }), estado: c.estado === 'manutencao' ? 'manutencao' : 'livre', manutencao: dia(c.manutencao), notas: texto(c.notas, 1000) })
  /** Endereço e código da impressora: só o gestor muda, e trocar o endereço exige digitar o código de novo. */
  function ligacao(c, sessao, antes) {
    if (sessao.papel !== 'dono' || !('ip' in c)) return null
    const ip = texto(c.ip, 40); const codigo = texto(c.codigo, 32); const serie = texto(c.serie, 40)
    if (!ip) return antes?.ip ? { ip: '' } : null
    if (!ipDeCasa(ip) && !(portas && ip === '127.0.0.1')) throw new Erro(400, 'Esse endereço não parece ser da sua rede. Ele aparece na tela da impressora, em Rede, parecido com 192.168.0.20.')
    if (!codigo) { if (antes?.ip === ip) return null; throw new Erro(400, 'Digite o código de acesso que aparece na tela da impressora.') }
    return { ip, codigo, serie }
  }
  rota('GET', 'impressoras', 'equipe', () => db.todos('SELECT * FROM impressoras WHERE arquivado=0 ORDER BY id').map((i) => ({ ...i, pedidos: db.todos("SELECT id, cliente FROM pedidos WHERE impressora_id=? AND estado='imprimindo'", i.id) })))
  const guardar = (id, l) => { if (!l) return; db.mudar('impressoras', id, { ip: l.ip }); maquinas.conectar(id, l); maquinas.sincronizar(id) }
  rota('POST', 'impressoras', 'equipe', ({ corpo, sessao }) => { const d = ler(corpo); const l = ligacao(corpo, sessao); const id = db.inserir('impressoras', d); guardar(id, l); return { id } })
  rota('PUT', 'impressoras/:id', 'equipe', ({ corpo, p, sessao }) => { const i = achar('impressoras', p.id); const d = ler(corpo); const l = ligacao(corpo, sessao, i); db.mudar('impressoras', i.id, d); neg.atualizarImpressora(i.id); guardar(i.id, l) })
  rota('DELETE', 'impressoras/:id', 'equipe', ({ p }) => { const i = achar('impressoras', p.id); db.mudar('impressoras', i.id, { arquivado: 1, ip: '' }); segredos.guardar(`impressora-${i.id}`, null); maquinas.sincronizar() })
  rota('POST', 'impressoras/:id/comando', 'equipe', ({ corpo, p }) => maquinas.comandar(achar('impressoras', p.id).id, texto(corpo.comando, 20)))
  rota('GET', 'impressoras/:id/camera', 'equipe', async ({ p }) => ({ jpeg: (await maquinas.quadro(achar('impressoras', p.id).id)).toString('base64') }))
  rota('POST', 'pedidos/:id/comecar', 'equipe', ({ corpo, p }) => db.transacao(() => {
    const ped = achar('pedidos', p.id); if (ped.estado !== 'aceito') throw new Erro(409, 'Só dá para começar um pedido que está na fila.')
    const i = corpo.impressora_id ? achar('impressoras', corpo.impressora_id) : null; if (i?.estado === 'manutencao') throw new Erro(409, `${i.nome} está em manutenção.`)
    if (i && db.um("SELECT 1 FROM pedidos WHERE impressora_id=? AND estado='imprimindo'", i.id)) throw new Erro(409, `${i.nome} já está com outro pedido.`)
    if (i) db.mudar('pedidos', ped.id, { impressora_id: i.id }); neg.mudarEstado(ped.id, 'imprimindo')
  }))

  rota('GET', 'buscar', 'equipe', ({ busca, sessao }) => {
    const q = texto(busca.get('q'), 80); if (q.length < 2) return []
    const t = `%${q.replace(/[\\%_]/g, '\\$&')}%`; const e = "ESCAPE '\\'"
    return [
      ...db.todos(`SELECT DISTINCT p.id, p.cliente FROM pedidos p LEFT JOIN itens i ON i.pedido_id=p.id WHERE p.cliente LIKE ? ${e} OR i.nome LIKE ? ${e} OR CAST(p.id AS TEXT)=? ORDER BY p.id DESC LIMIT 5`, t, t, q.replace('#', '')).map((p) => ({ tipo: 'Pedido', nome: `#${p.id} ${p.cliente}`, tela: 'pedidos', id: p.id })),
      ...db.todos(`SELECT id, nome FROM clientes WHERE nome LIKE ? ${e} OR email LIKE ? ${e} OR (?<>'' AND telefone LIKE ?) ORDER BY id DESC LIMIT 5`, t, t, q.replace(/\D/g, ''), `%${q.replace(/\D/g, '')}%`).map((c) => ({ tipo: 'Cliente', nome: c.nome, tela: 'clientes', id: c.id })),
      ...db.todos(`SELECT id, nome FROM projetos WHERE arquivado=0 AND nome LIKE ? ${e} ORDER BY id DESC LIMIT 5`, t).map((p) => ({ tipo: 'Projeto', nome: p.nome, tela: 'projetos', id: p.id })),
      ...db.todos(`SELECT id, material, cor, marca FROM filamentos WHERE arquivado=0 AND material||' '||cor||' '||marca LIKE ? ${e} LIMIT 5`, t).map((f) => ({ tipo: 'Filamento', nome: [f.material, f.cor, f.marca].filter(Boolean).join(' '), tela: 'filamentos', id: f.id })),
      ...(sessao.papel === 'dono' ? db.todos(`SELECT c.id, c.titulo, c.perfil_id FROM conteudos c JOIN perfis f ON f.id=c.perfil_id WHERE c.arquivado=0 AND f.arquivado=0 AND c.titulo LIKE ? ${e} ORDER BY c.atualizado DESC LIMIT 5`, t).map((c) => ({ tipo: 'Conteúdo', nome: c.titulo, tela: 'c_ideias', id: c.id, perfil: c.perfil_id })) : []),
    ]
  })

  // ---------- arquivos do estúdio: pastas comuns do Windows ----------
  const videos = path.join(os.homedir(), 'Videos'); const raiz = () => neg.ajustes().estudio_pasta || path.join(fs.existsSync(videos) ? videos : os.homedir(), '3D Ashiko')
  const grupo = (k) => { if (!Object.hasOwn(PASTAS, k)) throw new Erro(404, 'Não achei essa pasta.'); return path.join(raiz(), PASTAS[k][0]) }
  const listar = (p) => { try { return fs.readdirSync(p, { withFileTypes: true }).filter((x) => x.isFile() && TIPOS.test(x.name)).map((x) => x.name) } catch { return [] } }
  rota('GET', 'criador/arquivos', 'dono', () => ({ pasta: raiz(), grupos: Object.entries(PASTAS).map(([k, [nome, sobre]]) => ({ k, nome, sobre, n: listar(grupo(k)).length })) }))
  rota('GET', 'criador/arquivos/:k', 'dono', ({ p }) => { const g = grupo(p.k); return listar(g).map((nome) => { const s = fs.statSync(path.join(g, nome)); return { nome, bytes: s.size, quando: s.mtime.toISOString(), toca: !!TOCA[nome.split('.').pop().toLowerCase()] && s.size < 25e6 } }).sort((a, b) => b.quando.localeCompare(a.quando)).slice(0, 300) })
  rota('GET', 'criador/arquivos/:k/:nome', 'dono', ({ p }) => {
    let nome; try { nome = decodeURIComponent(p.nome) } catch { nome = '' }; const g = grupo(p.k); const tipo = TOCA[nome.split('.').pop().toLowerCase()]
    if (!tipo || !listar(g).includes(nome)) throw new Erro(404, 'Não achei esse arquivo.')
    const alvo = path.join(g, nome); if (fs.statSync(alvo).size > 25e6) throw new Erro(413, 'Esse arquivo é grande para abrir aqui. Abra pela pasta no PC.')
    return { tipo, base64: fs.readFileSync(alvo).toString('base64') }
  })
  rota('POST', 'criador/arquivos/:k/abrir', 'dono', ({ p, local }) => { if (!local) throw new Erro(403, 'A pasta só abre no PC.'); const g = grupo(p.k); fs.mkdirSync(g, { recursive: true }); if (process.platform === 'win32') spawn('explorer.exe', [g], { detached: true, stdio: 'ignore' }).unref() })
  rota('POST', 'criador/arquivos/:k', 'dono', async ({ p, envio, busca }) => {
    if (!envio) throw new Erro(400, 'O arquivo não chegou.')
    const pedido = texto(busca.get('nome'), 200).replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').replace(/^[. ]+|[. ]+$/g, ''); if (!TIPOS.test(pedido)) throw new Erro(400, 'Esse tipo de arquivo não entra na biblioteca. Use vídeo, foto, áudio ou modelo 3D.')
    const g = grupo(p.k); fs.mkdirSync(g, { recursive: true }); const { name, ext } = path.parse(pedido); let nome = pedido; for (let n = 2; fs.existsSync(path.join(g, nome)); n++) nome = `${name} (${n})${ext}`
    const alvo = path.join(g, nome); try { await fs.promises.rename(envio, alvo) } catch { await fs.promises.copyFile(envio, alvo, fs.constants.COPYFILE_EXCL) }
    return { nome }
  })

  /** Números da tela inicial. */
  const hub = () => { const l = impressoras(); return {
    ativas: l.filter((i) => ['imprimindo', 'preparando'].includes(i.estado)).length, maquinas: l.length, pendentes: db.um("SELECT COUNT(*) n FROM pedidos WHERE estado IN ('novo','aceito')").n,
    editando: db.um("SELECT COUNT(*) n FROM conteudos c JOIN perfis f ON f.id=c.perfil_id WHERE c.arquivado=0 AND f.arquivado=0 AND c.estado IN ('gravar','editar','pronto')").n, canais: db.um("SELECT COUNT(*) n FROM contas c JOIN perfis f ON f.id=c.perfil_id WHERE c.arquivado=0 AND f.arquivado=0 AND c.uso<>'referencia'").n,
  } }
  const passos = (celular) => { const a = neg.ajustes(); return { filamentos: !!db.um('SELECT 1 FROM filamentos WHERE arquivado=0'), projeto: !!db.um('SELECT 1 FROM projetos WHERE arquivado=0 AND publicado=1'), custos: !!(a.whatsapp || a.email || a.instagram) && !!db.um("SELECT 1 FROM ajustes WHERE chave='kwh'"), iphone: celular } }
  return { maquinas, alertas, hub, passos, hoje, agora }
}
