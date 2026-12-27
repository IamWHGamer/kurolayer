// O que o Kuro entende. Só transforma texto em intenção: quem age é a tela, com o acesso de quem está logado.
import { acharTela, acharTelaDentro, alvoDe, criarNovo, irPara, listar, temVerbo } from './kuro-telas.js'
export const norma = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

const NUM = { dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100, cento: 100, duzentos: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500 }
/** "vinte e dois" vira 22. "um" fica como está, porque quase sempre é artigo. */
export function numeros(t) {
  const p = t.split(' '); const s = []
  for (let i = 0; i < p.length; i++) {
    let v = NUM[p[i]]; if (!v) { s.push(p[i]); continue }
    let teto = v >= 100 ? 100 : v >= 20 ? 10 : 0
    while (teto && p[i + 1] === 'e' && (NUM[p[i + 2]] || (/^uma?$/.test(p[i + 2]) && 1)) < teto) { const n = NUM[p[i + 2]] || 1; v += n; i += 2; teto = n >= 20 ? 10 : 0 }
    s.push(String(v))
  }
  return s.join(' ')
}
/** Erros comuns de quem ouve nomes de material. */
const material = (t) => t.replace(/\b(p l a|pe ele a|pe la|pele|pella|pela|plar)\b(?= |$)/g, 'pla').replace(/\b(p e t g|pet g|pe te ge|peteg|petege|petg)\b/g, 'petg').replace(/\b(a b s|abes)\b/g, 'abs').replace(/\b(t p u|tepeu)\b/g, 'tpu')
/** Palavras que o ouvido costuma trocar nos nomes das telas. */
const TROCAS = [[/\b(o|os) (meno|menor|mino|menos)$/, 'o menu'], [/\bsuper ?fi\w+/g, 'perfis'], [/\b(studio|studios|istudio)\b/g, 'estudio'], [/\banal[iy]t\w*/g, 'analytics'], [/\b(tick ?tok|tic ?toc|tique ?toque|tik tok|tictoque)\b/g, 'tiktok'], [/\b(you ?tub[ei]?|iutub[ei]|yutub[ei]|you tube)\b/g, 'youtube'], [/\b(instagran|insta gram|instagrã)\b/g, 'instagram'], [/\b(tele ?pr\w+)( ?ter)?\b/g, 'teleprompter'], [/\b(tiquet\w*|tiket\w*|tique tes|ticks?)\b/g, 'tickets'], [/\btela pr\w+/g, 'teleprompter'], [/\b(russ?o?teiros?|rotero|roteros)\b/g, 'roteiros'], [/\b(kai?xa|caicha)\b/g, 'caixa'], [/\b(asset|acets|assetes|aces)\b/g, 'assets']]
const limpar = (t) => TROCAS.reduce((a, [r, v]) => a.replace(r, v), numeros(norma(t)))

const som = (t) => t.replace(/ph/g, 'f').replace(/y/g, 'i').replace(/w/g, 'v').replace(/(ch|sh)/g, 'x').replace(/qu(?=[ei])|[qk]|c(?=[^eih]|$)/g, 'k').replace(/c(?=[ei])|z|ss|sc(?=[ei])/g, 's').replace(/h/g, '').replace(/n$/, 'm').replace(/(.)\1+/g, '$1')
export const singular = (p) => p.replace(/oes$/, 'ao').replace(/ais$/, 'al').replace(/eis$/, 'el').replace(/ns$/, 'm').replace(/([aeiou])s$/, '$1').replace(/([rlz])es$/, '$1')
const VAZIAS = new Set(['de', 'da', 'do', 'dos', 'das', 'e', 'o', 'a', 'os', 'as', 'cor'])
const palavras = (t) => { const l = norma(t).split(' ').filter(Boolean); const s = l.filter((p) => !VAZIAS.has(p)); return (s.length ? s : l).map((p) => som(singular(p))) }
export function distancia(a, b) {
  let l = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(l[j] + 1, n[j - 1] + 1, l[j - 1] + (a[i - 1] !== b[j - 1])); l = n }
  return l[b.length]
}
export const quase = (a, b) => a === b || distancia(a, b) <= (Math.min(a.length, b.length) >= 8 ? 2 : Math.min(a.length, b.length) >= 4 ? 1 : 0)
/** Todas as pessoas que podem ser essa. Nunca escolhe entre duas. */
export function acharNomes(lista, dito, nome = (x) => x.nome) {
  const q = palavras(dito); if (!q.length) return []
  const com = (igual) => lista.filter((x) => { const n = palavras(nome(x)); return q.every((p) => n.some((m) => igual(p, m))) })
  const certo = com((a, b) => a === b); return certo.length ? certo : com(quase)
}
/** O item mais parecido, se ele ganhar com folga. */
export function acharItem(lista, dito, nome = (x) => x.nome) {
  const q = palavras(dito); if (!q.length) return null
  const nota = (x) => { const n = palavras(nome(x)); const s = (p, l) => Math.max(...l.map((m) => 1 - distancia(p, m) / Math.max(p.length, m.length))); return (q.reduce((t, p) => t + s(p, n), 0) / q.length) * 0.85 + (n.reduce((t, p) => t + s(p, q), 0) / n.length) * 0.15 }
  const l = lista.map((x) => [nota(x), x]).sort((a, b) => b[0] - a[0])
  return l[0]?.[0] >= 0.72 && (!l[1] || l[0][0] - l[1][0] > 0.04) ? l[0][1] : null
}

