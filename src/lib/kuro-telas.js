// Para onde o Kuro sabe ir. Cada lugar tem vários nomes, e as palavras em volta ("abre a lista de", "me leva para a tela dos") não importam.
import { ETAPA_NOME, acharNomes, contar, norma, quase, singular } from './kuro.js'

const SOLTAS = new Set('a o as os ao aos um uma de do da dos das em no na nos nas para pra pro pras pros que e me mim eu voce vc kuro por favor agora ai la aqui ja entao logo rapido rapidinho tela telas aba abas menu menus pagina paginas parte area secao sessao painel janela lista listas listagem relacao lugar opcao opcoes meu meus minha minhas todo todos toda todas gentileza nossa nosso nossas nossos app aplicativo sistema programa kurolayer direto ate cadastrados cadastradas completa completo inteira uns umas so isso ali'.split(' '))
const VERBO = /^(abr\w*|obre|mostr\w*|vai|va|vamos|vamo|ir|leva|leve|levar|entra|entre|entrar|acess\w*|ver|veja|vejo|olha|olhar|olhada|quer\w*|pode\w*|consegu\w*|exib\w*|visualiz\w*|volt\w*|troc\w*|mud[ae]\w*|passa|bota|poe|traz|traga|chama|chamar|preciso|gostaria|deixa|carreg\w*|naveg\w*|dar|seleciona\w*)$/
export const temVerbo = (t) => t.split(' ').some((p) => VERBO.test(p))
/** O que sobra do pedido depois de tirar os verbos e as palavras de ligação. */
export const alvoDe = (t) => t.split(' ').filter((p) => p && !SOLTAS.has(p) && !VERBO.test(p)).join(' ')

