// Senhas, sessões e a regra principal: todo login novo precisa do código que aparece no celular.
import crypto from 'node:crypto'
import { promisify } from 'node:util'
import { agora } from './banco.js'

const scrypt = promisify(crypto.scrypt)
const VALIDADE_CODIGO = 5 * 60e3
const VALIDADE_SESSAO = 90 * 864e5
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex')
const iguais = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b))

export class Erro extends Error {
  constructor(status, msg) { super(msg); this.status = status }
}

export async function embaralharSenha(senha) {
  const sal = crypto.randomBytes(16)
  const h = await scrypt(senha, sal, 64)
  return `${sal.toString('hex')}:${h.toString('hex')}`
}
export async function conferirSenha(senha, guardada) {
  const [sal, h] = guardada.split(':')
  return iguais((await scrypt(senha, Buffer.from(sal, 'hex'), 64)).toString('hex'), h)
}
export function validarSenha(s) {
  if (typeof s !== 'string' || s.length < 8) throw new Erro(400, 'A senha precisa ter pelo menos 8 caracteres.')
  if (s.length > 200) throw new Erro(400, 'Essa senha é longa demais.')
  return s
}

// Freio contra tentativa e erro. Fica só na memória.
export function criarFreio(max, janela) {
  const m = new Map()
  return {
    checar(chave) {
      const t = Date.now()
      if (m.size > 5000) for (const [k, v] of m) if (v.fim < t) m.delete(k)
      const v = m.get(chave)
      if (v && v.fim > t && v.n >= max) throw new Erro(429, 'Muitas tentativas. Espere alguns minutos e tente de novo.')
    },
    contar(chave) {
      const t = Date.now(); const v = m.get(chave)
      if (!v || v.fim < t) m.set(chave, { n: 1, fim: t + janela }); else v.n++
    },
    limpar: (chave) => m.delete(chave),
  }
}