const EI = /^(e|ei|ey|eh|i|hei|hey|ai|ay|oi)$/; const KURO = /^(k|c|q)(u|o|ou)r{1,2}(o|u)$/; const JUNTO = /^(e|i|y|ei|ey|hei|hey|ai|ay|oi)(k|c|q|g)(u|o|ou)(r{1,2}|l)(o|u)$/
/** Procura "Ei, Kuro!" no começo ou no meio do que foi dito e devolve o que veio depois. */
export function acharChamada(texto, apelidos = []) {
  const p = String(texto || '').split(/\s+/).filter(Boolean); const n = p.map((x) => norma(x).replace(/ /g, ''))
  for (let i = 0; i < p.length; i++) {
    const usa = EI.test(n[i]) && (KURO.test(n[i + 1] || '') || (/^(ei|ey|hei|hey)$/.test(n[i]) && /^(co|cu|ku|kuru|curu|euro|puro|muro|cura|kura|cor)$/.test(n[i + 1] || ''))) ? 2 : JUNTO.test(n[i]) ? 1 : [3, 2, 1].find((k) => apelidos.includes(n.slice(i, i + k).join('')) && i + k <= p.length)
    if (usa) return { chamou: true, resto: p.slice(i + usa).join(' ').replace(/^[,.!?\s]+/, '') }
  }
  return { chamou: false, resto: '' }
}
/** O que o ouvido escreve quando esta pessoa chama. Só serve se não for uma palavra do dia a dia. */
export function apelidoDe(texto) { const a = norma(texto).split(' '); const j = a.join(''); return a.length <= 3 && j.length >= 4 && j.length <= 12 && !/^(entao|escuro|claro|quero|outro|agora|certo|pronto|ecomo|equando)$/.test(j) ? j : '' }