// tela, nome falado, outros nomes (separados por |), extra
const L = [
  ['inicio', 'o Início', 'inicio|tela inicial|inicial|comeco|principal|home|resumo'],
  ['caixa', 'o Caixa', 'caixa|frente de caixa|balcao|pdv|vendas no balcao'],
  ['financas', 'o Dinheiro', 'dinheiro|financas|financeiro|fluxo de caixa|lancamentos|gastos|contas a pagar'],
  ['financas', 'os turnos do caixa', 'turnos|turnos do caixa', { aba: 'turnos' }], ['financas', 'as falhas', 'falhas|perdas|diario de perdas|falhas de impressao|registro de falhas|historico de falhas', { aba: 'falhas' }],
  ['financas', 'os canais e taxas', 'canais e taxas|taxas|canais de venda|marketplaces|shopee|mercado livre', { aba: 'canais' }], ['financas', 'os investimentos', 'investimentos|equipamentos', { aba: 'investimentos' }], ['financas', 'os sócios', 'socios|divisao de lucro|rateio', { aba: 'socios' }],
  ['impressoras', 'as Impressoras', 'impressoras|oficina|maquinas|impressao|oficina de impressao|monitoramento|camera da impressora'],
  ['projetos', 'os Projetos', 'projetos|catalogo|pecas|modelos 3d|produtos'],
  ['pedidos', 'os Pedidos', 'pedidos|encomendas|vendas|ordens'],
  ['pedidos', 'a fila', 'fila|fila de pedidos|fila de impressao|fila de producao|producao', { filtro: 'fila' }], ['pedidos', 'os atrasados', 'atrasados|atrasos|entregas atrasadas', { filtro: 'atrasado' }], ['pedidos', 'as propostas', 'propostas|orcamentos', { filtro: 'orcamento' }], ['pedidos', 'os prontos', 'prontos', { filtro: 'pronto' }],
  ['pedidos', 'os envios', 'envios|entregas|a enviar|correio|correios', { filtro: 'postar' }], ['pedidos', 'os que estão em trânsito', 'em transito|enviados|rastreio|rastreamento|rastreios', { filtro: 'enviado' }],
  ['clientes', 'os Clientes', 'clientes|clientela|contatos|cadastros|cadastro de clientes|fichas|compradores|fregueses'],
  ['calculadora', 'a Calculadora', 'calculadora|calculadora de custos|calculo|calcular preco|simulador|precificacao|bambu studio|fatiador'],
  ['filamentos', 'o Estoque', 'estoque|filamentos|estoque de filamentos|rolos|carreteis|materiais|estoque de rolos'],
  ['filamentos', 'os filamentos acabando', 'filamentos acabando|estoque baixo|filamentos no fim|acabando', { mat: '!' }], ['filamentos', 'os multicoloridos', 'multicoloridos|filamentos multicoloridos|filamentos coloridos', { mat: '*' }], ['filamentos', 'os insumos', 'insumos|tintas|embalagens|vernizes|estoque de insumos', { aba: 'insumos' }],
  ['leitor', 'a câmera', 'ler com camera|leitor|camera|leitura por foto|ler por foto|ler filamento|ler etiqueta|escanear|scanner'],
  ['vitrine', 'a Loja', 'loja|vitrine|lojinha'], ['site', 'o Meu site', 'site|editor do site|website|homepage|pagina da empresa|editor'],
  ['tickets', 'os Tickets', 'tickets|tiquetes|mensagens|conversas|suporte|atendimento|chamados|duvidas'], ['avaliacoes', 'as Avaliações', 'avaliacoes|comentarios|notas dos clientes|opinioes|estrelas'],
  ['c_hoje', 'o Estúdio', 'estudio|criador|criador de conteudo|conteudo|estudio de conteudo', { area: 'criador' }],
  ['c_videos', 'os Vídeos e Postagens', 'videos e postagens|videos|video|producao de videos|kanban'], ['c_videos', 'os posts', 'posts|postagens|publicacoes|posts agendados', { aba: 'posts' }],
  ['c_ideias', 'os Roteiros e Ideias', 'roteiros e ideias|ideias|roteiros|ideias e roteiros|ideias de video'], ['c_calendario', 'o Cronograma', 'cronograma|calendario|agenda|planejamento|planejamento semanal|programacao'],
  ['c_alta', 'o Em alta', 'em alta|tendencias|trends|trending|assuntos do momento|o que esta em alta'], ['c_alta', 'os canais que você acompanha', 'canais que acompanho|concorrentes', { aba: 'acomp' }],
  ['c_gravacao', 'a Gravação', 'gravacao|teleprompter|gravar|gravacoes'], ['c_arquivos', 'os Assets e Modelos', 'assets e modelos|assets|arquivos|modelos|arquivos do projeto|footage|midias'], ['c_arquivos', 'os modelos STL', 'stl|modelos stl|arquivos stl', { k: 'modelos' }], ['c_arquivos', 'as thumbnails', 'thumbnails|thumbs|capas|miniaturas', { k: 'thumbs' }], ['c_arquivos', 'os áudios', 'audios|musicas|banco de audio|sons', { k: 'audio' }],
  ['c_youtube', 'o YouTube', 'youtube|canal do youtube|iutube|you tube|canal'], ['c_redes', 'o Instagram e TikTok', 'instagram e tiktok|instagram|tiktok|redes|redes sociais|tik tok|insta|tique toque|reels'],
  ['c_desempenho', 'o Analytics', 'analytics|metricas|desempenho|numeros do canal|estatisticas|analises|visualizacoes'], ['c_horarios', 'os Melhores horários', 'melhores horarios|horarios|melhor horario|horario de postar|horarios de postagem'],
  ['c_contas', 'as Contas', 'contas|contas das redes|contas conectadas|canais'], ['c_perfis', 'os Perfis', 'perfis|perfil'],
  ['usuarios', 'os Usuários', 'usuarios|equipe|funcionarios|acessos'], ['conta', 'a Minha conta', 'conta|minha conta|meu perfil|minha senha'],
  ['ajustes', 'as Configurações', 'configuracoes|ajustes|configuracao|config|preferencias|opcoes do app'], ['ajustes', 'os dados da empresa', 'dados da empresa|empresa|configuracoes da empresa', { aba: 'empresa' }], ['ajustes', 'a Aparência', 'aparencia|tema|temas|cores|cor do app|configuracoes de aparencia', { aba: 'aparencia' }],
  ['ajustes', 'os Pagamentos', 'pagamentos|configuracoes de pagamento|formas de pagamento|pix', { aba: 'pagamentos' }], ['ajustes', 'os Custos', 'custos|energia|configuracoes de custos', { aba: 'custos' }], ['ajustes', 'a Rede e PC', 'rede|rede e pc|conectar iphone|conexao|copias de seguranca|backup', { aba: 'aparelho' }], ['ajustes', 'as configurações do Kuro', 'configuracoes do kuro|suas configuracoes|sua configuracao|microfone|assistente|configuracoes de voz', { aba: 'kuro' }],
]
const so = (n) => n.split(' ').filter((p) => !SOLTAS.has(p)).join(' ')
const DESTINOS = L.map(([tela, nome, apelidos, extra]) => ({ tela, nome, extra, nomes: apelidos.split('|').map((x) => so(x)).filter(Boolean) }))
const junto = (t) => t.split(' ').map(singular).join(' ')
const igual = (alvo, modo) => DESTINOS.find((d) => d.nomes.some((n) => modo(n, alvo)))
/** O lugar pedido, quando o nome é ele e mais nada. */
export function acharTela(t) {
  if (/\b(suas? configurac|configurac\w* (do|de) (kuro|voz)|configura\w* o kuro)/.test(t)) return DESTINOS.find((d) => d.extra?.aba === 'kuro')
  const alvo = alvoDe(t); if (!alvo) return null
  return igual(alvo, (n, a) => n === a) || igual(alvo, (n, a) => junto(n) === junto(a)) || igual(alvo, (n, a) => { const x = n.split(' '); const y = a.split(' '); return x.length === y.length && x.every((p, i) => quase(p, y[i])) }) || null
}
/** Última tentativa: o nome de um lugar no meio de outras palavras. Ganha o nome mais comprido. */
export function acharTelaDentro(t) {
  const p = alvoDe(t).split(' ').map(singular); let melhor = null
  for (const d of DESTINOS) for (const n of d.nomes) { const q = n.split(' ').map(singular); if (n.length >= 4 && q.every((x) => p.includes(x)) && p.length - q.length <= 3 && (!melhor || q.length > melhor.q || (q.length === melhor.q && n.length > melhor.n))) melhor = { d, q: q.length, n: n.length } }
  return melhor?.d || null
}
export const irPara = (d, c) => (c.telas.includes(d.tela) ? { tipo: 'ir', tela: d.tela, extra: d.extra, fala: `Abri ${d.nome}.` } : { tipo: 'falar', fala: `O seu acesso não inclui ${d.nome}.` })

