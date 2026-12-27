// Clientes: cadastro, pedidos de cada um e o login, que só o dono cria.
import { agora } from './banco.js'
import { contatoDe } from './clientes.js'
import { Erro, embaralharSenha } from './seguranca.js'
import { foneCompleto, soFone } from '../src/lib/telefone.js'

export function rotasClientes({ rota, db, neg, clientes, texto, exigido, achar, nomeUsuario, validarSenha }) {
  const nomeDe = (p) => p.itens.map((i) => (i.quantidade > 1 ? `${i.quantidade}x ` : '') + i.nome).join(', ')
  const vale = (p) => !['orcamento', 'novo', 'cancelado'].includes(p.estado)

  function ler(corpo, id) {
    const bruto = texto(corpo.telefone, 30); const telefone = soFone(bruto)
    if (bruto && !foneCompleto(bruto)) throw new Erro(400, 'Coloque o telefone completo, com DDD.')
    const outro = telefone && clientes.porTelefone(telefone); if (outro && outro.id !== id) throw new Erro(409, `Esse telefone já é de ${outro.nome}. Abra o cadastro dessa pessoa.`)
    const email = texto(corpo.email, 120).toLowerCase(); if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Erro(400, 'Confira o e-mail.')
    return { nome: exigido(corpo.nome, 'nome', 80), telefone, email, cep: texto(corpo.cep, 12), endereco: texto(corpo.endereco, 160), bairro: texto(corpo.bairro, 80), cidade: texto(corpo.cidade, 80), uf: texto(corpo.uf, 2).toUpperCase(), notas: texto(corpo.notas, 1000) }
  }
  /** Muda o cadastro e leva o contato novo para a conta e para os pedidos ainda em andamento. */
  function gravar(id, corpo) {
    const antes = achar('clientes', id); const d = ler({ ...antes, ...corpo }, antes.id); db.mudar('clientes', antes.id, d)
    const de = contatoDe(antes); const para = contatoDe(d)
    if (antes.nome !== d.nome || de !== para) {
      if (antes.usuario_id) db.mudar('usuarios', antes.usuario_id, { nome: d.nome, contato: para })
      for (const p of db.todos("SELECT id, cliente, contato FROM pedidos WHERE cliente_id=? AND estado NOT IN ('entregue','cancelado')", antes.id)) {
        db.mudar('pedidos', p.id, { ...(p.cliente === antes.nome && { cliente: d.nome }), ...((!p.contato || soFone(p.contato) === antes.telefone && antes.telefone || p.contato === de) && { contato: para }) })
      }
    }
    return { ...antes, ...d }
  }
  const criar = (corpo) => { const d = ler(corpo); return { id: db.inserir('clientes', { ...d, criado: agora() }), usuario_id: null, ...d } }

  rota('GET', 'clientes', 'equipe', () => {
    const m = new Map(db.todos('SELECT c.*, u.usuario login, u.ativo FROM clientes c LEFT JOIN usuarios u ON u.id=c.usuario_id').map((c) => [c.id, { ...c, conta: !!(c.usuario_id && c.ativo), pedidos: 0, total: 0, ultimo: null }]))
    for (const l of db.todos('SELECT * FROM pedidos WHERE cliente_id IS NOT NULL ORDER BY id')) { const c = m.get(l.cliente_id); if (!c) continue; c.pedidos++; c.ultimo = l.criado; if (vale(l)) c.total += neg.pedidoCompleto(l).total }
    return [...m.values()].sort((a, b) => (b.ultimo || b.criado).localeCompare(a.ultimo || a.criado))
  })
  rota('GET', 'clientes/:id', 'equipe', ({ p }) => {
    const c = achar('clientes', p.id, 'Não achei esse cliente.'); const u = c.usuario_id ? db.um('SELECT usuario, ativo FROM usuarios WHERE id=?', c.usuario_id) : null
    const lista = db.todos('SELECT * FROM pedidos WHERE cliente_id=? ORDER BY id DESC', c.id).map((l) => { const x = neg.pedidoCompleto(l); return { id: x.id, nome: nomeDe(x), estado: x.estado, total: x.total, falta: vale(x) ? x.falta : 0, criado: x.criado } })
    const boas = lista.filter(vale); return { ...c, login: u && { usuario: u.usuario, ativo: !!u.ativo }, lista, total: boas.reduce((s, x) => s + x.total, 0), falta: boas.reduce((s, x) => s + x.falta, 0) }
  })
  rota('POST', 'clientes', 'equipe', ({ corpo }) => ({ id: criar(corpo).id }))
  rota('PUT', 'clientes/:id', 'equipe', ({ corpo, p }) => db.transacao(() => { gravar(p.id, corpo) }))
  rota('DELETE', 'clientes/:id', 'dono', ({ p }) => {
    const c = achar('clientes', p.id)
    if (c.usuario_id) throw new Erro(409, 'Esse cliente tem login. Bloqueie o acesso em vez de apagar.')
    if (db.um('SELECT 1 FROM pedidos WHERE cliente_id=?', c.id)) throw new Erro(409, 'Esse cliente tem pedidos, então o cadastro fica guardado.')
    db.rodar('DELETE FROM clientes WHERE id=?', c.id)
  })
  // Cria o login ou muda o que existe: senha nova, bloquear, liberar.
  rota('POST', 'clientes/:id/login', 'dono', async ({ corpo, p }) => {
    const c = achar('clientes', p.id)
    if (c.usuario_id) {
      const d = { ativo: corpo.ativo ? 1 : 0 }; if (corpo.senha) d.senha = await embaralharSenha(validarSenha(corpo.senha))
      return db.transacao(() => { db.mudar('usuarios', c.usuario_id, d); if (!d.ativo || d.senha) db.rodar('DELETE FROM sessoes WHERE usuario_id=?', c.usuario_id) })
    }
    const usuario = nomeUsuario(corpo.usuario); const senha = await embaralharSenha(validarSenha(corpo.senha))
    db.transacao(() => {
      if (db.um('SELECT 1 FROM usuarios WHERE usuario=?', usuario)) throw new Erro(409, 'Já existe alguém com esse nome de usuário.')
      if (achar('clientes', c.id).usuario_id) throw new Erro(409, 'Esse cliente já tem login.')
      const id = db.inserir('usuarios', { nome: c.nome, usuario, senha, papel: 'cliente', contato: contatoDe(c), criado: agora() })
      db.mudar('clientes', c.id, { usuario_id: id }); clientes.mostrarNaConta({ ...c, usuario_id: id })
    })
  })
  return { gravar, criar }
}