const FILTROS = [['atrasado', /atrasad/, 'atrasados'], ['novo', /(responder|novos|sem resposta|esperando resposta)/, 'para responder'], ['postar', /(a enviar|para enviar|postar)/, 'a enviar'], ['enviado', /(em transito|enviados?|a caminho)/, 'em trânsito'], ['orcamento', /(propostas?|orcamentos?)/, 'propostas'], ['pronto', /pront[oa]s?/, 'prontos'], ['fila', /(na fila|fila|para imprimir)/, 'na fila'], ['entregue', /entregues/, 'entregues'], ['andamento', /(em andamento|abertos)/, 'em andamento'], ['tudo', /(todos|tudo)/, 'todos']]
export const ETAPA_NOME = { orcamento: 'proposta', novo: 'esperando resposta', aceito: 'na fila', imprimindo: 'imprimindo', pronto: 'pronto', entregue: 'entregue', cancelado: 'cancelado' }
export const contar = (pedidos, k, hoje) => pedidos.filter((p) => ({ atrasado: p.entrega && p.entrega < hoje && ['novo', 'aceito', 'imprimindo'].includes(p.estado), postar: p.envio && p.estado === 'pronto', fila: ['aceito', 'imprimindo'].includes(p.estado), andamento: !['entregue', 'cancelado'].includes(p.estado), tudo: true })[k] ?? p.estado === k).length
/** Botões que mexem com dinheiro, acesso ou apagam coisas. O Kuro leva até eles, mas quem clica é a pessoa. */
export const SO_COM_CLIQUE = /apag|exclu|remov|esquec|cancelar pedido|recus|aprov|^sair|senha|codigo|pagament|pagar|devol|sangria|suprimento|desligar o site|no ar|publicar|login|desconect|restaur|token|chave|enviar|mandar|postar|conectar|fechar caixa|fechar turno|fechar mes|entreguei|retomar|importar|conferir minha voz|treinar/
const FAZ = /\b(registr|cri|abr|faz|faca|fac|anot|cadastr|adicion|coloc|lanc|nov[oa]|mont|quero)/
const plural = (n, u, v) => `${n} ${n === 1 ? u : v}`; const gramas = (g) => (g >= 1000 ? `${(g / 1000).toFixed(1).replace('.', ',')} quilos` : `${Math.round(g)} gramas`)
/** Devolve o trecho como foi dito, com acento, a partir do trecho já normalizado. */
function original(texto, trecho) { const p = texto.replace(/[.,!?;:]/g, ' ').split(/\s+/).filter(Boolean); const q = trecho.split(' '); for (let i = 0; i + q.length <= p.length; i++) if (q.every((x, j) => norma(p[i + j]) === x)) return p.slice(i, i + q.length).map((x) => (/^(de|da|do|dos|das|e)$/.test(x) ? x : x[0].toUpperCase() + x.slice(1))).join(' '); return trecho.replace(/\b[a-z]/g, (x) => x.toUpperCase()) }

function lerItens(t, projetos) {
  const itens = []; const faltou = []
  for (const parte of t.replace(/^(de|com|contendo) /, '').split(/ (?:e|mais|com) (?=(?:\d+|uma?) )/)) {
    const m = parte.trim().match(/^(\d+|uma?) (?:unidades? de |pecas? de )?(.+)$/); const nome = (m ? m[2] : parte).trim(); if (!nome) continue
    const p = acharItem(projetos, nome); if (p) itens.push({ projeto_id: p.id, quantidade: m && Number(m[1]) ? Math.min(5000, Number(m[1])) : 1 }); else faltou.push(nome)
  }
  return { itens, faltou }
}
function pedidoNovo(t, texto, c) {
  let resto = t.slice(t.search(/\b(pedido|encomenda)\b/)).replace(/^(pedido|encomenda) ?/, '').replace(/^novo ?/, ''); let nome = ''
  const m = resto.match(/(?:^| )(?:(?:para|pra|pro|do|da|ao|de) )?(?:o |a )?cliente (.+)$/) || resto.match(/(?:^| )(?:para|pra|pro) (?:o |a )?(.+)$/)
  if (m) { nome = m[1]; resto = resto.slice(0, m.index).trim(); const i = nome.search(/ (de|com|contendo|que quer|pedindo) (?=(\d+|uma?) )/); if (i > 0) { resto = nome.slice(i + 1).replace(/^que quer |^pedindo /, ''); nome = nome.slice(0, i) } }
  const { itens, faltou } = resto && !/^(por favor|ai|agora)$/.test(resto) ? lerItens(resto, c.projetos) : { itens: [], faltou: [] }
  const mais = faltou.length ? ` Não achei a peça ${faltou.join(' nem ')}, escolha na lista.` : itens.length ? ' Confira e diga: Ei, Kuro, salvar.' : ' Agora escolha as peças.'
  if (!nome) return { tipo: 'ir', tela: 'pedidos', extra: { criar: true, itens }, fala: 'Abri um pedido novo. Qual é o cliente?', continua: `registra um pedido ${resto} para o cliente %` }
  const l = acharNomes(c.clientes, nome); const dito = original(texto, nome)
  if (l.length > 1) return { tipo: 'ir', tela: 'clientes', extra: { busca: dito }, fala: `Tem ${l.length === 2 ? 'dois' : l.length} clientes com o nome ${dito}. Para eu não errar, clique no certo e continue por lá.`, espera: 'clique' }
  if (l.length) return { tipo: 'ir', tela: 'pedidos', extra: { criar: true, cliente: l[0].id, itens }, fala: `Pedido novo para ${l[0].nome}.${mais}` }
  return { tipo: 'ir', tela: 'pedidos', extra: { criar: true, nomeCliente: dito, itens }, fala: `Não achei ${dito} nos clientes. Abri o pedido como cliente novo. Confira o nome e coloque o telefone.` }
}

