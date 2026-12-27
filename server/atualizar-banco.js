// Leva um banco antigo para a versão atual, com cópia de segurança antes de mexer.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { montarClientes } from './clientes.js'

const TABELAS = `
-- Cada rolo é uma linha: fechado, aberto ou vazio. filamentos.fechados e aberto_g são só o resumo.
CREATE TABLE IF NOT EXISTS carreteis (
  id INTEGER PRIMARY KEY, filamento_id INTEGER NOT NULL REFERENCES filamentos(id), lote TEXT NOT NULL DEFAULT '', tara REAL NOT NULL DEFAULT 0,
  restante REAL NOT NULL CHECK (restante >= 0), estado TEXT NOT NULL DEFAULT 'fechado', notas TEXT NOT NULL DEFAULT '', aberto_em TEXT, pesado_em TEXT, criado TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS i_carr ON carreteis(filamento_id, estado);
CREATE TABLE IF NOT EXISTS insumos (
  id INTEGER PRIMARY KEY, nome TEXT NOT NULL, unidade TEXT NOT NULL DEFAULT 'un', quantidade REAL NOT NULL DEFAULT 0, custo_un REAL NOT NULL DEFAULT 0,
  minimo REAL NOT NULL DEFAULT 0, notas TEXT NOT NULL DEFAULT '', arquivado INTEGER NOT NULL DEFAULT 0, criado TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS insumo_movimentos (
  id INTEGER PRIMARY KEY, insumo_id INTEGER NOT NULL REFERENCES insumos(id), tipo TEXT NOT NULL, quantidade REAL NOT NULL, custo INTEGER NOT NULL DEFAULT 0,
  motivo TEXT NOT NULL DEFAULT '', dia TEXT NOT NULL, criado TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS canais (
  id INTEGER PRIMARY KEY, nome TEXT NOT NULL, percentual REAL NOT NULL DEFAULT 0, fixo INTEGER NOT NULL DEFAULT 0, conferido INTEGER NOT NULL DEFAULT 0, arquivado INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS investimentos (id INTEGER PRIMARY KEY, nome TEXT NOT NULL, valor INTEGER NOT NULL, notas TEXT NOT NULL DEFAULT '', criado TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS parcelas (
  id INTEGER PRIMARY KEY, investimento_id INTEGER NOT NULL REFERENCES investimentos(id) ON DELETE CASCADE, numero INTEGER NOT NULL, valor INTEGER NOT NULL, vence TEXT NOT NULL, pago_em TEXT, lancamento_id INTEGER
);
CREATE TABLE IF NOT EXISTS socios (id INTEGER PRIMARY KEY, nome TEXT NOT NULL, percentual REAL NOT NULL, ativo INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS acertos (
  id INTEGER PRIMARY KEY, mes TEXT NOT NULL, socio_id INTEGER NOT NULL REFERENCES socios(id), percentual REAL NOT NULL, lucro INTEGER NOT NULL, valor INTEGER NOT NULL, pago_em TEXT, UNIQUE (mes, socio_id)
);
CREATE TABLE IF NOT EXISTS ocorrencias (
  id INTEGER PRIMARY KEY, tipo TEXT NOT NULL, filamento_id INTEGER REFERENCES filamentos(id), impressora_id INTEGER REFERENCES impressoras(id), gramas REAL NOT NULL DEFAULT 0,
  minutos INTEGER NOT NULL DEFAULT 0, custo INTEGER NOT NULL DEFAULT 0, notas TEXT NOT NULL DEFAULT '', dia TEXT NOT NULL, criado TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS operadores (id INTEGER PRIMARY KEY, nome TEXT NOT NULL, pin TEXT NOT NULL, ativo INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS turnos (
  id INTEGER PRIMARY KEY, operador TEXT NOT NULL, operador_id INTEGER, usuario_id INTEGER, fundo INTEGER NOT NULL, aberto TEXT NOT NULL,
  fechado TEXT, contado TEXT, esperado TEXT, notas TEXT NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX IF NOT EXISTS u_turno ON turnos((fechado IS NULL)) WHERE fechado IS NULL;
CREATE TABLE IF NOT EXISTS gaveta (id INTEGER PRIMARY KEY, turno_id INTEGER NOT NULL REFERENCES turnos(id), tipo TEXT NOT NULL, valor INTEGER NOT NULL, motivo TEXT NOT NULL DEFAULT '', operador TEXT NOT NULL, criado TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS vendas (
  id INTEGER PRIMARY KEY, chave TEXT NOT NULL UNIQUE, turno_id INTEGER NOT NULL REFERENCES turnos(id), operador TEXT NOT NULL, itens TEXT NOT NULL, desconto INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL, pagamentos TEXT NOT NULL, troco INTEGER NOT NULL DEFAULT 0, cancelada INTEGER NOT NULL DEFAULT 0, criado TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS fatias (id INTEGER PRIMARY KEY, chave TEXT NOT NULL UNIQUE, nome TEXT NOT NULL, dados TEXT, erro TEXT, criado TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS site (chave TEXT PRIMARY KEY, valor TEXT NOT NULL, quando TEXT NOT NULL);
-- Chaves de serviços de fora. Nunca saem pela API.
CREATE TABLE IF NOT EXISTS segredos (chave TEXT PRIMARY KEY, valor TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS cobrancas (externo TEXT PRIMARY KEY, pedido_id INTEGER NOT NULL REFERENCES pedidos(id), valor INTEGER NOT NULL, taxa INTEGER NOT NULL DEFAULT 0, criado TEXT NOT NULL);
-- Criador de conteúdo
CREATE TABLE IF NOT EXISTS perfis (id INTEGER PRIMARY KEY, nome TEXT NOT NULL, foto TEXT NOT NULL DEFAULT '', cor TEXT NOT NULL DEFAULT '#1537d1', tema TEXT NOT NULL DEFAULT '', loja INTEGER NOT NULL DEFAULT 0, arquivado INTEGER NOT NULL DEFAULT 0, criado TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS contas (
  id INTEGER PRIMARY KEY, plataforma TEXT NOT NULL, nome TEXT NOT NULL, endereco TEXT NOT NULL DEFAULT '', externo TEXT NOT NULL DEFAULT '', uso TEXT NOT NULL DEFAULT 'empresa', tema TEXT NOT NULL DEFAULT '',
  seguidores INTEGER, meta_semana INTEGER NOT NULL DEFAULT 3, atualizado TEXT, erro TEXT NOT NULL DEFAULT '', arquivado INTEGER NOT NULL DEFAULT 0, criado TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS medidas (conta_id INTEGER NOT NULL REFERENCES contas(id), dia TEXT NOT NULL, seguidores INTEGER NOT NULL, PRIMARY KEY (conta_id, dia));
CREATE TABLE IF NOT EXISTS conteudos (
  id INTEGER PRIMARY KEY, titulo TEXT NOT NULL, gancho TEXT NOT NULL DEFAULT '', roteiro TEXT NOT NULL DEFAULT '', legenda TEXT NOT NULL DEFAULT '', formato TEXT NOT NULL DEFAULT 'curto', uso TEXT NOT NULL DEFAULT 'empresa',
  estado TEXT NOT NULL DEFAULT 'ideia', projeto_id INTEGER REFERENCES projetos(id), arquivado INTEGER NOT NULL DEFAULT 0, criado TEXT NOT NULL, atualizado TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS postagens (
  id INTEGER PRIMARY KEY, conta_id INTEGER NOT NULL REFERENCES contas(id), conteudo_id INTEGER REFERENCES conteudos(id), titulo TEXT NOT NULL, formato TEXT NOT NULL DEFAULT 'curto', quando TEXT NOT NULL, feito INTEGER NOT NULL DEFAULT 0,
  externo TEXT NOT NULL DEFAULT '', link TEXT NOT NULL DEFAULT '', imagem TEXT NOT NULL DEFAULT '', views INTEGER, curtidas INTEGER, comentarios INTEGER, medido TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS u_postagem ON postagens(conta_id, externo) WHERE externo<>'';
CREATE INDEX IF NOT EXISTS i_postagem ON postagens(quando);
CREATE TABLE IF NOT EXISTS clientes (
  id INTEGER PRIMARY KEY, nome TEXT NOT NULL, telefone TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '', cep TEXT NOT NULL DEFAULT '', endereco TEXT NOT NULL DEFAULT '', bairro TEXT NOT NULL DEFAULT '',
  cidade TEXT NOT NULL DEFAULT '', uf TEXT NOT NULL DEFAULT '', notas TEXT NOT NULL DEFAULT '', usuario_id INTEGER UNIQUE REFERENCES usuarios(id), criado TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS u_cliente_fone ON clientes(telefone) WHERE telefone<>'';
-- Preferências do Kuro e a impressão de voz de cada pessoa. A impressão nunca sai pela API.
CREATE TABLE IF NOT EXISTS kuro (usuario_id INTEGER PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE, config TEXT NOT NULL DEFAULT '{}', voz TEXT, treinada TEXT);
`
const COLUNAS = {
  contas: ['perfil_id INTEGER REFERENCES perfis(id)'], conteudos: ['perfil_id INTEGER REFERENCES perfis(id)', 'prazo TEXT', 'progresso INTEGER NOT NULL DEFAULT 0', "falta TEXT NOT NULL DEFAULT ''", "foto TEXT NOT NULL DEFAULT ''"],
  impressoras: ["ip TEXT NOT NULL DEFAULT ''"],
  filamentos: ["tara REAL NOT NULL DEFAULT 0", "cores TEXT NOT NULL DEFAULT '[]'", "efeito TEXT NOT NULL DEFAULT ''"],
  projetos: ["insumos TEXT NOT NULL DEFAULT '[]'", 'trabalho_min INTEGER NOT NULL DEFAULT 0', "codigo TEXT NOT NULL DEFAULT ''", 'favorito INTEGER NOT NULL DEFAULT 0', 'estoque INTEGER NOT NULL DEFAULT 0'],
  itens: ["insumos TEXT NOT NULL DEFAULT '[]'"],
  pedidos: ['cliente_id INTEGER REFERENCES clientes(id)', 'custo_insumos INTEGER', 'canal_id INTEGER REFERENCES canais(id)', 'taxa_pct REAL NOT NULL DEFAULT 0', 'taxa_fixo INTEGER NOT NULL DEFAULT 0', 'envio INTEGER NOT NULL DEFAULT 0', "transportadora TEXT NOT NULL DEFAULT ''", "rastreio TEXT NOT NULL DEFAULT ''", "externo TEXT NOT NULL DEFAULT ''", 'do_estoque INTEGER NOT NULL DEFAULT 0', 'validade TEXT', "chave TEXT NOT NULL DEFAULT ''", "motivo TEXT NOT NULL DEFAULT ''", "mp TEXT NOT NULL DEFAULT ''", 'iniciado TEXT'],
  lancamentos: ['venda_id INTEGER', 'acerto_id INTEGER'],
  sessoes: ['balcao INTEGER NOT NULL DEFAULT 0', 'operador_id INTEGER'],
}

