// Calculadora ligada ao Bambu Studio, planilhas de marketplace e PDFs.
import path from 'node:path'
import fs from 'node:fs'
import { Erro } from './seguranca.js'
import { lerPlanilha } from './planilha.js'
import { pdfPedido, pdfRelatorio } from './pdf.js'

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const longe = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]))

// Num rolo multicolorido vale a cor mais próxima, mas um rolo de cor única igual ganha dele.
const perto = (x, cor) => { const l = JSON.parse(x.cores || '[]'); return l.length ? Math.min(...l.map((c) => longe(c, cor))) + 12 : longe(x.hex, cor) }

export function rotasBambu({ rota, db, neg, pasta, texto, achar, bambu, dadosRelatorio }) {
  /** Acha na prateleira o rolo que mais combina com o que o Bambu usou. */
  function combinar(f, prateleira) {
    const base = (m) => m.replace(/[^A-Z0-9]/g, '')
    const mesmos = prateleira.filter((x) => base(x.material) === base(f.tipo)); const parecidos = mesmos.length ? mesmos : prateleira.filter((x) => base(x.material).startsWith(base(f.tipo).slice(0, 3)))
    const ordem = [...parecidos].sort((a, b) => (f.cor ? perto(a, f.cor) - perto(b, f.cor) : 0)); return ordem[0]?.id ?? null
  }
  rota('GET', 'bambu', 'dono', () => { const a = neg.ajustes(); const e = bambu.escolhido(); return { instalado: bambu.instalado, pasta: a.bambu_pasta, maquina: a.bambu_maquina || e.maquina, processo: a.bambu_processo || e.processo, filamento: e.filamento } })
  rota('GET', 'bambu/perfis', 'dono', ({ busca }) => (bambu.instalado ? bambu.opcoes(texto(busca.get('maquina'), 120)) : { maquinas: [], processos: [], filamentos: [] }))
  rota('POST', 'bambu/arquivo', 'dono', ({ envio, busca }) => {
    if (!envio) throw new Erro(400, 'O arquivo não chegou.')
    return bambu.receber(envio, texto(busca.get('nome'), 200), { maquina: texto(busca.get('maquina'), 120), processo: texto(busca.get('processo'), 120), filamento: texto(busca.get('filamento'), 120) })
  })
  rota('GET', 'fatias', 'dono', () => {
    const prateleira = db.todos('SELECT id, material, hex, cores FROM filamentos WHERE arquivado=0')
    return db.todos("SELECT * FROM fatias WHERE nome<>'' ORDER BY criado DESC, id DESC LIMIT 20").map(({ chave: _c, dados, ...f }) => {
      const d = dados ? JSON.parse(dados) : null; if (d) { delete d.marca; for (const p of d.placas) for (const x of p.filamentos) x.filamento_id = combinar(x, prateleira) }
      return { ...f, ...(d || {}), pronto: !!d }
    })
  })
  // Esconde em vez de apagar: assim o vigia não traz o mesmo arquivo de volta.
  rota('DELETE', 'fatias/:id', 'dono', ({ p }) => { const f = achar('fatias', p.id); if (f.dados) db.mudar('fatias', f.id, { nome: '' }); else db.rodar('DELETE FROM fatias WHERE id=?', f.id) })

  rota('POST', 'planilha', 'dono', ({ envio }) => {
    if (!envio) throw new Erro(400, 'A planilha não chegou.')
    if (fs.statSync(envio).size > 30e6) throw new Erro(413, 'Essa planilha é grande demais.')
    let r; try { r = lerPlanilha(fs.readFileSync(envio)) } catch { throw new Erro(400, 'Não consegui ler esse arquivo. Use a planilha .xlsx ou .csv do marketplace.') }
    if (!r.linhas.length) throw new Erro(400, 'Essa planilha está vazia.')
    return r
  })

  const logo = (a) => { try { return a.logo ? fs.readFileSync(path.join(pasta, 'fotos', path.basename(a.logo))) : null } catch { return null } }
  rota('GET', 'relatorio/pdf', 'dono', ({ busca }) => { const d = dadosRelatorio(busca.get('mes')); return { nome: `relatorio-${d.resumo.mes}.pdf`, base64: pdfRelatorio(d, logo(d.empresa)).toString('base64') } })
  rota('GET', 'pedidos/:id/pdf', 'equipe', ({ p }) => { const ped = neg.pedidoCompleto(achar('pedidos', p.id)); const a = neg.ajustes(); if (ped.falta <= 0 && ped.estado !== 'orcamento') a.pix = ''; return { nome: `${ped.estado === 'orcamento' ? 'proposta' : 'pedido'}-${ped.id}.pdf`, base64: pdfPedido(ped, a, logo(a)).toString('base64') } })
}
