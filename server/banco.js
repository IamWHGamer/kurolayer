// Banco de dados: um arquivo SQLite na pasta de dados do app.
// Dinheiro é sempre guardado em centavos (número inteiro) e filamento em gramas.
import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
import path from 'node:path'
import { atualizarBanco } from './atualizar-banco.js'

const ESQUEMA = `
CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY, nome TEXT NOT NULL, usuario TEXT NOT NULL UNIQUE COLLATE NOCASE,
  senha TEXT NOT NULL, papel TEXT NOT NULL CHECK (papel IN ('dono','equipe','cliente')),
  contato TEXT NOT NULL DEFAULT '', ativo INTEGER NOT NULL DEFAULT 1, criado TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessoes (
  id INTEGER PRIMARY KEY, usuario_id INTEGER NOT NULL REFERENCES usuarios(id), token_hash TEXT NOT NULL UNIQUE,
  aparelho TEXT NOT NULL, tipo TEXT NOT NULL, criado TEXT NOT NULL, visto TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS acessos (
  id TEXT PRIMARY KEY, usuario_id INTEGER NOT NULL REFERENCES usuarios(id), codigo TEXT NOT NULL,
  aparelho TEXT NOT NULL, tipo TEXT NOT NULL, tentativas INTEGER NOT NULL DEFAULT 0,
  estado TEXT NOT NULL DEFAULT 'esperando', expira INTEGER NOT NULL, criado TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS pareamentos (token_hash TEXT PRIMARY KEY, usuario_id INTEGER NOT NULL, expira INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS reservas (id INTEGER PRIMARY KEY, usuario_id INTEGER NOT NULL, codigo_hash TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS ajustes (chave TEXT PRIMARY KEY, valor TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS filamentos (
  id INTEGER PRIMARY KEY, marca TEXT NOT NULL DEFAULT '', material TEXT NOT NULL, cor TEXT NOT NULL, hex TEXT NOT NULL,
  diametro REAL NOT NULL DEFAULT 1.75, peso_rolo REAL NOT NULL DEFAULT 1000, preco_rolo INTEGER NOT NULL DEFAULT 0,
  fechados INTEGER NOT NULL DEFAULT 0 CHECK (fechados >= 0), aberto_g REAL NOT NULL DEFAULT 0 CHECK (aberto_g >= 0),
  minimo_g REAL NOT NULL DEFAULT 300, bico TEXT NOT NULL DEFAULT '', mesa TEXT NOT NULL DEFAULT '',
  local TEXT NOT NULL DEFAULT '', notas TEXT NOT NULL DEFAULT '', foto TEXT, arquivado INTEGER NOT NULL DEFAULT 0, criado TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS movimentos (
  id INTEGER PRIMARY KEY, filamento_id INTEGER NOT NULL REFERENCES filamentos(id), tipo TEXT NOT NULL,
  gramas REAL NOT NULL, custo INTEGER NOT NULL DEFAULT 0, motivo TEXT NOT NULL DEFAULT '', pedido_id INTEGER, dia TEXT NOT NULL, criado TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS projetos (
  id INTEGER PRIMARY KEY, nome TEXT NOT NULL, descricao TEXT NOT NULL DEFAULT '', categoria TEXT NOT NULL DEFAULT '',
  preco INTEGER NOT NULL DEFAULT 0, minutos INTEGER NOT NULL DEFAULT 0, materiais TEXT NOT NULL DEFAULT '[]',
  prazo_dias INTEGER NOT NULL DEFAULT 7, foto TEXT, publicado INTEGER NOT NULL DEFAULT 0, arquivado INTEGER NOT NULL DEFAULT 0, criado TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS impressoras (
  id INTEGER PRIMARY KEY, nome TEXT NOT NULL, modelo TEXT NOT NULL DEFAULT '', watts INTEGER NOT NULL DEFAULT 150,
  estado TEXT NOT NULL DEFAULT 'livre', minutos INTEGER NOT NULL DEFAULT 0, manutencao TEXT, notas TEXT NOT NULL DEFAULT '', arquivado INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS pedidos (
  id INTEGER PRIMARY KEY, usuario_id INTEGER REFERENCES usuarios(id), cliente TEXT NOT NULL, contato TEXT NOT NULL DEFAULT '',
  estado TEXT NOT NULL DEFAULT 'novo', desconto INTEGER NOT NULL DEFAULT 0, frete INTEGER NOT NULL DEFAULT 0,
  impressora_id INTEGER REFERENCES impressoras(id), entrega TEXT, notas TEXT NOT NULL DEFAULT '', recado TEXT NOT NULL DEFAULT '',
  produzido INTEGER NOT NULL DEFAULT 0, custo_material INTEGER, custo_energia INTEGER, custo_desgaste INTEGER, criado TEXT NOT NULL, atualizado TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS itens (
  id INTEGER PRIMARY KEY, pedido_id INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE, projeto_id INTEGER REFERENCES projetos(id),
  nome TEXT NOT NULL, quantidade INTEGER NOT NULL DEFAULT 1, preco INTEGER NOT NULL DEFAULT 0, minutos INTEGER NOT NULL DEFAULT 0, materiais TEXT NOT NULL DEFAULT '[]'
);
-- receita: dinheiro que entrou | despesa: conta paga | compra: filamento comprado (só caixa)
-- producao: custo de um pedido impresso (só lucro) | perda_material: filamento perdido (só lucro) | perda: dinheiro perdido
CREATE TABLE IF NOT EXISTS lancamentos (
  id INTEGER PRIMARY KEY, tipo TEXT NOT NULL, categoria TEXT NOT NULL DEFAULT '', descricao TEXT NOT NULL DEFAULT '',
  valor INTEGER NOT NULL, dia TEXT NOT NULL, pedido_id INTEGER REFERENCES pedidos(id), automatico INTEGER NOT NULL DEFAULT 0, criado TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS tickets (
  id INTEGER PRIMARY KEY, usuario_id INTEGER NOT NULL REFERENCES usuarios(id), pedido_id INTEGER REFERENCES pedidos(id),
  assunto TEXT NOT NULL, estado TEXT NOT NULL DEFAULT 'aberto', criado TEXT NOT NULL, atualizado TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS mensagens (
  id INTEGER PRIMARY KEY, ticket_id INTEGER NOT NULL REFERENCES tickets(id), usuario_id INTEGER NOT NULL REFERENCES usuarios(id), texto TEXT NOT NULL, criado TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS avaliacoes (
  id INTEGER PRIMARY KEY, usuario_id INTEGER NOT NULL REFERENCES usuarios(id), pedido_id INTEGER NOT NULL UNIQUE REFERENCES pedidos(id),
  estrelas INTEGER NOT NULL CHECK (estrelas BETWEEN 1 AND 5), texto TEXT NOT NULL DEFAULT '', resposta TEXT NOT NULL DEFAULT '', visivel INTEGER NOT NULL DEFAULT 1, criado TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS i_itens ON itens(pedido_id);
CREATE INDEX IF NOT EXISTS i_lanc ON lancamentos(dia);
CREATE INDEX IF NOT EXISTS i_mov ON movimentos(filamento_id, dia);
`