/** Coloca o logo e o TikTok da 3D Ashiko, sem trocar nada que a pessoa já tenha escolhido. */
function marca(db, pasta) {
  const por = (k, v) => db.prepare('INSERT INTO ajustes (chave, valor) VALUES (?,?) ON CONFLICT(chave) DO NOTHING').run(k, JSON.stringify(v))
  const origem = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'recursos', 'logo.png')
  const atual = db.prepare("SELECT valor FROM ajustes WHERE chave='logo'").get()
  if ((!atual || atual.valor === '""') && fs.existsSync(origem)) {
    const nome = `logo-da-empresa-${Date.now()}.png`
    fs.mkdirSync(path.join(pasta, 'fotos'), { recursive: true }); fs.writeFileSync(path.join(pasta, 'fotos', nome), fs.readFileSync(origem))
    db.prepare('INSERT INTO ajustes (chave, valor) VALUES (?,?) ON CONFLICT(chave) DO UPDATE SET valor=excluded.valor').run('logo', JSON.stringify(nome))
  }
  por('tiktok', '@3d_ashiko')
  if (!db.prepare('SELECT 1 FROM contas').get()) db.prepare("INSERT INTO contas (plataforma, nome, endereco, uso, tema, criado) VALUES ('tiktok','3D Ashiko','@3d_ashiko','empresa','impressão 3D',?)").run(new Date().toISOString())
}

/** Quem já usava o Criador ganha um perfil para cada lado que tinha dados. Os outros a pessoa cria. */
function perfis(db) {
  for (const [uso, nome, cor, loja] of [['empresa', '3D Ashiko', '#1537d1', 1], ['pessoal', 'Ashiko Toquinho', '#c2410c', 0]]) {
    if (!db.prepare('SELECT 1 FROM contas WHERE uso=? AND perfil_id IS NULL UNION SELECT 1 FROM conteudos WHERE uso=? AND perfil_id IS NULL').get(uso, uso)) continue
    const temas = [...new Set(db.prepare("SELECT tema FROM contas WHERE uso=? AND arquivado=0 AND tema<>''").all(uso).flatMap((c) => c.tema.split(/[,;\n]/)).map((t) => t.trim()).filter(Boolean))].join(', ')
    const id = db.prepare('INSERT INTO perfis (nome, cor, tema, loja, criado) VALUES (?,?,?,?,?)').run(nome, cor, temas.slice(0, 300), loja, new Date().toISOString()).lastInsertRowid
    for (const t of ['contas', 'conteudos']) db.prepare(`UPDATE ${t} SET perfil_id=? WHERE uso=? AND perfil_id IS NULL`).run(id, uso)
  }
  // Canais acompanhados não tinham dono: ficam com o primeiro perfil.
  if (db.prepare('SELECT 1 FROM contas WHERE perfil_id IS NULL').get()) {
    const p = db.prepare('SELECT id FROM perfis ORDER BY id').get()?.id ?? db.prepare("INSERT INTO perfis (nome, loja, criado) VALUES ('3D Ashiko',1,?)").run(new Date().toISOString()).lastInsertRowid
    db.prepare('UPDATE contas SET perfil_id=? WHERE perfil_id IS NULL').run(p)
  }
  db.exec("UPDATE contas SET uso='propria' WHERE uso<>'referencia'")
}

