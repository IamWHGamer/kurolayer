// As mãos do Kuro: aperta botões e preenche campos da tela aberta, como a pessoa faria. Dinheiro, senha e o que apaga ficam de fora.
import { SO_COM_CLIQUE, acharItem, acharNomes, norma } from './kuro.js'

const visivel = (e) => e.getClientRects().length > 0 && !e.closest('.kuro') && !e.disabled && !e.closest('[inert]')
export const janela = () => [...document.querySelectorAll('dialog[open]:not(.k-folha)')].pop() || null
const onde = () => janela() || document.querySelector('main') || document.body
const nomeBotao = (e) => (e.getAttribute('aria-label') || e.querySelector('strong')?.textContent || e.textContent || '').trim()
const nomeCampo = (e) => { const c = e.closest('.campo'); return (c?.querySelector(':scope > span')?.textContent || e.getAttribute('aria-label') || e.placeholder || '').trim() }
const SECRETO = /senha|\bpin\b|codigo de acesso|codigo reserva|chave|token/; const TRAVADAS = ['caixa', 'financas', 'usuarios', 'conta', 'ajustes', 'entrar']
const recusa = 'Essa parte mexe com dinheiro, acesso ou algo que não volta. Aqui o clique precisa ser seu.'
const secreto = (raiz) => [...raiz.querySelectorAll('input, textarea')].some((e) => e.type === 'password' || SECRETO.test(norma(nomeCampo(e))))

export function clicar(alvo, tela, talvez) {
  const raizes = [onde()]; if (!janela()) raizes.push(...document.querySelectorAll('.topo-c, .topo'))
  const l = raizes.flatMap((r) => [...r.querySelectorAll('button, a.b, [role=option] button')]).filter(visivel).map((e) => ({ e, nome: nomeBotao(e) })).filter((x) => x.nome && norma(x.nome))
  const igual = l.filter((x) => norma(x.nome) === norma(alvo)); const c = igual.length ? igual : acharNomes(l, alvo)
  if (c.length > 1) return { ok: false, fala: `Tem ${c.length} opções com esse nome na tela. Clique na certa.` }
  const x = c[0] || (!talvez && acharItem(l, alvo)); if (!x) return { ok: false, nada: true, fala: 'Não achei esse botão nesta tela.' }
  if (SO_COM_CLIQUE.test(norma(x.nome)) || x.e.matches('.perigo, .neg') || (x.e.type === 'submit' && (TRAVADAS.includes(tela) || secreto(x.e.form || onde()))) || (tela === 'caixa' && !x.e.closest('.filtros'))) { x.e.focus(); return { ok: false, fala: recusa } }
  x.e.click(); return { ok: true, fala: 'Feito.' }
}
/** Só o botão com este nome exato na tela aberta. */
export function apertar(nome, tela) { const b = [...onde().querySelectorAll('button'), ...document.querySelectorAll('.topo button')].filter(visivel).find((e) => norma(nomeBotao(e)) === norma(nome)); if (!b || SO_COM_CLIQUE.test(norma(nome)) || TRAVADAS.includes(tela)) return false; b.click(); return true }
export function avisos() { const b = [...document.querySelectorAll('.sino > button')].find(visivel); if (!b || janela()) return 'Feche a janela aberta para ver os avisos.'; if (b.getAttribute('aria-expanded') !== 'true') b.click(); return /\d/.test(b.getAttribute('aria-label') || '') ? 'Estes são os avisos.' : 'Nenhum aviso agora.' }
/** Usa a busca do topo, que procura em tudo. */
export function buscaGeral(q) { const e = [...document.querySelectorAll('.busca input')].find(visivel); if (!e || janela()) return false; e.focus(); escrever(e, q); return true }
export function salvar(tela) {
  const r = onde(); const f = r.querySelector('form'); const b = f && ([...f.querySelectorAll('button:not([type=button])')].find(visivel) || (f.id && document.querySelector(`button[form="${f.id}"]`)))
  if (!f || !b) return { ok: false, fala: 'Não tem nada para salvar nesta tela.' }
  if (TRAVADAS.includes(tela) || b.matches('.perigo') || SO_COM_CLIQUE.test(norma(nomeBotao(b))) || secreto(f)) { b.focus(); return { ok: false, fala: recusa } }
  if (b.disabled) return { ok: false, fala: 'Não tem nada novo para salvar.' }
  if (!f.checkValidity()) { const e = f.querySelector(':invalid:not(fieldset)'); f.reportValidity(); return { ok: false, fala: `Falta conferir: ${nomeCampo(e) || 'um campo'}.` } }
  f.requestSubmit(b.form === f ? b : undefined); return { ok: true, fala: 'Mandei salvar.' }
}
const escrever = (e, v) => { const P = { SELECT: HTMLSelectElement, TEXTAREA: HTMLTextAreaElement }[e.tagName] || HTMLInputElement; Object.getOwnPropertyDescriptor(P.prototype, 'value').set.call(e, v); e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); e.focus() }
export function preencher(campo, valor) {
  const l = [...onde().querySelectorAll('input:not([type=checkbox], [type=file], [type=color], [type=range]), textarea, select')].filter(visivel).map((e) => ({ e, nome: nomeCampo(e) })).filter((x) => x.nome)
  const x = acharItem(l, campo); if (!x) return { ok: false, fala: 'Não achei esse campo nesta tela.' }
  if (x.e.type === 'password' || SECRETO.test(norma(x.nome))) return { ok: false, fala: 'Senhas e códigos só você digita.' }
  if (x.e.closest('.dinheiro')) { x.e.focus(); return { ok: false, fala: 'Valores em dinheiro você digita, para não ter erro. Já deixei o campo pronto.' } }
  if (x.e.type === 'date') { x.e.focus(); return { ok: false, fala: 'Escolha a data no campo que eu marquei.' } }
  if (x.e.tagName === 'SELECT') { const o = acharItem([...x.e.options].map((y) => ({ nome: y.textContent, v: y.value })), valor); if (!o) return { ok: false, fala: 'Não achei essa opção na lista.' }; escrever(x.e, o.v) } else if (x.e.type === 'number' && !/^\d+$/.test(valor)) return { ok: false, fala: 'Esse campo aceita só número.' }; else escrever(x.e, valor)
  return { ok: true, fala: 'Preenchi. Confira antes de salvar.' }
}
export function fechar() { const j = janela(); const b = j?.querySelector('button[aria-label="Fechar"]'); if (!b) return { ok: false }; b.click(); return { ok: true, fala: '' } }
export function buscar(q) { const e = [document.querySelector('main input[type=search]'), ...document.querySelectorAll('.busca input')].find((x) => x && visivel(x)); if (!e || janela()) return { ok: false, fala: 'Não tem busca nesta tela. Abra Clientes, Pedidos ou o Estoque.' }; e.focus(); if (!q) return { ok: true, fala: 'O que você procura?' }; escrever(e, q); return { ok: true, fala: `Procurei por ${q}.` } }
export const rolar = (cima) => { const e = janela()?.querySelector('.corpo') || document.querySelector('main'); e?.scrollBy({ top: e.clientHeight * (cima ? -0.8 : 0.8), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }
