// Todas as rotas do app. O PC e o iPhone conversam com a empresa só por aqui.
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { agora, hoje } from './banco.js'
import { Erro, criarFreio, embaralharSenha, validarSenha } from './seguranca.js'
import { AJUSTES_PADRAO, ESTADOS } from './negocio.js'
import { rotasLoja } from './api-loja.js'
import { rotasGestao } from './api-gestao.js'
import { rotasBambu } from './api-bambu.js'
import { rotasSite } from './api-site.js'
import { rotasCriador } from './api-criador.js'
import { rotasOficina } from './api-oficina.js'
import { rotasClientes } from './api-clientes.js'
import { rotasKuro } from './kuro.js'
import { contatoDe, criarClientes } from './clientes.js'
import { separarContato } from '../src/lib/telefone.js'
import { chavePix } from '../src/lib/pix.js'
import { corOk } from '../src/lib/tema.js'

// ---------- conferência do que chega ----------
const texto = (v, max = 200) => String(v ?? '').trim().slice(0, max)
const exigido = (v, nome, max) => { const t = texto(v, max); if (!t) throw new Erro(400, `Preencha: ${nome}.`); return t }
function numero(v, nome, { min = 0, max = 1e9, inteiro = false } = {}) {
  const n = Number(v ?? 0)
  if (!Number.isFinite(n) || n < min || n > max) throw new Erro(400, `Confira o valor de "${nome}".`)
  return inteiro ? Math.round(n) : n
}
const centavos = (v, nome, o) => numero(v, nome, { ...o, inteiro: true })
const dia = (v) => (/^\d{4}-\d\d-\d\d$/.test(v || '') ? v : null)
const foto = (v) => (/^[\w-]{20,40}\.(jpg|png|webp)$/.test(v || '') ? v : null)
function hex(v) { if (!/^#[0-9a-f]{6}$/i.test(v || '')) throw new Erro(400, 'Escolha a cor do filamento.'); return v.toLowerCase() }

// O Tailscale usa sempre a faixa 100.64 a 100.127. É o endereço que funciona fora de casa.
const doTailscale = (nome, ip) => /tailscale/i.test(nome) && /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(ip)
export const enderecoDeFora = (placas = os.networkInterfaces()) => Object.entries(placas).flatMap(([n, l]) => l.filter((e) => e.family === 'IPv4' && doTailscale(n, e.address)).map((e) => e.address))[0] || null

export function enderecosDaRede(placas = os.networkInterfaces()) {
  const lista = []
  for (const [nome, ends] of Object.entries(placas)) {
    for (const e of ends) {
      if (e.family !== 'IPv4' || e.internal || e.address.startsWith('169.254.')) continue
      const virtual = /virtual|vethernet|wsl|docker|vmware|hyper-v/i.test(nome)
      const peso = virtual ? 9 : e.address.startsWith('192.168.') ? 0 : e.address.startsWith('10.') ? 1 : 2
      lista.push({ peso, ip: e.address })
    }
  }
  return lista.sort((a, b) => a.peso - b.peso).map((l) => l.ip)
}

export function criarApi({ db, seg, neg, pasta, porta, segredos, criarBambu, criarSite, criarPagamentos, criarRede, aoMudarMarca, vigiar, portasImpressora }) {
  const rotas = []
  const nivel = { balcao: 0, cliente: 1, equipe: 2, dono: 3 }
  const rota = (metodo, caminho, papel, fn) => rotas.push({ metodo, partes: caminho.split('/'), papel, fn })
  let versao = Date.now(); const mudou = () => { versao++ }
  const bambu = criarBambu(mudou); const mp = criarPagamentos(mudou); const site = criarSite(mudou, () => vitrine(), mp)
  const freioVisita = criarFreio(10, 3600e3)

  const equipe = (s) => nivel[s.papel] >= 2
  const achar = (tabela, id, msg) => {
    const l = db.um(`SELECT * FROM ${tabela} WHERE id=?`, Number(id) || 0)
    if (!l) throw new Erro(404, msg || 'Não encontrei esse item. Ele pode ter sido apagado.')
    return l
  }
  const materiais = (lista) => (Array.isArray(lista) ? lista : []).slice(0, 16)
    .map((m) => ({ filamento_id: neg.filamento(Number(m.filamento_id) || 0).id, gramas: numero(m.gramas, 'gramas', { max: 50000 }) }))
    .filter((m) => m.gramas > 0)
  const insumos = (lista) => (Array.isArray(lista) ? lista : []).slice(0, 30)
    .map((m) => ({ insumo_id: neg.insumo(Number(m.insumo_id) || 0).id, quantidade: numero(m.quantidade, 'quantidade do insumo', { max: 1e6 }) })).filter((m) => m.quantidade > 0)

  const clientes = criarClientes(db)
  const comuns = { clientes, rota, db, seg, neg, pasta, texto, exigido, centavos, numero, dia, foto, achar, materiais, insumos, bambu, site, mp, segredos, mudou }
  rotasLoja(comuns); const dadosRelatorio = rotasGestao(comuns); rotasBambu({ ...comuns, dadosRelatorio }); rotasSite(comuns); const rede = rotasCriador({ ...comuns, criarRede }); const oficina = rotasOficina({ ...comuns, ligado: vigiar || !!portasImpressora, portas: portasImpressora })

  const ouvido = rotasKuro(comuns)
  const cadastro = rotasClientes({ ...comuns, nomeUsuario, validarSenha })

  // ---------- entrada ----------
  rota('GET', 'estado', null, (c) => ({ app: 'camada', versao: 1, configurado: !!db.um("SELECT 1 FROM usuarios WHERE papel='dono'"), local: c.local, empresa: neg.ajustes().empresa, marca: marca(), balcao: !!c.sessao?.balcao }))
  rota('GET', 'prova', null, ({ busca }) => seg.provar(busca.get('q'), busca.get('n')))
  rota('POST', 'comecar', null, async (c) => {
    if (!c.local) throw new Erro(403, 'O primeiro cadastro só pode ser feito no PC da empresa.')
    const empresa = exigido(c.corpo.empresa, 'nome da empresa', 80)
    const r = await seg.primeiroDono({ nome: exigido(c.corpo.nome, 'seu nome', 80), usuario: nomeUsuario(c.corpo.usuario), senha: c.corpo.senha, aparelho: c.corpo.aparelho })
    salvarAjuste('empresa', empresa)
    return r
  })
  rota('POST', 'entrar', null, (c) => seg.pedirAcesso(c.corpo, c.ip))
  rota('POST', 'entrar/codigo', null, (c) => seg.confirmarAcesso(c.corpo, c.ip))
  rota('POST', 'parear', null, (c) => seg.parear(c.corpo, c.ip))
  rota('POST', 'sair', 'cliente', (c) => { db.rodar('DELETE FROM sessoes WHERE id=?', c.sessao.id) })

  function nomeUsuario(v) {
    const u = texto(v, 40).toLowerCase()
    if (!/^[a-z0-9._-]{3,40}$/.test(u)) throw new Erro(400, 'O nome de usuário precisa ter 3 letras ou mais, sem espaço nem acento.')
    return u
  }
  const salvarAjuste = (k, v) => db.rodar('INSERT INTO ajustes(chave,valor) VALUES(?,?) ON CONFLICT(chave) DO UPDATE SET valor=excluded.valor', k, JSON.stringify(v))

  const marca = () => { const a = neg.ajustes(); return { cor: a.cor, fundo: a.cor_fundo, letra: a.letra, logo: a.logo, icone: a.icone } }

  // O app pergunta isso a cada poucos segundos para saber se algo mudou.
  rota('GET', 'pulso', 'cliente', ({ sessao }) => ({
    versao,
    acessos: seg.acessosPendentes(sessao),
    postar: sessao.papel === 'dono' ? rede.naHora() : [],
    ...(sessao.papel === 'dono' && {
      imprimindo: db.um("SELECT COUNT(*) n FROM pedidos WHERE estado='imprimindo'").n, fila: db.um("SELECT COUNT(*) n FROM pedidos WHERE estado='aceito'").n,
      agendados: db.um('SELECT COUNT(*) n FROM postagens p JOIN contas c ON c.id=p.conta_id JOIN perfis f ON f.id=c.perfil_id WHERE p.feito=0 AND c.arquivado=0 AND f.arquivado=0 AND p.quando>=?', hoje() + 'T00:00').n,
    }),
    ...(sessao.papel === 'dono' && oficina.hub()), alertas: equipe(sessao) ? oficina.alertas() : [],
    novos: equipe(sessao) ? db.um("SELECT COUNT(*) n FROM pedidos WHERE estado='novo'").n : 0,
    tickets: equipe(sessao) ? db.um("SELECT COUNT(*) n FROM tickets WHERE estado='aberto'").n : db.um("SELECT COUNT(*) n FROM tickets WHERE estado='respondido' AND usuario_id=?", sessao.usuario_id).n,
  }))
  rota('GET', 'eu', 'cliente', ({ sessao }) => ({
    usuario: { ...seg.publico({ ...sessao, id: sessao.usuario_id }) }, sessao: sessao.id,
    sessoes: db.todos('SELECT id, aparelho, tipo, criado, visto FROM sessoes WHERE usuario_id=? ORDER BY visto DESC', sessao.usuario_id),
    reservas: db.um('SELECT COUNT(*) n FROM reservas WHERE usuario_id=?', sessao.usuario_id).n, tem_celular: seg.donoTemCelular(),
  }))
  rota('PUT', 'eu', 'cliente', ({ sessao, corpo }) => db.transacao(() => {
    db.mudar('usuarios', sessao.usuario_id, { nome: exigido(corpo.nome, 'nome', 80), contato: texto(corpo.contato, 120) }); if (sessao.papel !== 'cliente') return
    // Sem dizer de quem é o telefone: quem pergunta aqui é outro cliente.
    try { acompanharConta(sessao.usuario_id) } catch (e) { throw e.status === 409 ? new Erro(409, 'Não deu para usar esse telefone. Fale com a gente para trocar.') : e }
  }))
  /** O que muda na conta do cliente muda também no cadastro. */
  function acompanharConta(id) {
    const u = achar('usuarios', id); const c = clientes.daConta(u); const x = separarContato(u.contato)
    cadastro.gravar(c.id, { nome: u.nome, ...(x.telefone && { telefone: x.telefone }), ...(x.email && { email: x.email }) })
  }
  rota('POST', 'eu/senha', 'cliente', async ({ sessao, corpo }) => {
    validarSenha(corpo.nova)
    await seg.conferirMinhaSenha(sessao.usuario_id, corpo.atual)
    const senha = await embaralharSenha(corpo.nova)
    db.transacao(() => {
      db.mudar('usuarios', sessao.usuario_id, { senha })
      db.rodar('DELETE FROM sessoes WHERE usuario_id=? AND id<>?', sessao.usuario_id, sessao.id)
    })
  })
  rota('POST', 'eu/reservas', 'cliente', async ({ sessao, corpo }) => { await seg.conferirMinhaSenha(sessao.usuario_id, corpo.senha); return { reservas: seg.novasReservas(sessao.usuario_id) } })
  const ondeEstou = () => ({ enderecos: [...enderecosDaRede(), `${os.hostname().toLowerCase()}.local`].map((h) => `http://${h}:${porta()}`), fora: !!enderecoDeFora() })
  rota('POST', 'eu/parear', 'cliente', async ({ sessao, corpo }) => {
    await seg.conferirMinhaSenha(sessao.usuario_id, corpo.senha)
    return { ...seg.criarPareamento(sessao.usuario_id), ...ondeEstou() }
  })
  // O iPhone pergunta isto quando conecta, para aprender sozinho um endereço novo do PC.
  rota('GET', 'eu/enderecos', 'cliente', () => ondeEstou())
  rota('DELETE', 'eu/sessoes/:id', 'cliente', ({ sessao, p }) => { db.rodar('DELETE FROM sessoes WHERE id=? AND usuario_id=?', Number(p.id), sessao.usuario_id) })
  rota('POST', 'acessos/:id/ver', 'cliente', ({ sessao, p }) => seg.verCodigo(sessao, p.id))
  rota('POST', 'acessos/:id/negar', 'cliente', ({ sessao, p }) => seg.negarAcesso(sessao, p.id))

  // ---------- usuários (só o dono) ----------
  rota('GET', 'usuarios', 'dono', () => db.todos(`SELECT u.id, u.nome, u.usuario, u.papel, u.contato, u.ativo, u.criado,
    (SELECT COUNT(*) FROM sessoes s WHERE s.usuario_id=u.id) aparelhos, (SELECT COUNT(*) FROM pedidos p WHERE p.usuario_id=u.id) pedidos FROM usuarios u ORDER BY u.papel='dono' DESC, u.papel='equipe' DESC, u.nome`))
  const papel = (v) => { if (!['equipe', 'cliente'].includes(v)) throw new Erro(400, 'Escolha o tipo de acesso.'); return v }
  rota('POST', 'usuarios', 'dono', async ({ corpo }) => {
    const usuario = nomeUsuario(corpo.usuario)
    if (db.um('SELECT 1 FROM usuarios WHERE usuario=?', usuario)) throw new Erro(409, 'Já existe alguém com esse nome de usuário.')
    const senha = await embaralharSenha(validarSenha(corpo.senha))
    return db.transacao(() => {
      const id = db.inserir('usuarios', { nome: exigido(corpo.nome, 'nome', 80), usuario, senha, papel: papel(corpo.papel), contato: texto(corpo.contato, 120), criado: agora() })
      if (corpo.papel === 'cliente') clientes.mostrarNaConta(clientes.daConta(achar('usuarios', id)))
      return { id }
    })
  })
  rota('PUT', 'usuarios/:id', 'dono', async ({ corpo, p }) => {
    const u = achar('usuarios', p.id)
    if (u.papel === 'dono') throw new Erro(400, 'Seus próprios dados ficam em Minha conta.')
    const d = { nome: exigido(corpo.nome, 'nome', 80), papel: papel(corpo.papel), contato: texto(corpo.contato, 120), ativo: corpo.ativo ? 1 : 0 }
    if (corpo.senha) d.senha = await embaralharSenha(validarSenha(corpo.senha))
    db.transacao(() => {
      db.mudar('usuarios', u.id, d)
      if (d.papel === 'cliente') acompanharConta(u.id); else db.rodar('UPDATE clientes SET usuario_id=NULL WHERE usuario_id=?', u.id)
      if (!d.ativo || d.senha) db.rodar('DELETE FROM sessoes WHERE usuario_id=?', u.id)
    })
  })

  // ---------- ajustes ----------
  rota('GET', 'ajustes', 'dono', () => ({ ...neg.ajustes(), cartao: mp.situacao(), enderecos: enderecosDaRede().map((h) => `http://${h}:${porta()}`) }))
  rota('POST', 'cartao', 'dono', async ({ corpo }) => { await mp.conectar(corpo.token); return mp.situacao() })
  rota('DELETE', 'cartao', 'dono', () => { mp.desligar(); return mp.situacao() })
  rota('PUT', 'ajustes', 'dono', ({ corpo }) => {
    if (corpo.pix && !chavePix(corpo.pix, corpo.pix_tipo)) throw new Erro(400, 'Essa chave Pix não confere com o tipo escolhido. Veja os números e o tipo da chave.')
    for (const k of ['cor', 'cor_fundo']) if (k in corpo && !corOk(corpo[k])) throw new Erro(400, 'Escolha uma cor válida.')
    db.transacao(() => {
    for (const [k, padrao] of Object.entries(AJUSTES_PADRAO)) {
      if (!(k in corpo)) continue
      salvarAjuste(k, typeof padrao === 'number' ? numero(corpo[k], k, { inteiro: true, max: 1e6 }) : typeof padrao === 'boolean' ? !!corpo[k] : texto(corpo[k], 300))
    }
    })
    aoMudarMarca?.(marca())
  })

  // ---------- vitrine ----------
  function vitrine() {
    const a = neg.ajustes()
    return {
      empresa: a.empresa, frase: a.frase, contato: { whatsapp: a.whatsapp, email: a.email, instagram: a.instagram, tiktok: a.tiktok, youtube: a.youtube, endereco: a.endereco, horario: a.horario },
      logo: a.logo,
      projetos: db.todos('SELECT id, nome, descricao, categoria, preco, prazo_dias, foto, materiais, estoque FROM projetos WHERE publicado=1 AND arquivado=0 ORDER BY id DESC')
        .map(({ materiais: m, estoque, ...pr }) => ({ ...pr, pronta: estoque > 0, cores: JSON.parse(m).map((x) => db.um('SELECT cor, hex, cores, efeito, material FROM filamentos WHERE id=?', x.filamento_id)).filter(Boolean).map((f) => ({ ...f, cores: JSON.parse(f.cores) })) })),
      avaliacoes: db.todos('SELECT a.id, a.estrelas, a.texto, a.resposta, a.criado, u.nome FROM avaliacoes a JOIN usuarios u ON u.id=a.usuario_id WHERE a.visivel=1 ORDER BY a.id DESC LIMIT 12')
        .map((r) => ({ ...r, nome: r.nome.split(' ')[0] })),
      nota: db.um('SELECT ROUND(AVG(estrelas),1) media, COUNT(*) total FROM avaliacoes WHERE visivel=1'),
    }
  }
  rota('GET', 'vitrine', null, vitrine)
  // Pedido feito pela vitrine. O preço vem sempre do cadastro, nunca de quem pede.
  rota('POST', 'vitrine/pedido', null, ({ sessao: s0, corpo, ip }) => {
    const sessao = s0?.balcao ? null : s0
    if (!sessao) { freioVisita.checar(ip); freioVisita.contar(ip) }
    const pr = db.um('SELECT * FROM projetos WHERE id=? AND publicado=1 AND arquivado=0', Number(corpo.projeto_id) || 0)
    if (!pr) throw new Erro(404, 'Esse projeto não está mais à venda.')
    const quantidade = numero(corpo.quantidade || 1, 'quantidade', { min: 1, max: 500, inteiro: true })
    return db.transacao(() => {
      const id = db.inserir('pedidos', {
        usuario_id: sessao?.usuario_id ?? null, cliente_id: (sessao ? sessao.papel === 'cliente' && clientes.daConta(achar('usuarios', sessao.usuario_id)) : clientes.porContato(separarContato(corpo.contato)))?.id ?? null, cliente: sessao ? sessao.nome : exigido(corpo.nome, 'seu nome', 80),
        contato: sessao?.contato || exigido(corpo.contato, 'WhatsApp ou e-mail', 120), recado: texto(corpo.recado, 1000), criado: agora(), atualizado: agora(),
      })
      db.inserir('itens', { pedido_id: id, projeto_id: pr.id, nome: pr.nome, quantidade, preco: pr.preco, minutos: pr.minutos, materiais: pr.materiais, insumos: pr.insumos })
      return { id }
    })
  })

  // ---------- pedidos ----------
  function mostrarPedido(p, sessao) {
    const c = neg.pedidoCompleto(p)
    c.copia = neg.pixDe(c); c.cartao = neg.podePagar(c) && mp.situacao().ligado; delete c.chave; delete c.mp
    if (sessao.papel !== 'dono') { delete c.custo; delete c.lucro; delete c.custo_material; delete c.custo_energia; delete c.custo_desgaste; delete c.custo_insumos; delete c.taxa; delete c.taxa_pct; delete c.taxa_fixo }
    if (sessao.papel !== 'cliente') c.ficha = clientes.um(p.cliente_id)
    if (sessao.papel === 'cliente') {
      delete c.cliente_id; delete c.notas; delete c.impressora; delete c.impressora_id
      c.itens = c.itens.map(({ materiais: _m, insumos: _i, minutos: _t, ...i }) => i)
      delete c.canal; delete c.canal_id; delete c.externo; delete c.do_estoque
      c.pix = neg.podePagar(c) ? neg.ajustes().pix : ''
    }
    c.avaliado = !!db.um('SELECT 1 FROM avaliacoes WHERE pedido_id=?', p.id)
    return c
  }
  rota('GET', 'pedidos', 'cliente', ({ sessao }) => (equipe(sessao)
    ? db.todos('SELECT * FROM pedidos ORDER BY id DESC LIMIT 500') : db.todos('SELECT * FROM pedidos WHERE usuario_id=? ORDER BY id DESC', sessao.usuario_id)).map((p) => mostrarPedido(p, sessao)))
  function lerPedido(corpo, antigo) {
    const canal = corpo.canal_id ? achar('canais', corpo.canal_id) : null
    let u = corpo.usuario_id ? achar('usuarios', corpo.usuario_id) : null; const nome = texto(corpo.cliente, 80) || u?.nome || exigido('', 'nome do cliente')
    // Cadastro escolhido na tela, conta do cliente ou, se vier só o texto, quem tiver o mesmo telefone.
    const f = corpo.ficha && typeof corpo.ficha === 'object' ? corpo.ficha : null; let c
    if (corpo.cliente_id) c = f ? cadastro.gravar(corpo.cliente_id, { ...f, nome: texto(f.nome, 80) || nome }) : achar('clientes', corpo.cliente_id, 'Não achei esse cliente.')
    else if (f) c = f.telefone || f.email ? cadastro.criar({ ...f, nome }) : { ...clientes.ligar(nome, '') }
    else if (u?.papel === 'cliente') c = clientes.daConta(u)
    else if (!u) c = clientes.ligar(nome, corpo.contato)
    if (corpo.cliente_id || f) u = c.usuario_id ? achar('usuarios', c.usuario_id) : u?.papel === 'cliente' ? null : u
    else u ||= c?.usuario_id ? achar('usuarios', c.usuario_id) : null
    const itens = (Array.isArray(corpo.itens) ? corpo.itens : []).slice(0, 50).map((i) => ({
      projeto_id: i.projeto_id ? achar('projetos', i.projeto_id).id : null, nome: exigido(i.nome, 'nome da peça', 120),
      quantidade: numero(i.quantidade, 'quantidade', { min: 1, max: 5000, inteiro: true }), preco: centavos(i.preco, 'preço'),
      minutos: numero(i.minutos, 'tempo', { max: 1e6, inteiro: true }), materiais: JSON.stringify(materiais(i.materiais)), insumos: JSON.stringify(insumos(i.insumos)),
    }))
    if (!itens.length) throw new Erro(400, 'Coloque pelo menos uma peça no pedido.')
    const d = {
      usuario_id: u?.id ?? null, cliente_id: c?.id ?? null, cliente: nome, contato: (f ? contatoDe(c) : texto(corpo.contato, 120)) || (c && contatoDe(c)) || u?.contato || '',
      desconto: centavos(corpo.desconto, 'desconto'), frete: centavos(corpo.frete, 'frete'), entrega: dia(corpo.entrega), notas: texto(corpo.notas, 2000),
      impressora_id: corpo.impressora_id ? achar('impressoras', corpo.impressora_id).id : null, atualizado: agora(),
      envio: corpo.envio ? 1 : 0, transportadora: texto(corpo.transportadora, 60), rastreio: texto(corpo.rastreio, 60), do_estoque: corpo.do_estoque ? 1 : 0, validade: dia(corpo.validade), canal_id: canal?.id ?? null,
      // A taxa fica gravada no pedido: mudar o canal depois não altera vendas antigas.
      ...(canal ? (antigo?.canal_id === canal.id ? {} : { taxa_pct: canal.percentual, taxa_fixo: canal.fixo }) : { taxa_pct: 0, taxa_fixo: 0 }),
    }
    if (d.desconto > itens.reduce((s, i) => s + i.preco * i.quantidade, 0)) throw new Erro(400, 'O desconto está maior que o pedido.')
    return { d, itens }
  }
  rota('POST', 'pedidos', 'equipe', ({ corpo }) => {
    return db.transacao(() => {
      const { d, itens } = lerPedido(corpo)
      const id = db.inserir('pedidos', { ...d, estado: corpo.estado === 'orcamento' ? 'orcamento' : 'aceito', criado: agora() })
      for (const i of itens) db.inserir('itens', { pedido_id: id, ...i })
      return { id }
    })
  })
  rota('PUT', 'pedidos/:id', 'equipe', ({ corpo, p }) => {
    const antigo = achar('pedidos', p.id)
    db.transacao(() => {
      const { d, itens } = lerPedido(corpo, antigo); if (antigo.produzido) delete d.do_estoque
      db.mudar('pedidos', antigo.id, d)
      // Depois de impresso, as peças ficam travadas: o filamento já foi baixado.
      if (!antigo.produzido) {
        db.rodar('DELETE FROM itens WHERE pedido_id=?', antigo.id)
        for (const i of itens) db.inserir('itens', { pedido_id: antigo.id, ...i })
      }
      for (const i of new Set([antigo.impressora_id, d.impressora_id])) if (i) neg.atualizarImpressora(i)
    })
  })
  rota('POST', 'pedidos/:id/estado', 'equipe', ({ corpo, p }) => {
    if (!ESTADOS.includes(corpo.estado)) throw new Erro(400, 'Etapa desconhecida.')
    db.transacao(() => { if (corpo.estado !== 'cancelado') { const ped = achar('pedidos', p.id); if (ped.estado === 'novo') clientes.confirmar(ped) } neg.mudarEstado(Number(p.id), corpo.estado) })
  })
  // A empresa responde se consegue fazer. Só o "sim" libera o pagamento.
  rota('POST', 'pedidos/:id/responder', 'equipe', ({ corpo, p }) => db.transacao(() => {
    const ped = achar('pedidos', p.id); if (ped.estado !== 'novo') throw new Erro(409, 'Esse pedido já foi respondido.')
    if (!corpo.aprovar) { db.mudar('pedidos', ped.id, { motivo: texto(corpo.motivo, 500) }); return neg.mudarEstado(ped.id, 'cancelado') }
    clientes.confirmar(ped); const c = neg.pedidoCompleto(ped)
    if (!(c.subtotal > 0)) {
      // Orçamento sem preço: vira proposta, e quem aprova é o cliente.
      const preco = centavos(corpo.preco, 'preço'); if (!(preco > 0)) throw new Erro(400, 'Coloque o preço para mandar a proposta.')
      if (c.itens.length > 1) throw new Erro(400, 'Esse pedido tem várias peças. Coloque o preço de cada uma em Editar.')
      db.mudar('itens', c.itens[0].id, { preco: Math.round(preco / c.itens[0].quantidade) })
      const vale = new Date(); vale.setDate(vale.getDate() + 7)
      db.mudar('pedidos', ped.id, { estado: 'orcamento', validade: hoje(vale), frete: centavos(corpo.frete, 'frete'), entrega: dia(corpo.entrega) || ped.entrega, ...(corpo.frete > 0 && { envio: 1 }), atualizado: agora() }); return
    }
    db.mudar('pedidos', ped.id, { frete: centavos(corpo.frete, 'frete'), entrega: dia(corpo.entrega) || ped.entrega, ...(corpo.frete > 0 && { envio: 1 }), motivo: '' })
    neg.mudarEstado(ped.id, 'aceito')
  }))
  rota('GET', 'pedidos/:id/link', 'equipe', ({ p }) => { const ped = achar('pedidos', p.id); const base = site.endereco(); return { link: base ? `${base}/acompanhar/${site.chaveDe(ped)}` : '' } })
  rota('POST', 'pedidos/:id/cartao', 'cliente', async ({ sessao, p }) => {
    const ped = achar('pedidos', p.id, 'Não achei esse pedido.'); if (!equipe(sessao) && ped.usuario_id !== sessao.usuario_id) throw new Erro(404, 'Não achei esse pedido.')
    const base = site.endereco(); return { link: await mp.link(ped, base ? `${base}/acompanhar/${site.chaveDe(ped)}` : '') }
  })
  rota('POST', 'pedidos/:id/conferir', 'cliente', async ({ sessao, p }) => {
    const ped = achar('pedidos', p.id, 'Não achei esse pedido.'); if (!equipe(sessao) && ped.usuario_id !== sessao.usuario_id) throw new Erro(404, 'Não achei esse pedido.')
    return { achados: await mp.conferir(ped.id) }
  })
  rota('POST', 'pedidos/:id/rastreio', 'equipe', ({ corpo, p }) => db.mudar('pedidos', achar('pedidos', p.id).id, { envio: 1, transportadora: texto(corpo.transportadora, 60), rastreio: texto(corpo.rastreio, 60), atualizado: agora() }))
  rota('POST', 'pedidos/:id/aprovar', 'cliente', ({ sessao, p }) => {
    const ped = achar('pedidos', p.id)
    if (ped.usuario_id !== sessao.usuario_id) throw new Erro(404, 'Não achei esse pedido.')
    if (ped.estado !== 'orcamento') throw new Erro(409, 'Esse orçamento já foi respondido.')
    if (ped.validade && ped.validade < hoje()) throw new Erro(409, 'Esse orçamento venceu. Abra um ticket para pedir outro.')
    neg.mudarEstado(ped.id, 'aceito')
  })
  rota('POST', 'pedidos/:id/cancelar', 'cliente', ({ sessao, p }) => {
    const ped = achar('pedidos', p.id)
    if (ped.usuario_id !== sessao.usuario_id) throw new Erro(404, 'Não achei esse pedido.')
    if (!['novo', 'orcamento'].includes(ped.estado)) throw new Erro(409, 'Esse pedido já foi aceito. Abra um ticket para falar com a gente.')
    neg.mudarEstado(ped.id, 'cancelado')
  })
  rota('POST', 'pedidos/:id/pagamento', 'equipe', ({ sessao, corpo, p }) => {
    const ped = achar('pedidos', p.id)
    const devolver = !!corpo.devolver
    if (devolver && sessao.papel !== 'dono') throw new Erro(403, 'Só o dono pode registrar devolução.')
    const valor = centavos(corpo.valor, 'valor', { min: 1 })
    if (devolver && valor > neg.pedidoCompleto(ped).pago) throw new Erro(400, 'A devolução está maior que o valor pago.')
    if (ped.estado === 'orcamento') throw new Erro(409, 'O cliente ainda não aprovou este orçamento.')
    neg.pagar(ped, { valor, devolver, forma: texto(corpo.forma, 30), dia: dia(corpo.dia) })
  })

  // ---------- filamentos ----------
  rota('GET', 'filamentos', 'equipe', ({ sessao }) => neg.filamentosComUso(sessao.papel === 'dono'))
  /** Uma cor só, ou de 2 a 8 cores com o jeito que elas aparecem no fio. */
  function lerCores(c) {
    const efeito = ['degrade', 'paralelo'].includes(c.efeito) ? c.efeito : ''
    if (!efeito) return { hex: hex(c.hex), cores: '[]', efeito: '' }
    const l = (Array.isArray(c.cores) ? c.cores : []).slice(0, 8).map(hex); if (l.length < 2) throw new Erro(400, 'Um filamento multicolorido precisa de duas cores ou mais.')
    return { hex: l[0], cores: JSON.stringify(l), efeito }
  }
  const lerFilamento = (c) => ({
    marca: texto(c.marca, 60), material: exigido(c.material, 'material', 30).toUpperCase(), cor: exigido(c.cor, 'nome da cor', 50), ...lerCores(c),
    diametro: numero(c.diametro || 1.75, 'diâmetro', { min: 1, max: 4 }), peso_rolo: numero(c.peso_rolo || 1000, 'peso do rolo', { min: 50, max: 20000 }),
    tara: numero(c.tara, 'peso do carretel vazio', { max: 5000 }), minimo_g: numero(c.minimo_g ?? 300, 'aviso de estoque', { max: 1e6 }), bico: texto(c.bico, 20), mesa: texto(c.mesa, 20), local: texto(c.local, 60), notas: texto(c.notas, 1000), foto: foto(c.foto),
  })
  function novoFilamento(c, sessao) {
    const d = lerFilamento(c)
    const rolos = numero(c.fechados, 'rolos fechados', { max: 1000, inteiro: true }); const aberto = numero(c.aberto_g, 'gramas no rolo aberto', { max: 1e6 })
    const preco = centavos(c.preco_rolo, 'preço do rolo')
    // Mesma marca, material e cor? Soma no que já existe em vez de duplicar.
    const igual = db.um('SELECT * FROM filamentos WHERE arquivado=0 AND lower(marca)=lower(?) AND material=? AND lower(cor)=lower(?) AND peso_rolo=? AND diametro=? AND efeito=?', d.marca, d.material, d.cor, d.peso_rolo, d.diametro, d.efeito)
    const comprado = !!c.comprado && sessao.papel === 'dono'
    const id = igual ? igual.id : db.inserir('filamentos', { ...d, preco_rolo: preco, criado: agora() })
    const lote = texto(c.lote, 60)
    if (aberto > 0) neg.entrarAberto(id, aberto, { lote, tara: d.tara })
    if (rolos > 0) neg.comprar(id, { lote, tara: d.tara, rolos, preco_rolo: preco || igual?.preco_rolo || 0, registrar: comprado })
    return { id, somado: !!igual }
  }
  rota('POST', 'filamentos', 'equipe', ({ corpo, sessao }) => db.transacao(() => novoFilamento(corpo, sessao)))
  rota('POST', 'filamentos/lote', 'equipe', ({ corpo, sessao }) => {
    const lista = Array.isArray(corpo.lista) ? corpo.lista.slice(0, 200) : []
    if (!lista.length) throw new Erro(400, 'A lista está vazia.')
    return db.transacao(() => lista.map((c) => novoFilamento(c, sessao)))
  })
  rota('PUT', 'filamentos/:id', 'equipe', ({ corpo, p, sessao }) => {
    const f = achar('filamentos', p.id); const d = lerFilamento({ ...corpo, peso_rolo: f.peso_rolo })
    if (sessao.papel === 'dono') d.preco_rolo = centavos(corpo.preco_rolo, 'preço do rolo')
    db.mudar('filamentos', f.id, d)
  })
  rota('POST', 'filamentos/:id/entrada', 'equipe', ({ corpo, p, sessao }) => db.transacao(() => {
    const f = achar('filamentos', p.id); const dono = sessao.papel === 'dono'
    neg.comprar(f.id, { lote: texto(corpo.lote, 60), rolos: numero(corpo.rolos, 'rolos', { min: 1, max: 1000, inteiro: true }), preco_rolo: dono ? centavos(corpo.preco_rolo, 'preço') : f.preco_rolo, registrar: dono })
  }))
  rota('POST', 'filamentos/:id/abrir', 'equipe', ({ p }) => db.transacao(() => {
    const f = achar('filamentos', p.id)
    neg.abrirRolo(f.id)
    db.inserir('movimentos', { filamento_id: f.id, tipo: 'abriu', gramas: 0, motivo: 'Abriu um rolo', dia: hoje(), criado: agora() })
  }))
  rota('POST', 'filamentos/:id/acertar', 'equipe', ({ corpo, p }) => db.transacao(() => {
    neg.acertar(achar('filamentos', p.id).id, { aberto_g: corpo.aberto_g == null ? null : numero(corpo.aberto_g, 'gramas no rolo aberto', { max: 1e6 }), fechados: numero(corpo.fechados, 'rolos fechados', { max: 1000, inteiro: true }) })
  }))
  rota('POST', 'filamentos/:id/perda', 'equipe', ({ corpo, p }) => { neg.ocorrer({ tipo: texto(corpo.motivo, 60) || 'Perda', filamento_id: achar('filamentos', p.id).id, gramas: numero(corpo.gramas, 'gramas perdidas', { min: 0.1, max: 1e6 }), minutos: 0, notas: '' }) })
  rota('GET', 'filamentos/:id/historico', 'equipe', ({ p, sessao }) => db.todos('SELECT * FROM movimentos WHERE filamento_id=? ORDER BY id DESC LIMIT 60', Number(p.id)).map((m) => { if (sessao.papel !== 'dono') delete m.custo; return m }))
  rota('DELETE', 'filamentos/:id', 'equipe', ({ p }) => {
    const f = achar('filamentos', p.id)
    const emUso = db.todos("SELECT i.materiais, p.id FROM itens i JOIN pedidos p ON p.id=i.pedido_id WHERE p.produzido=0 AND p.estado<>'cancelado'").find((i) => JSON.parse(i.materiais).some((m) => m.filamento_id === f.id))
    if (emUso) throw new Erro(409, `Esse filamento está no pedido ${emUso.id}, que ainda não foi impresso.`)
    db.mudar('filamentos', f.id, { arquivado: 1 })
  })

  // ---------- projetos ----------
  rota('GET', 'projetos', 'equipe', ({ sessao }) => db.todos(`SELECT p.*, (SELECT COALESCE(SUM(i.quantidade),0) FROM itens i JOIN pedidos o ON o.id=i.pedido_id WHERE i.projeto_id=p.id AND o.estado NOT IN ('cancelado','orcamento')) vendidos
    FROM projetos p WHERE arquivado=0 ORDER BY id DESC`).map((pr) => {
    const m = JSON.parse(pr.materiais); const r = { ...pr, materiais: m, insumos: JSON.parse(pr.insumos) }
    if (sessao.papel === 'dono') { r.custo = neg.custoDe([{ ...r, quantidade: 1 }]); r.sugerido = neg.precoSugerido(r.custo) }
    return r
  }))
  rota('POST', 'projetos/calcular', 'dono', ({ corpo }) => {
    const imp = corpo.impressora_id ? achar('impressoras', corpo.impressora_id) : null; const margem = corpo.margem == null || corpo.margem === '' ? neg.ajustes().margem : numero(corpo.margem, 'margem', { max: 10000 })
    const custo = neg.custoDe([{ quantidade: 1, minutos: numero(corpo.minutos, 'tempo', { max: 1e6 }), trabalho_min: numero(corpo.trabalho_min, 'seu tempo', { max: 1e5 }), materiais: materiais(corpo.materiais), insumos: insumos(corpo.insumos) }], imp?.watts)
    const preco = centavos(corpo.preco, 'preço') || null
    const canais = [{ id: null, nome: 'Venda direta', percentual: 0, fixo: 0, conferido: 1 }, ...db.todos('SELECT * FROM canais WHERE arquivado=0 ORDER BY id')].map((c) => {
      const sugerido = neg.precoSugerido(custo, { margem, percentual: c.percentual, fixo: c.fixo }); const venda = preco || sugerido; const taxa = Math.round((venda * c.percentual) / 100) + c.fixo
      return { id: c.id, nome: c.nome, percentual: c.percentual, fixo: c.fixo, conferido: c.conferido, sugerido, venda, taxa, sobra: venda - taxa - custo.total }
    })
    return { custo, margem, sugerido: canais[0].sugerido, canais }
  })
  const lerProjeto = (c, id) => ({
    nome: exigido(c.nome, 'nome do projeto', 120), descricao: texto(c.descricao, 2000), categoria: texto(c.categoria, 40), preco: centavos(c.preco, 'preço'),
    minutos: numero(c.minutos, 'tempo', { max: 1e6, inteiro: true }), prazo_dias: numero(c.prazo_dias ?? 7, 'prazo', { max: 365, inteiro: true }),
    materiais: JSON.stringify(materiais(c.materiais)), insumos: JSON.stringify(insumos(c.insumos)), trabalho_min: numero(c.trabalho_min, 'seu tempo', { max: 1e5, inteiro: true }), codigo: codigoDe(c.codigo, id), favorito: c.favorito ? 1 : 0, foto: foto(c.foto), publicado: c.publicado ? 1 : 0,
  })
  function codigoDe(v, id = 0) {
    const c = texto(v, 40); if (!c) return ''
    const outro = db.um('SELECT nome FROM projetos WHERE codigo=? AND id<>? AND arquivado=0', c, id)
    if (outro) throw new Erro(409, `Esse código de barras já é do projeto ${outro.nome}.`)
    return c
  }
  rota('POST', 'projetos/:id/produzir', 'equipe', ({ corpo, p }) => neg.produzir(achar('projetos', p.id).id, numero(corpo.quantidade, 'quantidade', { min: 1, max: 5000, inteiro: true }), corpo.impressora_id ? achar('impressoras', corpo.impressora_id).id : null))
  rota('POST', 'projetos/:id/estoque', 'equipe', ({ corpo, p }) => db.mudar('projetos', achar('projetos', p.id).id, { estoque: numero(corpo.estoque, 'peças prontas', { max: 1e6, inteiro: true }) }))
  rota('POST', 'projetos', 'equipe', ({ corpo }) => ({ id: db.inserir('projetos', { ...lerProjeto(corpo), criado: agora() }) }))
  rota('PUT', 'projetos/:id', 'equipe', ({ corpo, p }) => { const pr = achar('projetos', p.id); db.mudar('projetos', pr.id, lerProjeto(corpo, pr.id)) })
  rota('DELETE', 'projetos/:id', 'equipe', ({ p }) => db.mudar('projetos', achar('projetos', p.id).id, { arquivado: 1, publicado: 0 }))

  // ---------- dinheiro (só o dono) ----------
  rota('GET', 'financas', 'dono', ({ busca }) => {
    const mes = /^\d{4}-\d\d$/.test(busca.get('mes') || '') ? busca.get('mes') : hoje().slice(0, 7)
    return {
      resumo: neg.resumoMes(mes), meses: neg.ultimosMeses(6),
      lancamentos: db.todos('SELECT * FROM lancamentos WHERE substr(dia,1,7)=? ORDER BY dia DESC, id DESC', mes),
      a_receber: db.todos("SELECT * FROM pedidos WHERE estado NOT IN ('orcamento','novo','cancelado')").map(neg.pedidoCompleto).filter((p) => p.falta > 0).map((p) => ({ id: p.id, cliente: p.cliente, falta: p.falta, estado: p.estado })),
    }
  })
  rota('POST', 'financas', 'dono', ({ corpo }) => {
    if (!['receita', 'despesa', 'perda'].includes(corpo.tipo)) throw new Erro(400, 'Escolha o tipo do lançamento.')
    neg.lancar({ tipo: corpo.tipo, categoria: texto(corpo.categoria, 40), descricao: exigido(corpo.descricao, 'descrição'), valor: centavos(corpo.valor, 'valor', { min: 1 }), dia: dia(corpo.dia) || hoje(), automatico: 0 })
  })
  rota('DELETE', 'financas/:id', 'dono', ({ p }) => {
    const l = achar('lancamentos', p.id)
    if (l.venda_id) throw new Erro(409, 'Essa venda veio do caixa. Cancele a venda em Turnos.')
    if (l.automatico && l.tipo !== 'receita' && l.tipo !== 'compra') throw new Erro(409, 'Esse valor foi calculado pelo app e não dá para apagar.')
    db.transacao(() => {
      // Apagar o pagamento de um marketplace leva junto a taxa daquele pagamento.
      if (l.tipo === 'receita' && l.pedido_id) db.rodar("DELETE FROM lancamentos WHERE tipo='taxa' AND pedido_id=? AND criado>=? AND id=?", l.pedido_id, l.criado, l.id + 1)
      db.rodar('DELETE FROM lancamentos WHERE id=?', l.id)
    })
  })

  rota('GET', 'painel', 'equipe', ({ sessao }) => {
    const dono = sessao.papel === 'dono'
    const fil = neg.filamentosComUso(dono); const desde = hoje(new Date(Date.now() - 30 * 864e5))
    const abertos = db.todos("SELECT * FROM pedidos WHERE estado IN ('novo','aceito','imprimindo','pronto') ORDER BY entrega IS NULL, entrega, id").map((p) => mostrarPedido(p, sessao))
    const g = (t) => db.um('SELECT COALESCE(-SUM(gramas),0) g FROM movimentos WHERE tipo=? AND dia>=?', t, desde).g
    const r = {
      pedidos: abertos, filamentos: fil,
      estoque: { gramas: fil.reduce((s, f) => s + f.total_g, 0), fechados: fil.reduce((s, f) => s + f.fechados, 0), abertos: fil.filter((f) => f.aberto_g > 0).length, cores: fil.length },
      uso: { usado_g: g('uso'), perdido_g: g('perda') },
      impressoras: db.todos('SELECT id, nome, estado, minutos FROM impressoras WHERE arquivado=0 ORDER BY nome'),
      tickets: db.um("SELECT COUNT(*) n FROM tickets WHERE estado='aberto'").n,
      insumos: db.todos('SELECT id, nome, unidade, quantidade FROM insumos WHERE arquivado=0 AND quantidade<minimo ORDER BY nome'),
    }
    if (dono) {
      r.passos = oficina.passos(seg.donoTemCelular())
      r.meses = neg.ultimosMeses(6)
      r.falhas = db.um('SELECT COUNT(*) n FROM ocorrencias WHERE substr(dia,1,7)=?', hoje().slice(0, 7)).n
      r.estoque.valor = fil.reduce((s, f) => s + f.valor, 0)
      r.a_receber = db.todos("SELECT * FROM pedidos WHERE estado NOT IN ('orcamento','novo','cancelado')").map(neg.pedidoCompleto).reduce((s, p) => s + p.falta, 0)
      r.melhores = db.todos(`SELECT i.nome, SUM(i.quantidade) vendidos, SUM(i.quantidade*i.preco) total FROM itens i JOIN pedidos p ON p.id=i.pedido_id WHERE p.estado NOT IN ('orcamento','novo','cancelado') GROUP BY COALESCE(i.projeto_id, i.nome) ORDER BY total DESC LIMIT 5`)
    }
    return r
  })

  // ---------- tickets e avaliações ----------
  const meuTicket = (s, id) => { const t = achar('tickets', id, 'Não achei esse ticket.'); if (!equipe(s) && t.usuario_id !== s.usuario_id) throw new Erro(404, 'Não achei esse ticket.'); return t }
  rota('GET', 'tickets', 'cliente', ({ sessao }) => {
    const base = 'SELECT t.*, u.nome FROM tickets t JOIN usuarios u ON u.id=t.usuario_id'; const fim = " ORDER BY t.estado='fechado', t.atualizado DESC LIMIT 300"
    return equipe(sessao) ? db.todos(base + fim) : db.todos(`${base} WHERE t.usuario_id=?${fim}`, sessao.usuario_id)
  })
  rota('POST', 'tickets', 'cliente', ({ sessao, corpo }) => db.transacao(() => {
    const ped = corpo.pedido_id ? achar('pedidos', corpo.pedido_id) : null
    if (ped && !equipe(sessao) && ped.usuario_id !== sessao.usuario_id) throw new Erro(404, 'Não achei esse pedido.')
    const id = db.inserir('tickets', { usuario_id: sessao.usuario_id, pedido_id: ped?.id ?? null, assunto: exigido(corpo.assunto, 'assunto', 120), criado: agora(), atualizado: agora() })
    db.inserir('mensagens', { ticket_id: id, usuario_id: sessao.usuario_id, texto: exigido(corpo.texto, 'mensagem', 4000), criado: agora() })
    return { id }
  }))
  rota('GET', 'tickets/:id', 'cliente', ({ sessao, p }) => {
    const t = meuTicket(sessao, p.id)
    return { ...t, mensagens: db.todos('SELECT m.id, m.texto, m.criado, m.usuario_id, u.nome, u.papel FROM mensagens m JOIN usuarios u ON u.id=m.usuario_id WHERE ticket_id=? ORDER BY m.id', t.id) }
  })
  rota('POST', 'tickets/:id/mensagens', 'cliente', ({ sessao, p, corpo }) => db.transacao(() => {
    const t = meuTicket(sessao, p.id)
    db.inserir('mensagens', { ticket_id: t.id, usuario_id: sessao.usuario_id, texto: exigido(corpo.texto, 'mensagem', 4000), criado: agora() })
    db.mudar('tickets', t.id, { estado: t.usuario_id === sessao.usuario_id ? 'aberto' : 'respondido', atualizado: agora() })
  }))
  rota('POST', 'tickets/:id/fechar', 'cliente', ({ sessao, p }) => db.mudar('tickets', meuTicket(sessao, p.id).id, { estado: 'fechado', atualizado: agora() }))

  rota('GET', 'avaliacoes', 'cliente', ({ sessao }) => {
    const base = 'SELECT a.*, u.nome FROM avaliacoes a JOIN usuarios u ON u.id=a.usuario_id'
    return equipe(sessao) ? db.todos(`${base} ORDER BY a.id DESC LIMIT 300`) : db.todos(`${base} WHERE a.usuario_id=? ORDER BY a.id DESC`, sessao.usuario_id)
  })
  rota('POST', 'avaliacoes', 'cliente', ({ sessao, corpo }) => {
    const ped = achar('pedidos', corpo.pedido_id, 'Não achei esse pedido.')
    if (ped.usuario_id !== sessao.usuario_id) throw new Erro(404, 'Não achei esse pedido.')
    if (ped.estado !== 'entregue') throw new Erro(409, 'Dá para avaliar assim que o pedido for entregue.')
    if (db.um('SELECT 1 FROM avaliacoes WHERE pedido_id=?', ped.id)) throw new Erro(409, 'Você já avaliou esse pedido.')
    db.inserir('avaliacoes', { usuario_id: sessao.usuario_id, pedido_id: ped.id, estrelas: numero(corpo.estrelas, 'estrelas', { min: 1, max: 5, inteiro: true }), texto: texto(corpo.texto, 1000), criado: agora() })
  })
  rota('PUT', 'avaliacoes/:id', 'equipe', ({ p, corpo }) => db.mudar('avaliacoes', achar('avaliacoes', p.id).id, { resposta: texto(corpo.resposta, 1000), visivel: corpo.visivel ? 1 : 0 }))

  // ---------- fotos ----------
  rota('POST', 'fotos', 'equipe', ({ corpo }) => {
    const b = Buffer.from(String(corpo.base64 || '').replace(/^data:[^,]*,/, ''), 'base64')
    const ext = b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ? 'jpg' : b.subarray(0, 4).toString('latin1') === '\x89PNG' ? 'png' : b.subarray(8, 12).toString('latin1') === 'WEBP' ? 'webp' : null
    if (!ext) throw new Erro(400, 'Esse arquivo não é uma foto que eu consiga usar. Tente JPG ou PNG.')
    const nome = `${crypto.randomBytes(18).toString('base64url')}.${ext}`
    fs.writeFileSync(path.join(pasta, 'fotos', nome), b)
    return { foto: nome }
  })

  // Só o gestor manda arquivos grandes. Conferido antes de receber o primeiro byte.
  const podeEnviar = (token) => seg.sessaoDe(token)?.papel === 'dono'
  async function atender({ metodo, caminho, busca, corpo, token, ip, local, envio }) {
    const partes = caminho.split('/')
    for (const r of rotas) {
      if (r.metodo !== metodo || r.partes.length !== partes.length) continue
      const p = {}
      if (!r.partes.every((x, i) => (x[0] === ':' ? (p[x.slice(1)] = partes[i], true) : x === partes[i]))) continue
      const sessao = seg.sessaoDe(token)
      if (r.papel && !sessao) throw new Erro(401, 'Entre na sua conta para continuar.')
      const caixa = r.papel === 'caixa' && (sessao.balcao ? sessao.operador_nome : equipe(sessao)); const balcao = r.papel === 'balcao' && sessao.balcao
      if (r.papel && !caixa && !balcao && !(nivel[sessao.papel] >= nivel[r.papel])) throw new Erro(403, 'Seu acesso não inclui essa parte.')
      const saida = await r.fn({ sessao, corpo: corpo && typeof corpo === 'object' ? corpo : {}, busca, p, ip, local, envio })
      if (metodo !== 'GET' && !caminho.startsWith('kuro') && !['projetos/calcular', 'planilha', 'site/rascunho', 'criador/ideias'].includes(caminho)) versao++
      return saida ?? { ok: true }
    }
    throw new Erro(404, 'Caminho não encontrado.')
  }
  return { atender, podeEnviar, bambu, site, mp, rede, marca, maquinas: oficina.maquinas, ouvido }
}