// ---------- abrir um formulário novo ----------
const NOVO = [
  [/^projetos?|^pecas?|^produtos?/, 'projetos', { criar: true }, 'Abri um projeto novo.'], [/^filamentos?|^rolos?|^carretel/, 'filamentos', null, 'Abri um filamento novo.', ['Digitar', 'Digitar os dados']], [/^insumos?/, 'filamentos', { aba: 'insumos' }, 'Abri um insumo novo.', ['Novo insumo']],
  [/^tickets?|^chamados?|^conversas?/, 'tickets', null, 'Abri um ticket novo.', ['Abrir ticket']], [/^impressoras?|^maquinas?/, 'impressoras', null, 'Abri o cadastro de impressora.', ['Cadastrar impressora', 'Adicionar impressora', 'Impressora']],
  [/^videos?|^conteudos?/, 'c_videos', null, 'Abri um vídeo novo.', ['Novo vídeo']], [/^posts?|^postagem|^postagens|^publicacao/, 'c_videos', { aba: 'posts' }, 'Abri um post novo.', ['Agendar post']], [/^perfil/, 'c_perfis', null, 'Abri um perfil novo.', ['Criar perfil']],
  [/^usuarios?|^funcionarios?/, 'usuarios', null, 'Abri os Usuários. Acesso novo você cria: clique em Novo usuário.'], [/^gastos?|^despesas?|^receitas?|^entradas?|^lancamentos?|^compras?/, 'financas', null, 'Abri o Dinheiro. Clique em Anotar gasto ou entrada, porque valores ficam com você.'],
  [/^investimentos?/, 'financas', { aba: 'investimentos' }, 'Abri os investimentos. Clique em Novo investimento.'], [/^socios?/, 'financas', { aba: 'socios' }, 'Abri os sócios. Clique em Novo sócio.'], [/^contas?|^canal/, 'c_contas', null, 'Abri as Contas. Clique em Nova conta.'],
]
export function criarNovo(t, c) {
  const m = t.match(/\b(?:cri\w*|cadastr\w*|registr\w*|adicion\w*|anot\w*|lanc\w*|agend\w*|faz|faca|fazer|escrev\w*|abr\w*(?= uma? | nov[oa])|quero(?= uma? nov| nov)|(?=nov[oa] )) ?(?:uma? |o |a )?(?:nov[oa]s? )?(.+)$/); if (!m) return null
  const x = NOVO.find(([r]) => r.test(m[1])); if (!x) return null
  return c.telas.includes(x[1]) ? { tipo: 'ir', tela: x[1], extra: x[2] || undefined, fala: x[3], depois: x[4] } : { tipo: 'falar', fala: 'O seu acesso não inclui essa parte.' }
}