export function criarSeguranca(db) {
  const freioSenha = criarFreio(8, 10 * 60e3)
  const freioIp = criarFreio(40, 10 * 60e3)
  let senhaFalsa
  embaralharSenha('ninguém').then((h) => { senhaFalsa = h })

  const limparAparelho = (a = {}) => ({
    aparelho: String(a.nome || 'Aparelho').slice(0, 60),
    tipo: a.tipo === 'iphone' ? 'iphone' : a.tipo === 'pc' ? 'pc' : 'navegador',
  })
  const publico = (u) => ({ id: u.id, nome: u.nome, usuario: u.usuario, papel: u.papel, contato: u.contato })

  function abrirSessao(usuario, aparelho) {
    const token = crypto.randomBytes(32).toString('base64url')
    db.inserir('sessoes', { usuario_id: usuario.id, token_hash: sha(token), ...aparelho, criado: agora(), visto: agora() })
    return { token, usuario: publico(usuario) }
  }

  function novasReservas(usuarioId) {
    const codigos = Array.from({ length: 8 }, () => {
      const c = crypto.randomBytes(5).toString('hex').toUpperCase()
      return `${c.slice(0, 5)}-${c.slice(5)}`
    })
    db.transacao(() => {
      db.rodar('DELETE FROM reservas WHERE usuario_id=?', usuarioId)
      for (const c of codigos) db.inserir('reservas', { usuario_id: usuarioId, codigo_hash: sha(c) })
    })
    return codigos
  }

  // O celular do dono vê os códigos de todo mundo. Cada pessoa vê os seus no próprio celular.
  // Só enquanto o dono não tem nenhum iPhone conectado, o PC dele também pode mostrar.
  const donoTemCelular = () => !!db.um("SELECT 1 FROM sessoes s JOIN usuarios u ON u.id=s.usuario_id WHERE u.papel='dono' AND s.tipo='iphone'")
  function podeVerCodigos(sessao) {
    if (sessao.tipo === 'iphone') return true
    return sessao.papel === 'dono' && !donoTemCelular()
  }

  return {
    publico, abrirSessao, novasReservas, donoTemCelular, podeVerCodigos,

    async primeiroDono({ nome, usuario, senha, aparelho }) {
      validarSenha(senha)
      const hash = await embaralharSenha(senha)
      return db.transacao(() => {
        if (db.um("SELECT 1 FROM usuarios WHERE papel='dono'")) throw new Erro(409, 'Essa empresa já tem um dono cadastrado.')
        const id = db.inserir('usuarios', { nome, usuario, senha: hash, papel: 'dono', criado: agora() })
        const u = db.um('SELECT * FROM usuarios WHERE id=?', id)
        return { ...abrirSessao(u, limparAparelho(aparelho)), reservas: novasReservas(id) }
      })
    },

    async pedirAcesso({ usuario, senha, aparelho }, ip) {
      const chave = `${ip}|${String(usuario).toLowerCase()}`
      freioSenha.checar(chave); freioIp.checar(ip)
      freioSenha.contar(chave); freioIp.contar(ip)
      const u = db.um('SELECT * FROM usuarios WHERE usuario=?', String(usuario || ''))
      const ok = await conferirSenha(String(senha || '').slice(0, 200), u?.senha || senhaFalsa || (await embaralharSenha('x')))
      if (!u || !ok || !u.ativo) throw new Erro(401, 'Usuário ou senha não conferem.')
      freioSenha.limpar(chave)
      const id = crypto.randomBytes(18).toString('base64url')
      const t = Date.now()
      db.transacao(() => {
        db.rodar('DELETE FROM acessos WHERE expira<?', t - 864e5)
        db.rodar("UPDATE acessos SET estado='trocado' WHERE usuario_id=? AND estado='esperando'", u.id)
        db.inserir('acessos', {
          id, usuario_id: u.id, codigo: String(crypto.randomInt(0, 1e6)).padStart(6, '0'),
          ...limparAparelho(aparelho), expira: t + VALIDADE_CODIGO, criado: agora(),
        })
      })
      return { acesso: id, expira: t + VALIDADE_CODIGO, dono: u.papel === 'dono' }
    },

    confirmarAcesso({ acesso, codigo }, ip) {
      freioIp.checar(ip)
      const falha = db.transacao(() => {
        const a = db.um("SELECT * FROM acessos WHERE id=? AND estado='esperando'", String(acesso || ''))
        if (!a || a.expira < Date.now()) return new Erro(410, 'Esse pedido de acesso venceu. Entre com a senha de novo.')
        const u = db.um('SELECT * FROM usuarios WHERE id=? AND ativo=1', a.usuario_id)
        if (!u) return new Erro(401, 'Esse usuário está desativado.')
        const c = String(codigo || '').trim().toUpperCase()
        const reserva = c.length > 6 && db.um('SELECT id FROM reservas WHERE usuario_id=? AND codigo_hash=?', u.id, sha(c))
        if (reserva || iguais(c, a.codigo)) {
          if (reserva) db.rodar('DELETE FROM reservas WHERE id=?', reserva.id)
          db.rodar("UPDATE acessos SET estado='usado' WHERE id=?", a.id)
          return abrirSessao(u, { aparelho: a.aparelho, tipo: a.tipo })
        }
        // Grava a tentativa errada: por isso devolvemos o erro em vez de lançar aqui dentro.
        freioIp.contar(ip)
        const n = a.tentativas + 1
        db.rodar('UPDATE acessos SET tentativas=?, estado=? WHERE id=?', n, n >= 5 ? 'bloqueado' : 'esperando', a.id)
        return n >= 5
          ? new Erro(410, 'Cinco códigos errados. Entre com a senha de novo para gerar outro.')
          : new Erro(401, `Código errado. Você ainda tem ${5 - n} ${5 - n === 1 ? 'tentativa' : 'tentativas'}.`)
      })
      if (falha instanceof Erro) throw falha
      return falha
    },

    acessosPendentes(sessao) {
      if (!podeVerCodigos(sessao)) return []
      const base = `SELECT a.id, a.aparelho, a.tipo, a.expira, a.criado, u.nome, u.usuario FROM acessos a JOIN usuarios u ON u.id=a.usuario_id WHERE a.estado='esperando' AND a.expira>?`
      return sessao.papel === 'dono' ? db.todos(base, Date.now()) : db.todos(base + ' AND a.usuario_id=?', Date.now(), sessao.usuario_id)
    },
    verCodigo(sessao, id) {
      if (!this.acessosPendentes(sessao).some((a) => a.id === id)) throw new Erro(404, 'Esse pedido de acesso não existe mais.')
      return { codigo: db.um('SELECT codigo FROM acessos WHERE id=?', id).codigo }
    },
    negarAcesso(sessao, id) {
      if (!this.acessosPendentes(sessao).some((a) => a.id === id)) throw new Erro(404, 'Esse pedido de acesso não existe mais.')
      db.rodar("UPDATE acessos SET estado='negado' WHERE id=?", id)
    },

    async conferirMinhaSenha(usuarioId, senha) {
      const chave = `eu|${usuarioId}`
      freioSenha.checar(chave); freioSenha.contar(chave)
      const u = db.um('SELECT senha FROM usuarios WHERE id=?', usuarioId)
      if (!(await conferirSenha(String(senha || '').slice(0, 200), u.senha))) throw new Erro(403, 'A senha não confere.')
      freioSenha.limpar(chave)
    },
    criarPareamento(usuarioId) {
      const token = crypto.randomBytes(20).toString('base64url')
      db.rodar('DELETE FROM pareamentos WHERE usuario_id=? OR expira<?', usuarioId, Date.now())
      const expira = Date.now() + VALIDADE_CODIGO
      db.inserir('pareamentos', { token_hash: sha(token), usuario_id: usuarioId, expira })
      return { token, expira }
    },
    parear({ token, aparelho }, ip) {
      freioIp.checar(ip)
      const h = sha(String(token || ''))
      const p = db.um('SELECT * FROM pareamentos WHERE token_hash=? AND expira>?', h, Date.now())
      const u = p && db.um('SELECT * FROM usuarios WHERE id=? AND ativo=1', p.usuario_id)
      if (!u) { freioIp.contar(ip); throw new Erro(410, 'Esse QR code venceu. Gere outro no PC.') }
      db.rodar('DELETE FROM pareamentos WHERE token_hash=?', h)
      return abrirSessao(u, { ...limparAparelho(aparelho), tipo: 'iphone' })
    },

    sessaoDe(token) {
      if (!token) return null
      const s = db.um(`SELECT s.id, s.usuario_id, s.tipo, s.visto, s.balcao, s.operador_id, o.nome operador_nome, u.papel, u.nome, u.usuario, u.contato FROM sessoes s
        JOIN usuarios u ON u.id=s.usuario_id LEFT JOIN operadores o ON o.id=s.operador_id AND o.ativo=1 WHERE s.token_hash=? AND u.ativo=1`, sha(token))
      if (!s) return null
      const parado = Date.now() - Date.parse(s.visto)
      if (parado > VALIDADE_SESSAO) { db.rodar('DELETE FROM sessoes WHERE id=?', s.id); return null }
      if (parado > 60e3) db.rodar('UPDATE sessoes SET visto=? WHERE id=?', agora(), s.id)
      // No modo balcão, a sessão perde os poderes do gestor aqui no servidor.
      return s.balcao ? { ...s, papel: 'balcao' } : s
    },
  }
}