export function abrirBanco(pasta) {
  fs.mkdirSync(path.join(pasta, 'fotos'), { recursive: true })
  const db = new DatabaseSync(path.join(pasta, 'camada.db'))
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 4000;')
  db.exec(ESQUEMA)
  atualizarBanco(db, pasta)

  const cache = new Map()
  const prep = (sql) => {
    if (!cache.has(sql)) cache.set(sql, db.prepare(sql))
    return cache.get(sql)
  }
  let dentro = false
  return {
    todos: (sql, ...p) => prep(sql).all(...p).map((l) => ({ ...l })),
    um: (sql, ...p) => { const l = prep(sql).get(...p); return l ? { ...l } : null },
    rodar: (sql, ...p) => prep(sql).run(...p),
    inserir(tabela, dados) {
      const c = Object.keys(dados)
      const r = prep(`INSERT INTO ${tabela} (${c.join(',')}) VALUES (${c.map(() => '?').join(',')})`).run(...Object.values(dados))
      return Number(r.lastInsertRowid)
    },
    mudar(tabela, id, dados) {
      const c = Object.keys(dados)
      if (c.length) prep(`UPDATE ${tabela} SET ${c.map((k) => k + '=?').join(',')} WHERE id=?`).run(...Object.values(dados), id)
    },
    // Ou tudo dá certo, ou nada é gravado.
    transacao(fn) {
      if (dentro) return fn()
      dentro = true
      db.exec('BEGIN IMMEDIATE')
      try { const r = fn(); db.exec('COMMIT'); return r } catch (e) { db.exec('ROLLBACK'); throw e } finally { dentro = false }
    },
    copiarPara(arquivo) { db.prepare('VACUUM INTO ?').run(arquivo) },
    fechar: () => db.close(),
  }
}

/** Uma cópia por dia, guardando as últimas 14. */
export function copiaDiaria(db, pasta) {
  const destino = path.join(pasta, 'copias')
  fs.mkdirSync(destino, { recursive: true })
  const arquivo = path.join(destino, `camada-${hoje()}.db`)
  if (!fs.existsSync(arquivo)) db.copiarPara(arquivo)
  const antigas = fs.readdirSync(destino).filter((n) => /^camada-\d{4}-\d\d-\d\d\.db$/.test(n)).sort().slice(0, -14)
  for (const n of antigas) fs.unlinkSync(path.join(destino, n))
  return destino
}

export const agora = () => new Date().toISOString()
export function hoje(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