const ETAPA = [['pronto', /(pront|termin|acab|conclu)/, 'pronto'], ['entregue', /entreg/, 'entregue'], ['imprimindo', /(comec|imprimindo|imprimir|iniciar|inici)/, 'imprimindo']]
function mudarPedido(t, c) {
  const n = t.match(/\b(?:pedido|encomenda)(?: numero)? (\d+)/); const d = t.match(/\b(?:pedido|encomenda) d[aoe] (?:cliente )?(.+?) (?:ficou|esta|ta|foi|comec|termin|acab|ja|como|para|pra)/)
  const mexe = /(ficou|esta pront|ta pront|foi entreg|marca|coloca|comec|termin|entreguei|passa|muda|inici)/.test(t); const alvo = mexe && ETAPA.find(([, r]) => r.test(t.replace(/^.*?(pedido|encomenda)/, '')))
  let p
  if (n) { p = c.pedidos.find((x) => x.id === Number(n[1])); if (!p) return { tipo: 'falar', fala: `Não achei o pedido ${n[1]}.` } }
  else if (d && alvo) { const l = acharNomes(c.pedidos.filter((x) => !['entregue', 'cancelado'].includes(x.estado)), d[1], (x) => x.cliente); if (l.length !== 1) return { tipo: 'ir', tela: 'pedidos', extra: { busca: d[1] }, fala: l.length ? 'Tem mais de um pedido em andamento com esse nome. Clique no certo.' : 'Não achei um pedido em andamento com esse nome.', espera: 'clique' }; [p] = l } else return null
  if (!alvo) return { tipo: 'ir', tela: 'pedidos', extra: { id: p.id }, fala: /(cancel|aprov|recus|pag)/.test(t) ? `Abri o pedido ${p.id}. Essa parte você precisa clicar.` : `Abri o pedido ${p.id}.` }
  const [estado, , nome] = alvo
  if (p.estado === estado) return { tipo: 'falar', fala: `O pedido ${p.id} já está ${nome}.` }
  if (c.proxima[p.estado] !== estado || (estado === 'entregue' && p.envio && p.estado === 'pronto')) return { tipo: 'ir', tela: 'pedidos', extra: { id: p.id }, fala: `O pedido ${p.id} ainda não chegou nessa etapa. Abri para você ver.` }
  return { tipo: 'confirmar', fala: `Marcar o pedido ${p.id}, de ${p.cliente}, como ${nome}?`, chamada: ['POST', `pedidos/${p.id}/estado`, { estado }], feito: `Pronto, pedido ${p.id} marcado como ${nome}.` }
}

export const EXEMPLOS = ['Abre a lista de clientes', 'Quais são os pedidos atrasados?', 'Registre um pedido para o cliente Fulano Silva', 'Vai para o estoque', 'Me diz a lista de filamentos', 'O pedido 12 ficou pronto', 'Abre o menu', 'Quanto tem de PLA azul?', 'Cria um projeto novo', 'Como está a impressão?', 'Anota uma ideia: vídeo do vaso espiral', 'Quais telas você abre?']