/** Quem nunca mexeu nas cores recebe o visual novo. Escolhas próprias ficam como estão. */
function visual(db) {
  const ler = (k) => { const l = db.prepare('SELECT valor FROM ajustes WHERE chave=?').get(k); return l && JSON.parse(l.valor) }; const tirar = db.prepare('DELETE FROM ajustes WHERE chave=?')
  if ([undefined, '#080a14', '#1b1e26'].includes(ler('cor_fundo')) && [undefined, '#1f5fd0', '#2456d6'].includes(ler('cor'))) { tirar.run('cor'); tirar.run('cor_fundo') }
  if (['jakarta', 'archivo'].includes(ler('letra'))) tirar.run('letra')
}

export function atualizarBanco(db, pasta) {
  const versao = db.prepare('PRAGMA user_version').get().user_version
  if (versao >= 7) return
  // O nome leva a hora para nunca escrever por cima de uma cópia anterior.
  if (db.prepare('SELECT COUNT(*) n FROM usuarios').get().n) {
    const destino = path.join(pasta, 'copias'); fs.mkdirSync(destino, { recursive: true })
    db.prepare('VACUUM INTO ?').run(path.join(destino, `antes-da-versao-1.7-${Date.now()}.db`))
  }
  db.exec('BEGIN IMMEDIATE')
  try {
    db.exec(TABELAS)
    for (const [t, cols] of Object.entries(COLUNAS)) {
      const tem = new Set(db.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name))
      for (const c of cols) if (!tem.has(c.split(' ')[0])) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c}`)
    }
    const novo = db.prepare("INSERT INTO carreteis (filamento_id, restante, estado, criado) VALUES (?,?,?,datetime('now'))")
    for (const f of db.prepare('SELECT * FROM filamentos').all()) {
      if (db.prepare('SELECT 1 FROM carreteis WHERE filamento_id=?').get(f.id)) continue
      if (f.aberto_g > 0) novo.run(f.id, f.aberto_g, 'aberto')
      for (let i = 0; i < f.fechados; i++) novo.run(f.id, f.peso_rolo, 'fechado')
    }
    if (!db.prepare('SELECT 1 FROM canais').get()) for (const n of ['Shopee', 'Mercado Livre']) db.prepare('INSERT INTO canais (nome) VALUES (?)').run(n)
    if (versao < 3) marca(db, pasta)
    if (versao < 5) { perfis(db); visual(db) }
    db.exec('CREATE INDEX IF NOT EXISTS i_ped_cliente ON pedidos(cliente_id)')
    montarClientes({
      todos: (sql, ...p) => db.prepare(sql).all(...p), um: (sql, ...p) => db.prepare(sql).get(...p) ?? null, rodar: (sql, ...p) => db.prepare(sql).run(...p),
      inserir: (t, d) => Number(db.prepare(`INSERT INTO ${t} (${Object.keys(d).join(',')}) VALUES (${Object.keys(d).map(() => '?').join(',')})`).run(...Object.values(d)).lastInsertRowid),
      mudar: (t, id, d) => db.prepare(`UPDATE ${t} SET ${Object.keys(d).map((k) => `${k}=?`).join(',')} WHERE id=?`).run(...Object.values(d), id),
    })
    db.exec('PRAGMA user_version = 7; COMMIT')
  } catch (e) { db.exec('ROLLBACK'); throw e }
}
