// Cartão pelo Checkout Pro do Mercado Pago. O cliente digita o cartão na página deles: nenhum número de cartão passa por aqui.
import crypto from 'node:crypto'
import { agora } from './banco.js'
import { Erro } from './seguranca.js'

export function criarMercadoPago({ db, neg, segredos, mudou, base = 'https://api.mercadopago.com' }) {
  const dados = () => segredos.ler('mercadopago')
  async function falar(metodo, caminho, corpo, token = dados()?.token) {
    let r
    try {
      r = await fetch(base + caminho, { method: metodo, signal: AbortSignal.timeout(15e3), headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...(metodo === 'POST' && { 'x-idempotency-key': crypto.randomUUID() }) }, body: corpo && JSON.stringify(corpo) })
    } catch { throw new Erro(502, 'O Mercado Pago não respondeu. Confira a internet e tente de novo.') }
    if (r.status === 401 || r.status === 403) throw new Erro(400, 'O Mercado Pago recusou essa chave. Copie de novo o Access Token de produção.')
    const j = await r.json().catch(() => null)
    if (!r.ok || !j) throw new Erro(502, 'O Mercado Pago não aceitou o pedido agora. Tente de novo em alguns minutos.')
    return j
  }

  async function conectar(token) {
    const t = String(token || '').trim()
    if (!/^[\w-]{20,300}$/.test(t)) throw new Erro(400, 'Essa chave não parece certa. Copie o Access Token inteiro.')
    const eu = await falar('GET', '/users/me', null, t)
    if (eu.site_id && eu.site_id !== 'MLB') throw new Erro(400, 'Essa conta do Mercado Pago não é do Brasil.')
    segredos.guardar('mercadopago', { token: t, conta: eu.nickname || eu.email || 'conectada' })
  }

  /** Link de pagamento de um pedido aprovado. Reaproveita o último se o valor não mudou. */
  async function link(ped, voltar) {
    if (!dados()) throw new Erro(409, 'O pagamento por cartão não está ligado.')
    const p = neg.pedidoCompleto(ped)
    if (!neg.podePagar(p)) throw new Erro(409, 'Esse pedido não tem nada para pagar agora.')
    const antigo = ped.mp ? JSON.parse(ped.mp) : null
    if (antigo?.valor === p.falta && antigo.voltar === (voltar || '')) return antigo.link
    // A referência é a mesma em todos os links do pedido, para achar qualquer pagamento dele.
    const ref = antigo?.ref || `camada-${ped.id}-${crypto.randomBytes(9).toString('hex')}`
    const r = await falar('POST', '/checkout/preferences', {
      items: [{ id: String(ped.id), title: `Pedido ${ped.id}, ${neg.ajustes().empresa || 'impressão 3D'}`.slice(0, 120), quantity: 1, unit_price: p.falta / 100, currency_id: 'BRL' }],
      external_reference: ref,
      // Pix já é de graça na página do pedido. Aqui fica só o que precisa do Mercado Pago.
      payment_methods: { excluded_payment_types: [{ id: 'ticket' }, { id: 'bank_transfer' }] },
      ...(/^https:/.test(voltar || '') && { back_urls: { success: voltar, pending: voltar, failure: voltar }, auto_return: 'approved' }),
    })
    let destino; try { destino = new URL(r.init_point) } catch { destino = null }
    if (!destino || (base.startsWith('https') && (destino.protocol !== 'https:' || !/(^|\.)mercadopago\.com(\.br)?$/.test(destino.hostname)))) throw new Erro(502, 'O Mercado Pago devolveu um endereço estranho. Nada foi cobrado.')
    db.mudar('pedidos', ped.id, { mp: JSON.stringify({ ref, link: destino.href, valor: p.falta, voltar: voltar || '', quando: agora() }) })
    return destino.href
  }

  /** Pergunta ao Mercado Pago se o pedido foi pago e anota. Cada pagamento entra uma vez só. */
  async function conferir(pedidoId) {
    const ped = db.um('SELECT * FROM pedidos WHERE id=?', pedidoId); if (!ped?.mp || !dados()) return 0
    const { ref } = JSON.parse(ped.mp)
    const r = await falar('GET', `/v1/payments/search?sort=date_created&criteria=desc&external_reference=${encodeURIComponent(ref)}`)
    let n = 0
    for (const x of r.results || []) {
      if (x.status !== 'approved' || x.external_reference !== ref || (x.currency_id && x.currency_id !== 'BRL')) continue
      const valor = Math.round(Number(x.transaction_amount) * 100); if (!(valor > 0)) continue
      const liquido = Number(x.transaction_details?.net_received_amount); const taxa = liquido > 0 ? Math.max(0, valor - Math.round(liquido * 100)) : 0
      db.transacao(() => {
        if (db.um('SELECT 1 FROM cobrancas WHERE externo=?', String(x.id))) return
        db.inserir('cobrancas', { externo: String(x.id), pedido_id: ped.id, valor, taxa, criado: agora() })
        neg.pagar(ped, { valor, forma: 'Cartão' })
        if (taxa) neg.lancar({ tipo: 'taxa', categoria: 'Mercado Pago', descricao: `Pedido ${ped.id}, ${ped.cliente}`, valor: taxa, pedido_id: ped.id })
        n++
      })
    }
    if (n) mudou()
    return n
  }

  // Vai atrás dos pagamentos mesmo que o cliente feche a página. Assim não precisa abrir porta nenhuma no PC.
  const relogio = setInterval(async () => {
    if (!dados()) return
    const desde = new Date(Date.now() - 10 * 864e5).toISOString()
    for (const p of db.todos("SELECT * FROM pedidos WHERE mp<>'' AND estado NOT IN ('novo','orcamento','cancelado') ORDER BY id DESC LIMIT 100")) {
      if (JSON.parse(p.mp).quando < desde || !(neg.pedidoCompleto(p).falta > 0)) continue
      try { await conferir(p.id) } catch { return }
    }
  }, 120e3)
  relogio.unref()

  return { conectar, link, conferir, desligar: () => segredos.guardar('mercadopago', null), situacao: () => { const d = dados(); return { ligado: !!d, conta: d?.conta || '' } }, parar: () => clearInterval(relogio) }
}
