// O que o editor do site usa. Só o gestor chega aqui.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { Erro } from './seguranca.js'
import { caminhoLimpo, modeloLoja } from '../src/lib/site.js'

export function rotasSite({ rota, neg, pasta, texto, site }) {
  function conferir(s) {
    if (!s || !Array.isArray(s.paginas) || !s.paginas.length || s.paginas.length > 40 || s.paginas.some((p) => !p?.id || !Array.isArray(p.secoes) || p.secoes.length > 60 || p.secoes.some((x) => !x?.id || (x.itens && (!Array.isArray(x.itens) || x.itens.length > 300))))) throw new Erro(400, 'O desenho do site chegou incompleto. Nada foi mudado.')
    if (JSON.stringify(s).length > 3e6) throw new Erro(413, 'O site ficou grande demais.')
    return s
  }
  rota('GET', 'site', 'dono', () => ({ rascunho: site.guardado('rascunho') || modeloLoja(neg.ajustes()), novo: !site.guardado('rascunho'), situacao: site.situacao() }))
  rota('PUT', 'site/rascunho', 'dono', ({ corpo }) => site.guardar('rascunho', conferir(corpo.site)))
  rota('POST', 'site/publicar', 'dono', ({ corpo }) => {
    const s = conferir(corpo.site); const c = s.paginas.slice(1).map((p) => caminhoLimpo(p.caminho))
    if (c.some((x) => !x || ['produto', 'pedido', 'orcamento', 'recebido', 'fotos', 'fontes', 'busca', 'acompanhar'].includes(x))) throw new Erro(400, 'Uma página está sem endereço ou usa um nome reservado. Confira em Páginas.')
    if (new Set(c).size !== c.length) throw new Erro(400, 'Duas páginas têm o mesmo endereço. Mude uma delas em Páginas.')
    site.guardar('rascunho', s); site.guardar('publicado', s)
  })
  rota('GET', 'site/situacao', 'dono', () => site.situacao())
  rota('PUT', 'site/tunel', 'dono', ({ corpo }) => {
    const antes = site.guardado('tunel') || {}; const modo = corpo.modo === 'fixo' ? 'fixo' : 'teste'
    // Aceita o comando inteiro que o painel da Cloudflare mostra e tira só a chave dele.
    const chave = texto(corpo.chave, 2000).match(/eyJ[\w+/=-]{40,}/)?.[0]; const dominio = texto(corpo.dominio, 200).replace(/^https?:\/\//, '').replace(/\/.*$/, '').toLowerCase()
    if (corpo.chave && !chave) throw new Erro(400, 'Essa chave não parece certa. Ela começa com eyJ.')
    if (modo === 'fixo' && (!(chave || antes.chave) || !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(dominio))) throw new Erro(400, 'Preencha o endereço do site e a chave do túnel.')
    if (corpo.ligado && !site.guardado('publicado')) throw new Erro(409, 'Publique o site antes de colocar na internet.')
    site.guardar('tunel', { modo, dominio: modo === 'fixo' ? `https://${dominio}` : '', chave: chave || antes.chave || '', ligado: false }); site.ligar(!!corpo.ligado)
    return site.situacao()
  })
  rota('POST', 'site/vetor', 'dono', ({ corpo }) => {
    const s = String(corpo.svg || ''); if (s.length > 2e6 || !/<svg[\s>]/i.test(s)) throw new Erro(400, 'Esse arquivo não é um vetor SVG.')
    if (/<script|<foreignObject|<!ENTITY|\son\w+\s*=|javascript:/i.test(s)) throw new Erro(400, 'Esse SVG tem código dentro. Exporte de novo como SVG simples.')
    const nome = `${crypto.randomBytes(18).toString('base64url')}.svg`; fs.writeFileSync(path.join(pasta, 'fotos', nome), s)
    return { foto: nome }
  })
}