// ---------- listas e contagens em voz alta ----------
const n = (q, um, varios) => `${q} ${q === 1 ? um : varios}`
const dia = (iso, hoje) => { const d = String(iso).slice(0, 10); const dif = Math.round((Date.parse(d) - Date.parse(hoje)) / 864e5); return dif === 0 ? 'hoje' : dif === 1 ? 'amanhã' : dif === -1 ? 'ontem' : `dia ${Number(d.slice(8))} do ${Number(d.slice(5, 7))}` }
const hora = (iso) => { const [h, m] = iso.slice(11, 16).split(':').map(Number); return `às ${h}${m ? ` e ${m}` : ' horas'}` }
const PEDE = /^(?:(?:voce )?(?:pode|consegue|quero que voce) )?(?:me )?(?:diz|diga|dizer|fala|fale|falar|le|leia|ler|lista|liste|listar|conta|conte|contar|cita|cite|informa|informe|quais|qual|quem|que|o que|quero saber|quero ouvir|lembra|enumera)\b/
const PAGINA = 5
/** Um pedaço da lista. `mais` diz se sobrou. */
export const pedaco = (l, i) => ({ fala: `${l.itens.slice(i, i + PAGINA).join(l.frases ? '. ' : ', ')}.${i + PAGINA < l.itens.length ? ` E mais ${l.itens.length - i - PAGINA}. Quer ouvir?` : ''}`, mais: i + PAGINA < l.itens.length, i: i + PAGINA })