/** c: { papel, hoje, clientes, projetos, filamentos, pedidos, oficina, perfis, telas, frases, proxima } */
export function entender(texto, c) {
  const sem = String(texto || '').replace(/^\s*(ei|e|oi)?[,\s]*(kuro|curo|couro)[,.!?\s]+/i, ''); const t = limpar(sem).replace(/^(por favor|entao|ai|agora) /, '').replace(/ por favor$/, ''); const dono = c.papel === 'dono'; const tem = (k) => c.telas.includes(k)
  if (!t) return { tipo: 'nada' }
  const minha = (c.frases || []).find((f) => f.quando && limpar(f.quando) === t); if (minha && !c.deFrase) return entender(minha.faz, { ...c, deFrase: true })

  if (/^(cancela|cancelar|deixa( pra la)?|esquece|nada|para|parar|pode parar|silencio|obrigad[oa]|valeu)$/.test(t)) return { tipo: 'parar', fala: /obrigad|valeu/.test(t) ? 'De nada!' : '' }
  if (/^(sim|isso|pode|confirma|confirmo|pode sim|isso mesmo|claro)$/.test(t)) return { tipo: 'sim' }
  if (/^(nao|negativo|nao precisa)$/.test(t)) return { tipo: 'nao' }
  if (/^(salva|salvar|salve|pode salvar|salva ai|salva o pedido|salvar pedido|confirmar)$/.test(t)) return { tipo: 'salvar' }
  if (/^(fecha|fechar|feche)( (a|essa|esta) (janela|aba|tela))?$/.test(t)) return { tipo: 'fechar' }
  if (/^(desliga|desligar|desligue|dorme|dormir|vai dormir|para de ouvir|pare de ouvir)( kuro)?$/.test(t)) return { tipo: 'dormir', fala: 'Parei de ouvir. Clique em mim quando precisar.' }
  if (/^(mais|continua|continue|continuar|proximos?|proximas?|pode continuar|fala mais|quero|quero ouvir|o resto|quero mais)$/.test(t)) return { tipo: 'mais' }
  if (/^(ajuda|me ajuda|o que voce (faz|sabe fazer|pode fazer)|quais (sao )?os comandos|comandos)$/.test(t)) return { tipo: 'ajuda', fala: 'Estes são alguns pedidos que eu entendo.' }

  // Informação sensível nunca é lida nem mostrada pelo Kuro. No máximo ele abre a tela, com o acesso de quem pediu.
  if (/\b(senha|senhas|pin|token|tokens|chave pix|chave do|chave da|cpf|cnpj|codigos? (reserva|de acesso|do login|de login|de seguranca)|codigo do (cliente|iphone))\b/.test(t)) return { tipo: 'falar', fala: 'Senhas, códigos e documentos eu não falo nem mostro. Isso fica só com você.' }
  // Abrir uma tela vem primeiro: o nome do lugar e mais nada em volta.
  if (!/^(list(a|e|ar) (os|as|o|a|meus|minhas|tod[oa]s)\b|registr[ae]|anot|cri[ae]r? |cadastr[ae]|adicion|lanc|agend[ae] |nov[oa] |faz|faca|quant)/.test(t) && (temVerbo(t) || acharTela(t))) {
    if (/\b(menu|menus|menu lateral)$/.test(t) && !alvoDe(t)) return { tipo: 'menu', fala: 'Abri o menu.' }
    if (/^(avisos?|notificacoes|notificacao|alertas?|sino)$/.test(alvoDe(t))) return { tipo: 'avisos' }
    if (/^(busca|pesquisa|buscador|barra pesquisa|barra busca|campo busca|campo pesquisa)$/.test(alvoDe(t))) return { tipo: 'buscar', q: '' }
    if (/^impressao 3d$/.test(alvoDe(t))) return { tipo: 'ir', tela: 'impressoras', extra: { area: 'impressao' }, fala: 'Abri a Impressão 3D.' }
    {
      const d = acharTela(t); const um = /\buma? (pedido|encomenda|cliente|ideia|roteiro|ticket|projeto|filamento|rolo|insumo|perfil|video|post|postagem)$/.test(t)
      if (d && !um) return irPara(/\btod[oa]s\b/.test(t) && d.tela === 'pedidos' && !d.extra ? { ...d, extra: { filtro: 'tudo' }, nome: 'todos os pedidos' } : d, c)
    }
  }
  if (/\b(telefone|celular|whatsapp|endereco|e ?mail|contato|dados|numero)\b/.test(t) && /\b(d[aoe]|cliente)\b/.test(t) && !/pedido|cadastr|registr|cri/.test(t)) {
    const n = t.match(/(?:cliente|d[aoe]) (?:cliente )?(.+)$/)?.[1]?.replace(/^(telefone|celular|whatsapp|endereco|e ?mail|contato|dados|numero) d[aoe] (cliente )?/, ''); const l = n ? acharNomes(c.clientes, n) : []
    return l.length === 1 ? { tipo: 'ir', tela: 'clientes', extra: { id: l[0].id }, fala: 'Abri o cadastro. Dados pessoais eu não leio em voz alta.' } : { tipo: 'ir', tela: 'clientes', extra: { busca: n ? original(sem, n) : '' }, fala: 'Dados pessoais eu não leio em voz alta. Clique no cliente para ver.', espera: 'clique' }
  }
  const preco = t.match(/^(?:quanto custa|qual (?:e )?o preco d[aoe]|preco d[aoe]|por quanto (?:eu )?vendo) (?:o |a |um |uma )?(.+)$/)
  if (preco) { const p = acharItem(c.projetos, preco[1]); return p?.preco ? { tipo: 'falar', fala: `${p.nome} sai por ${(p.preco / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}.` } : { tipo: 'ir', tela: 'projetos', fala: 'Não achei o preço dessa peça. Abri os projetos.' } }
  if (/\b(lucro|faturamento|faturei|ganhei|saldo|prejuizo|margem|custo|receita|despesas?|vendi)\b/.test(t) || /quanto .*(caixa|dinheiro|receber)/.test(t)) return dono ? { tipo: 'ir', tela: 'financas', fala: 'Abri o Dinheiro. Valores da empresa eu não leio em voz alta.' } : { tipo: 'falar', fala: 'Valores da empresa só o dono vê.' }

  if (/\b(falha|falhou|espaguete|deu errado)\b/.test(t) && !/mostr|abr|quant/.test(t)) return { tipo: 'falha', fala: 'Abri o registro de falha. Conte o que aconteceu.' }
  if (/\b(ideia|ideias)\b/.test(t) && /\b(anot|cri|registr|nov|guard|adicion|tiv)/.test(t) && tem('c_ideias')) { const i = t.replace(/^.*?\bideias?\b ?/, '').replace(/^(de|do|da|para|pra|sobre|um|uma|novo|nova) (?=\S)/, ''); const titulo = i ? original(sem, i).replace(/ [A-ZÀ-Ý]/g, (x) => x.toLowerCase()) : ''; return { tipo: 'ir', tela: 'c_ideias', extra: { nova: titulo || true }, fala: titulo ? 'Anotei. Confira e diga: Ei, Kuro, salvar.' : 'Abri uma ideia nova.' } }

  const novoCliente = t.match(/\b(?:cadastr\w*|registr\w*|cri\w*|adicion\w*|nov[oa]|abr\w*)\b (?:um |uma |o |a )?(?:nov[oa] )?cliente(?: nov[oa])?(?: (?:chamad[oa]|com o nome de|de nome|que se chama))? ?(.*)$/)
  if (novoCliente && !/pedido|encomenda|^(abr|mostr)\w* (o |a )?cliente \S/.test(t)) {
    const nome = novoCliente[1] && original(sem, novoCliente[1]); const l = nome ? acharNomes(c.clientes, novoCliente[1]) : []
    if (l.length) return { tipo: 'ir', tela: 'clientes', extra: { busca: nome }, fala: `Já tem ${l.length > 1 ? 'clientes' : 'um cliente'} com esse nome. Veja se é a mesma pessoa.`, espera: 'clique' }
    return { tipo: 'ir', tela: 'clientes', extra: { criar: true, nomeCliente: nome || '' }, fala: nome ? `Cadastro novo para ${nome}. Coloque o telefone e salve.` : 'Abri um cadastro novo.' }
  }
  if (!/\b(pedido|encomenda)\b/.test(t)) { const novo = criarNovo(t, c); if (novo) return novo }
  const mexe = mudarPedido(t, c); if (mexe) return mexe
  const lista = listar(t, c, (x) => FILTROS.find(([, r]) => r.test(x)), (x) => original(sem, x)); if (lista) return lista
  const filtro = /\b(pedidos|encomendas|propostas?|orcamentos?)\b/.test(t) && FILTROS.find(([, r]) => r.test(t))
  if (filtro) return { tipo: 'ir', tela: 'pedidos', extra: { filtro: filtro[0] }, fala: `Abri os pedidos ${filtro[2]}.` }
  if (/\b(pedido|encomenda)\b/.test(t) && FAZ.test(t)) return pedidoNovo(t, sem, c)

  const doCliente = t.match(/(?:cliente|cadastro d[aoe]|perfil d[aoe]|ficha d[aoe]|pedidos d[aoe]) (?:cliente )?(.+)$/)
  if (doCliente && !/^(novo|nova)$/.test(doCliente[1]) && !/canal|youtube|tiktok/.test(t)) {
    const perfil = tem('c_perfis') && /perfil/.test(t) && acharItem(c.perfis, doCliente[1]); if (perfil) return { tipo: 'perfil', id: perfil.id, fala: `Perfil ${perfil.nome}.` }
    const l = acharNomes(c.clientes, doCliente[1]); const nome = original(sem, doCliente[1])
    return l.length === 1 ? { tipo: 'ir', tela: 'clientes', extra: { id: l[0].id }, fala: `Aqui está ${l[0].nome}.` } : { tipo: 'ir', tela: 'clientes', extra: { busca: nome }, fala: l.length ? `Tem ${l.length === 2 ? 'dois' : l.length} clientes com o nome ${nome}. Clique no certo.` : `Não achei ${nome} nos clientes.`, espera: 'clique' }
  }
  if (tem('c_perfis') && /\b(muda|mudar|troca|trocar|usa|usar)\b.*\bperfil\b/.test(t)) { const p = acharItem(c.perfis, t.replace(/^.*perfil (para |pra |pro )?(o |a )?/, '')); if (p) return { tipo: 'perfil', id: p.id, fala: `Perfil ${p.nome}.` } }

  if (/\b(acabando|em falta|no fim|baixo)\b/.test(t) && /\b(filamentos?|rolos?|estoque)\b/.test(t)) { const l = c.filamentos.filter((f) => f.baixo); return { tipo: 'falar', fala: l.length ? `Acabando: ${l.slice(0, 5).map((f) => `${f.material} ${f.cor}`).join(', ')}.` : 'Nenhum filamento acabando.', ver: ['filamentos'] } }
  const fio = material(t).match(/^(?:quanto|quantos|quantas)\b.*?\b(?:d[aoe]|tem|filamentos?|resta) (.+)$/) || material(t).match(/^(?:eu |ainda )*(?:tem|tenho) (.+)$/)
  if (fio) {
    const q = fio[1].replace(/^(?:(?:filamentos?|rolos?|de|do|da|tem|tenho|ainda|gramas|quilos) )+/, '').replace(/ (tem|tenho|ainda|sobrou|resta|no estoque|disponivel)+$/, ''); const nome = (f) => `${f.material} ${f.cor} ${f.marca}`
    const l = acharNomes(c.filamentos, q, nome); const x = l.length ? l : [acharItem(c.filamentos, q, nome)].filter(Boolean)
    if (x.length) { const g = x.reduce((s, f) => s + (f.aberto_g || 0) + (f.fechados || 0) * f.peso_rolo, 0); const n = x.reduce((s, f) => s + (f.fechados || 0), 0); return { tipo: 'falar', fala: `${x.length === 1 ? `${x[0].material} ${x[0].cor}` : `${plural(x.length, 'filamento', 'filamentos')} assim`}: ${gramas(g)}, com ${plural(n, 'rolo fechado', 'rolos fechados')}.`, ver: ['filamentos', x.length === 1 ? { id: x[0].id } : undefined] } }
    if (/\b(pla|petg|abs|tpu|filamento|rolo)\b/.test(material(t))) return { tipo: 'ir', tela: 'filamentos', fala: 'Não achei esse filamento. Abri o estoque.' }
  }

  const maq = c.oficina?.impressoras || []; const nomeMaq = (i) => i.nome || i.numero
  if (/^(pausa|pausar|pause|para|parar)\b.*\b(impressora|impressao)\b/.test(t)) { const l = maq.filter((i) => i.conexao?.online && i.estado === 'imprimindo'); return l.length === 1 ? { tipo: 'confirmar', fala: `Pausar a ${nomeMaq(l[0])}?`, chamada: ['POST', `impressoras/${l[0].id}/comando`, { comando: 'pausar' }], feito: 'Impressora pausada.' } : { tipo: 'ir', tela: 'impressoras', fala: l.length ? 'Tem mais de uma imprimindo. Clique na certa.' : 'Nenhuma impressora ligada ao app está imprimindo.' } }
  if (/^(continua|continuar|retoma|retomar|retome)\b.*\b(impressora|impressao)\b/.test(t)) return { tipo: 'ir', tela: 'impressoras', fala: 'Confira a mesa e clique em Retomar. Esse botão liga o aquecimento, então precisa ser você.' }
  if (/\b(impressao|impressora|impressoras|imprimindo)\b/.test(t) && /\b(como|quanto|falta|status|situacao|qual|esta)\b/.test(t)) {
    const l = maq.filter((i) => i.pedido || ['imprimindo', 'pausada', 'falhou', 'terminou'].includes(i.estado)); const tempo = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`)
    const diz = (i) => `${nomeMaq(i)}: ${{ falhou: 'a impressão falhou', pausada: 'em pausa', terminou: 'terminou' }[i.estado] || [i.pedido?.nome || 'imprimindo', i.pct != null && `${Math.round(i.pct)}%${i.estimado ? ' estimado' : ''}`, i.restante > 0 && `faltam ${tempo(Math.round(i.restante))}`].filter(Boolean).join(', ')}`
    return { tipo: 'falar', fala: l.length ? `${l.slice(0, 4).map(diz).join('. ')}.` : 'Nenhuma impressora trabalhando agora.', ver: ['impressoras'] }
  }
  if (/^(resumo|me da um resumo|como (esta|ta|estao) (a oficina|as coisas|tudo|o dia)|o que (tem|temos|falta) (pra|para) (hoje|fazer)( hoje)?|bom dia|boa tarde|boa noite)$/.test(t)) {
    const n = (k) => contar(c.pedidos, k, c.hoje); const l = [n('novo') && `${plural(n('novo'), 'pedido', 'pedidos')} para responder`, n('atrasado') && plural(n('atrasado'), 'atrasado', 'atrasados'), n('fila') && `${n('fila')} na fila`, n('pronto') && plural(n('pronto'), 'pronto', 'prontos'), c.filamentos.some((f) => f.baixo) && `${plural(c.filamentos.filter((f) => f.baixo).length, 'filamento', 'filamentos')} acabando`].filter(Boolean)
    return { tipo: 'falar', fala: l.length ? `${l.join(', ')}.` : 'Tudo em dia por aqui.', ver: ['inicio'] }
  }

  const rola = t.match(/^(?:rola|desce|descer|sobe|subir|role)(?: a tela)?(?: (?:pra|para) (baixo|cima))?$/); if (rola) return { tipo: 'rolar', cima: rola[1] === 'cima' || /^sob|^sub/.test(t) }
  if (/^(volta|voltar|volte|tela anterior)$/.test(t)) return { tipo: 'voltar' }
  const coisa = temVerbo(t) && t.match(/\b(projeto|peca|filamento|rolo) (?:d[aoe] )?(.+)$/); if (coisa) {
    const fil = /filamento|rolo/.test(coisa[1]); const x = fil ? acharItem(c.filamentos, material(coisa[2]), (f) => `${f.material} ${f.cor} ${f.marca || ''}`) : acharItem(c.projetos, coisa[2])
    if (x) return { tipo: 'ir', tela: fil ? 'filamentos' : 'projetos', extra: { id: x.id }, fala: `Aqui está ${fil ? `${x.material} ${x.cor}` : x.nome}.` }
  }
  const clica = t.match(/^(?:clica|clicar|clique|aperta|apertar|aperte|toca|toque|seleciona|escolhe|marca) (?:em |no |na |o |a )?(?:botao )?(.+)$/); if (clica) return { tipo: 'clicar', alvo: clica[1] }
  const poe = t.match(/^(?:escreve|escreva|coloca|coloque|preenche|preencha|digita|bota|poe) (.+) (?:no|na|em|como) (?:campo )?(.+)$/); if (poe) return { tipo: 'preencher', valor: /^\d+$/.test(poe[1]) ? poe[1] : original(sem, poe[1]), campo: poe[2] }
  const acha = t.match(/^(?:procura|procurar|procure|busca|buscar|busque|pesquisa|pesquisar|acha|encontra) (?:por |pelo |pela |o |a )?(.+)$/); if (acha) return { tipo: 'buscar', q: original(sem, acha[1]) }

  const alvo = alvoDe(t)
  if (temVerbo(t)) {
    const p = acharItem(c.projetos, alvo); if (p) return { tipo: 'ir', tela: 'projetos', extra: { id: p.id }, fala: `Aqui está ${p.nome}.` }
    const l = acharNomes(c.clientes, alvo).filter((x) => alvo.split(' ').every((p) => norma(x.nome).split(' ').includes(p))); if (l.length === 1) return { tipo: 'ir', tela: 'clientes', extra: { id: l[0].id }, fala: `Aqui está ${l[0].nome}.` }
    const d = acharTelaDentro(t); if (d) return { ...irPara(d, c), antes: alvo }
  }
  return { tipo: 'clicar', alvo: alvo || t, talvez: true, procura: temVerbo(t) && alvo ? original(sem, alvo) : '' }
}
