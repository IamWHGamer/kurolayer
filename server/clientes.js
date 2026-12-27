// Cadastro de clientes. O telefone identifica a pessoa: um número, um cadastro.
import { CAMPOS_CLIENTE, foneCompleto, mostraFone, separarContato, soFone } from '../src/lib/telefone.js'

const agora = () => new Date().toISOString(); const chave = (n) => String(n || '').trim().replace(/\s+/g, ' ').toLowerCase()
export const contatoDe = (c) => mostraFone(c.telefone) || c.email

export function criarClientes(db) {
  const um = (id) => db.um('SELECT * FROM clientes WHERE id=?', Number(id) || 0)
  const porTelefone = (v) => (foneCompleto(v) ? db.um('SELECT * FROM clientes WHERE telefone=?', soFone(v)) : null)
  /** O e-mail só decide quando os telefones não se contradizem. */
  function porContato({ telefone, email }) {
    const t = porTelefone(telefone); if (t) return t
    if (!email) return null
    const l = db.todos('SELECT * FROM clientes WHERE email=? COLLATE NOCASE', email).filter((c) => !telefone || !c.telefone)
    return l.length === 1 ? l[0] : null
  }
  const novo = (d) => um(db.inserir('clientes', { nome: d.nome, telefone: d.telefone || '', email: d.email || '', usuario_id: d.usuario_id ?? null, criado: d.criado || agora() }))
  function completar(c, x) {
    const d = {}; if (!c.telefone && x.telefone && !porTelefone(x.telefone)) d.telefone = x.telefone
    if (!c.email && x.email) d.email = x.email
    if (Object.keys(d).length) db.mudar('clientes', c.id, d)
    return { ...c, ...d }
  }
  /** Acha o cadastro certo ou cria um. Sem contato nenhum, só o nome igual e único serve. */
  function ligar(nome, contato, criado) {
    const x = separarContato(contato); const c = porContato(x); if (c) return completar(c, x)
    if (!x.telefone && !x.email) { const l = db.todos('SELECT * FROM clientes').filter((k) => chave(k.nome) === chave(nome)); if (l.length === 1) return l[0] }
    return novo({ nome, ...x, criado })
  }
  /** Toda conta de cliente tem um cadastro. */
  function daConta(u) {
    const c = db.um('SELECT * FROM clientes WHERE usuario_id=?', u.id); if (c) return c
    const x = separarContato(u.contato); const a = porContato(x)
    if (a && !a.usuario_id) { db.mudar('clientes', a.id, { usuario_id: u.id }); return completar({ ...a, usuario_id: u.id }, x) }
    return novo({ nome: u.nome, usuario_id: u.id, criado: u.criado, ...x, ...(a && { telefone: '' }) })
  }
  /** Os pedidos já confirmados passam a aparecer na conta da pessoa. */
  const mostrarNaConta = (c) => { if (c.usuario_id) db.rodar("UPDATE pedidos SET usuario_id=? WHERE cliente_id=? AND usuario_id IS NULL AND estado NOT IN ('novo','cancelado')", c.usuario_id, c.id) }
  /** Pedido de visitante só ganha cadastro, e só aparece na conta de alguém, depois que a equipe confirma. */
  function confirmar(p) {
    const c = um(p.cliente_id) || ligar(p.cliente, p.contato, p.criado)
    db.mudar('pedidos', p.id, { cliente_id: c.id, ...(!p.usuario_id && c.usuario_id && { usuario_id: c.usuario_id }) })
  }
  return { um, porTelefone, porContato, ligar, daConta, mostrarNaConta, confirmar, novo, CAMPOS: CAMPOS_CLIENTE }
}

/** Primeira vez: monta os cadastros a partir das contas e dos pedidos que já existem. */
export function montarClientes(db) {
  const k = criarClientes(db)
  for (const u of db.todos("SELECT * FROM usuarios WHERE papel='cliente' ORDER BY id")) { const c = k.daConta(u); db.rodar('UPDATE pedidos SET cliente_id=? WHERE usuario_id=? AND cliente_id IS NULL', c.id, u.id) }
  const l = db.todos(`SELECT p.id, p.cliente, p.contato, p.criado, p.estado, c.nome canal FROM pedidos p LEFT JOIN canais c ON c.id=p.canal_id LEFT JOIN usuarios u ON u.id=p.usuario_id
    WHERE p.cliente_id IS NULL AND COALESCE(u.papel,'cliente')='cliente' ORDER BY TRIM(p.contato)='', p.id`)
  for (const p of l) {
    if (p.canal && chave(p.canal) === chave(p.cliente)) continue // venda importada sem nome de comprador
    const c = ['novo', 'cancelado'].includes(p.estado) ? k.porContato(separarContato(p.contato)) : k.ligar(p.cliente, p.contato, p.criado)
    if (c) db.rodar('UPDATE pedidos SET cliente_id=? WHERE id=?', c.id, p.id)
  }
}