export function listar(t, c, filtroDe, dito) {
  const quantos = /\bquant[oa]s?\b/.test(t); if (!quantos && !PEDE.test(t)) return null
  const tem = (k) => c.telas.includes(k); const fim = (abre, itens, vazio, frases, ver) => (!itens.length ? { tipo: 'falar', fala: vazio, ver } : quantos ? { tipo: 'falar', fala: `${abre}.`, ver } : { tipo: 'lista', abre: `${abre}:`, itens, frases, ver })
  if (/\b(telas|menus|abas|paginas|areas)\b/.test(t)) { const l = [...new Set(DESTINOS.filter((d) => tem(d.tela) && !d.extra?.aba && !d.extra?.filtro && !d.extra?.mat && !d.extra?.k).map((d) => d.nome.replace(/^(os?|as?) /, '')))]; return fim(`Posso abrir ${l.length} telas`, l, '', false) }
  if (/\b(pedidos?|encomendas?|entregas?|propostas?|orcamentos?|fila)\b/.test(t)) {
    const de = t.match(/\b(?:pedidos?|encomendas?) (?:feit\w+ )?(?:d[aoe]|pel[ao]) (?:cliente )?(.+)$/)?.[1]?.replace(/ (fez|tem|comprou)$/, '') || t.match(/\bpedidos? (?:o |a )?(.+) (?:fez|tem)$/)?.[1]
    const achou = de && !/^(hoje|amanha|semana|mes|loja|site)$/.test(de) ? acharNomes(c.clientes, de) : null; if (achou && achou.length !== 1) return { tipo: 'ir', tela: 'clientes', extra: { busca: dito(de) }, fala: achou.length ? `Tem ${achou.length} clientes com esse nome. Clique no certo para ver os pedidos.` : 'Não achei esse cliente. Procure na lista.', espera: 'clique' }
    const f = filtroDe(t) || (/\bfila\b/.test(t) ? ['fila', 0, 'na fila'] : /\b(entregas?|entregar)\b/.test(t) ? ['andamento', 0, 'para entregar'] : achou ? ['tudo', 0, `de ${achou[0].nome}`] : ['andamento', 0, 'em andamento'])
    let l = c.pedidos.filter((p) => contar([p], f[0], c.hoje)); if (achou) l = l.filter((p) => (p.cliente_id ? p.cliente_id === achou[0].id : norma(p.cliente) === norma(achou[0].nome)))
    if (/\bhoje\b/.test(t)) l = l.filter((p) => p.entrega === c.hoje); if (/\bamanha\b/.test(t)) { const a = new Date(Date.parse(c.hoje) + 864e5).toISOString().slice(0, 10); l = l.filter((p) => p.entrega === a) }
    if (['fila', 'atrasado', 'andamento'].includes(f[0])) l = [...l].sort((a, b) => (a.entrega || '9').localeCompare(b.entrega || '9'))
    const quando = /\bhoje\b/.test(t) ? ' para hoje' : /\bamanha\b/.test(t) ? ' para amanhã' : ''; const nome = f[2]; const uso = achou ? `de ${achou[0].nome}` : f[0] === 'tudo' ? 'no total' : nome
    return fim(`${n(l.length, 'pedido', 'pedidos')} ${l.length === 1 ? uso.replace(/^(atrasado|pronto|entregue)s$/, '$1') : uso}${quando}`, l.map((p) => [`Pedido ${p.id}${achou ? '' : `, de ${p.cliente}`}`, p.itens?.length && p.itens.slice(0, 2).map((i) => (i.quantidade > 1 ? `${i.quantidade} ${i.nome}` : i.nome)).join(' e ') + (p.itens.length > 2 ? ' e outras peças' : ''), f[0] !== 'fila' && f[0] !== 'pronto' && ETAPA_NOME[p.estado], p.entrega && !['entregue', 'cancelado'].includes(p.estado) && `entrega ${dia(p.entrega, c.hoje)}`].filter(Boolean).join(', ')), `Nenhum pedido ${uso.replace(/^(atrasado|pronto|entregue)s$/, '$1').replace('no total', 'ainda')}${quando}.`, true, achou ? ['clientes', { id: achou[0].id }] : ['pedidos', { filtro: f[0] }])
  }
  if (/\b(filamentos?|rolos?|estoque|cores|carreteis)\b/.test(t)) {
    const baixo = /\b(acabando|falta|fim|baixo|comprar)\b/.test(t); const mat = t.match(/\b(pla|petg|abs|tpu|asa|nylon)\b/)?.[1]; const l = c.filamentos.filter((f) => (!baixo || f.baixo) && (!mat || norma(f.material).split(' ').includes(mat)))
    if (quantos && /\brolos?\b/.test(t)) { const q = l.reduce((s, f) => s + (f.fechados || 0), 0); return { tipo: 'falar', fala: `${n(q, 'rolo fechado', 'rolos fechados')}${mat ? ` de ${mat.toUpperCase()}` : ''}.`, ver: ['filamentos'] } }
    if (!quantos || !/ (de|do|da|tem) \w/.test(t) || mat) return fim(`${n(l.length, 'filamento', 'filamentos')}${mat ? ` de ${mat.toUpperCase()}` : ''}${baixo ? ' acabando' : ''}`, l.map((f) => `${f.material} ${f.cor}`), baixo ? 'Nenhum filamento acabando.' : 'Nenhum filamento cadastrado assim.', false, ['filamentos', baixo ? { mat: '!' } : undefined])
  }
  if (/\b(clientes?|compradores)\b/.test(t) && !/\bclientes? [a-z]{3,}/.test(t.replace(/clientes? (eu |que |tenho|tem|temos|cadastrad\w*|estao|existem|ja|na|no|do|da|por|com).*/, 'clientes'))) return fim(n(c.clientes.length, 'cliente', 'clientes'), c.clientes.map((x) => x.nome), 'Nenhum cliente cadastrado ainda.', false, ['clientes'])
  if (/\b(projetos?|pecas|produtos|catalogo|modelos)\b/.test(t)) return fim(n(c.projetos.length, 'projeto', 'projetos'), c.projetos.map((x) => x.nome), 'Nenhum projeto cadastrado ainda.', false, ['projetos'])
  if (/\b(impressoras|maquinas)\b/.test(t) && !/\b(imprimindo|status|situacao)\b/.test(t)) { const l = c.oficina?.impressoras || []; return fim(n(l.length, 'impressora', 'impressoras'), l.map((i) => `${i.nome}, ${{ imprimindo: 'imprimindo', pausada: 'em pausa', falhou: 'com falha', manutencao: 'em manutenção', terminou: 'terminou' }[i.estado] || 'livre'}`), 'Nenhuma impressora cadastrada.', true, ['impressoras']) }
  if (/\b(tickets?|mensagens|conversas|chamados)\b/.test(t)) { const l = (c.tickets || []).filter((x) => x.estado === 'aberto'); return fim(n(l.length, 'conversa esperando você', 'conversas esperando você'), l.map((x) => [x.assunto, x.nome && `de ${x.nome}`].filter(Boolean).join(', ')), 'Nenhuma mensagem esperando você.', true, ['tickets']) }
  if (/\b(ideias|roteiros)\b/.test(t) && tem('c_ideias')) { const l = (c.conteudos || []).filter((x) => (/roteiros/.test(t) ? x.estado === 'roteiro' : ['ideia', 'roteiro'].includes(x.estado))); return fim(/roteiros/.test(t) ? n(l.length, 'roteiro', 'roteiros') : n(l.length, 'ideia', 'ideias'), l.map((x) => x.titulo), 'Nada anotado ainda.', true, ['c_ideias']) }
  if (/\b(videos|producao)\b/.test(t) && tem('c_videos')) { const l = (c.conteudos || []).filter((x) => ['roteiro', 'gravar', 'editar', 'pronto'].includes(x.estado)); return fim(`${n(l.length, 'vídeo', 'vídeos')} em produção`, l.map((x) => `${x.titulo}, ${{ roteiro: 'em roteiro', gravar: 'para gravar', editar: 'para editar', pronto: 'pronto' }[x.estado]}`), 'Nenhum vídeo em produção.', true, ['c_videos']) }
  if (/\b(posts?|postagens|postar|agenda|cronograma|calendario|publicacoes)\b/.test(t) && tem('c_calendario')) { const l = (c.postagens || []).filter((p) => !p.feito && p.quando.slice(0, 10) >= c.hoje && (!/\bhoje\b/.test(t) || p.quando.slice(0, 10) === c.hoje)).sort((a, b) => a.quando.localeCompare(b.quando)); return fim(`${n(l.length, 'post agendado', 'posts agendados')}`, l.map((p) => `${p.titulo}, ${dia(p.quando, c.hoje)} ${hora(p.quando)}`), /\bhoje\b/.test(t) ? 'Nenhum post para hoje.' : 'Nenhum post agendado.', true, ['c_calendario']) }
  if (/\bperfis\b/.test(t) && tem('c_perfis')) return fim(n(c.perfis.length, 'perfil', 'perfis'), c.perfis.map((x) => x.nome), 'Nenhum perfil criado ainda.', false, ['c_perfis'])
  if (/\bavaliacoes\b/.test(t)) { const l = c.avaliacoes || []; const m = l.reduce((s, x) => s + (x.nota || 0), 0) / (l.length || 1); return { tipo: 'falar', fala: l.length ? `${n(l.length, 'avaliação', 'avaliações')}, média de ${m.toFixed(1).replace('.', ',')} estrelas.` : 'Nenhuma avaliação ainda.', ver: ['avaliacoes'] } }
  return null
}
