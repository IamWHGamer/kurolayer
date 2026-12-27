// O que a área Criador de Conteúdo sabe: plataformas, horários, formatos e datas.
export const PLATAFORMAS = {
  youtube: { nome: 'YouTube', formatos: ['curto', 'longo', 'live'], enviar: 'https://studio.youtube.com', dados: 'https://studio.youtube.com' },
  tiktok: { nome: 'TikTok', formatos: ['curto', 'live', 'foto'], enviar: 'https://www.tiktok.com/tiktokstudio/upload', dados: 'https://www.tiktok.com/tiktokstudio/analytics' },
  instagram: { nome: 'Instagram', formatos: ['curto', 'foto', 'live'], enviar: 'https://www.instagram.com', dados: 'https://www.instagram.com/accounts/insights/' },
  twitch: { nome: 'Twitch', formatos: ['live', 'curto'], enviar: 'https://dashboard.twitch.tv', dados: 'https://dashboard.twitch.tv' },
  outra: { nome: 'Outra', formatos: ['curto', 'longo', 'live', 'foto'] },
}
export const FORMATOS = { curto: 'Vídeo curto', longo: 'Vídeo longo', live: 'Live', foto: 'Foto ou carrossel' }
export const ESTADOS_C = { ideia: 'Ideia', roteiro: 'Roteiro', gravar: 'Gravar', editar: 'Editar', pronto: 'Pronto', postado: 'Postado' }
/** Onde cada vídeo está. O número só vale durante a edição, que é quando faz diferença. */
export const FASES = { ideia: ['Ideia', 'ambar'], roteiro: ['Em roteiro', 'azul'], gravar: ['Aguardando gravação', 'ambar'], editar: ['Edição', 'azul'], pronto: ['Pronto para postar', 'verde'], postado: ['Postado', 'verde'] }
export const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

/** Três melhores horas de cada dia, na ordem. 0 é domingo. `dias` vai do melhor para o pior, quando o estudo diz. */
export const HORARIOS = {
  tiktok: { horas: [[9, 13, 12], [13, 11, 8], [6, 22, 7], [22, 6, 21], [13, 22, 6], [18, 22, 20], [17, 16, 15]], bons: [6, 1, 0], ruins: [3], fonte: 'Buffer, 7,1 milhões de posts', link: 'https://buffer.com/resources/best-time-to-post-on-tiktok/' },
  instagram: { horas: [[21, 22, 20], [19, 18, 20], [19, 15, 17], [12, 18, 8], [9, 8, 7], [22, 21, 6], [21, 22, 20]], bons: [3, 4, 2], ruins: [5, 6], fonte: 'Buffer, 9,6 milhões de posts', link: 'https://buffer.com/resources/when-is-the-best-time-to-post-on-instagram/' },
  'youtube-curto': { horas: [[19, 20, 17], [20, 17, 18], [20, 21, 19], [19, 20, 21], [19, 20, 21], [16, 18, 19], [19, 11, 18]], bons: [5, 6, 4], ruins: [2, 1], fonte: 'Buffer, 1,8 milhão de vídeos', link: 'https://buffer.com/resources/best-time-to-post-on-youtube/' },
  'youtube-longo': { horas: [[10, 9, 12], [9, 22, 7], [9, 11, 8], [7, 15, 17], [17, 18, 7], [12, 11, 15], [12, 10, 15]], bons: [0, 2, 1], ruins: [4, 3], fonte: 'Buffer, 1,8 milhão de vídeos', link: 'https://buffer.com/resources/best-time-to-post-on-youtube/' },
  live: { horas: [[15, 19, 14], [19, 20, 18], [19, 20, 18], [19, 20, 18], [19, 20, 18], [19, 20, 21], [15, 19, 14]], bons: [], ruins: [], fonte: 'blogs para streamers, sem estudo grande', link: 'https://stream-rise.com/pt-br/blog/best-time-to-stream-on-twitch', fraca: true },
}
export const tabelaDe = (plataforma, formato) => (formato === 'live' || plataforma === 'twitch' ? HORARIOS.live : plataforma === 'youtube' ? HORARIOS[`youtube-${formato === 'longo' ? 'longo' : 'curto'}`] : HORARIOS[plataforma] || null)

const mediana = (l) => { const o = [...l].sort((a, b) => a - b); const m = o.length >> 1; return o.length ? (o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2) : 0 }
export const MINIMO = 10
const faixa = (h) => Math.floor(h / 3)

/**
 * O que os seus próprios vídeos mostram. Cada um é comparado com o vídeo do meio da mesma conta e formato,
 * e poucos vídeos puxam pouco: assim um único viral não vira regra.
 */
export function meusResultados(postagens, agora = new Date()) {
  const l = postagens.filter((p) => p.feito && p.views > 0 && agora - new Date(p.quando) > 2 * 864e5); const meio = mediana(l.map((p) => p.views)) || 1
  const dia = Array.from({ length: 7 }, () => ({ s: 0, n: 0 })); const hora = Array.from({ length: 8 }, () => ({ s: 0, n: 0 }))
  for (const p of l) { const q = new Date(p.quando); const v = Math.min(4, p.views / meio); const d = dia[q.getDay()]; const h = hora[faixa(q.getHours())]; d.s += v; d.n++; h.s += v; h.n++ }
  const nota = (x) => (x.s + 3) / (x.n + 3)
  return { total: l.length, basta: l.length >= MINIMO, dia: dia.map((x) => ({ n: x.n, nota: nota(x) })), hora: hora.map((x) => ({ n: x.n, nota: nota(x) })), meio }
}

/** Notas de 0 em diante para cada hora da semana, juntando o estudo com os seus resultados. */
export function notas(plataforma, formato, meus) {
  const t = tabelaDe(plataforma, formato)
  return Array.from({ length: 7 }, (_, d) => Array.from({ length: 24 }, (_, h) => {
    let n = 0.5
    if (t) { const i = t.horas[d].indexOf(h); n = i >= 0 ? 1.3 - i * 0.1 : t.horas[d].some((x) => Math.abs(x - h) === 1) ? 0.85 : 0.5; if (t.bons.includes(d)) n *= 1.12 - t.bons.indexOf(d) * 0.03; if (t.ruins.includes(d)) n *= 0.88 }
    else if (!meus?.basta) return 0
    if (meus?.basta) n *= meus.dia[d].nota * meus.hora[faixa(h)].nota
    return n
  }))
}
const dois = (n) => String(n).padStart(2, '0')
export const localISO = (d) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}T${dois(d.getHours())}:${dois(d.getMinutes())}`

/** Os melhores horários livres dos próximos 7 dias, no máximo um por dia. */
export function proximos({ plataforma, formato, postagens, quantos = 3, agora = new Date() }) {
  const doFormato = postagens.filter((p) => p.formato === formato); const g = notas(plataforma, formato, meusResultados(doFormato, agora)); const ocupados = new Set(postagens.filter((p) => !p.feito).map((p) => p.quando.slice(0, 10))); const l = []
  for (let i = 0; i < 7; i++) {
    const d = new Date(agora); d.setDate(d.getDate() + i); if (ocupados.has(localISO(d).slice(0, 10))) continue
    let m = null
    for (let h = 0; h < 24; h++) { const q = new Date(d); q.setHours(h, 0, 0, 0); if (q - agora < 36e5) continue; const n = g[d.getDay()][h]; if (n > 0 && (!m || n > m.nota)) m = { quando: localISO(q), nota: n } }
    if (m) l.push(m)
  }
  return l.sort((a, b) => b.nota - a.nota).slice(0, quantos).sort((a, b) => a.quando.localeCompare(b.quando))
}

// ---------- datas ----------
function pascoa(a) { const b = a % 19; const c = Math.floor(a / 100); const d = a % 100; const e = c >> 2; const f = c % 4; const g = Math.floor((c + 8) / 25); const h = Math.floor((c - g + 1) / 3); const i = (19 * b + c - e - h + 15) % 30; const k = (32 + 2 * f + 2 * (d >> 2) - i - (d % 4)) % 7; const l = Math.floor((b + 11 * i + 22 * k) / 451); const m = i + k - 7 * l + 114; return new Date(a, Math.floor(m / 31) - 1, (m % 31) + 1) }
const enesimo = (a, mes, dia, n) => { const d = new Date(a, mes, 1); d.setDate(1 + ((dia - d.getDay() + 7) % 7) + (n - 1) * 7); return d }
const soma = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }
export function datasProximas(agora = new Date(), dias = 75) {
  const zero = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate())
  return [zero.getFullYear(), zero.getFullYear() + 1].flatMap((a) => { const p = pascoa(a); return [
    ['Ano-Novo', new Date(a, 0, 1), 'metas e calendário do ano'], ['Volta às aulas', new Date(a, 1, 1), 'porta-lápis, chaveiros e organizadores'], ['Carnaval', soma(p, -47), 'máscaras e adereços'], ['Dia do Consumidor', new Date(a, 2, 15), 'promoção e bastidores'],
    ['Páscoa', p, 'coelhos, ovos e forminhas'], ['Dia do Star Wars', new Date(a, 4, 4), 'réplicas feitas por fãs'], ['Dia das Mães', enesimo(a, 4, 0, 2), 'presentes com nome gravado'], ['Dia do Orgulho Nerd', new Date(a, 4, 25), 'itens de coleção'],
    ['Dia dos Namorados', new Date(a, 5, 12), 'presentes para casal'], ['São João', new Date(a, 5, 24), 'enfeites de festa junina'], ['Dia do Amigo', new Date(a, 6, 20), 'chaveiros em dupla'], ['Dia dos Pais', enesimo(a, 7, 0, 2), 'suportes e ferramentas'],
    ['Dia do Gamer', new Date(a, 7, 29), 'suportes de controle e headset'], ['Dia das Crianças', new Date(a, 9, 12), 'brinquedos articulados'], ['Dia das Bruxas', new Date(a, 9, 31), 'decoração que brilha no escuro'], ['Black Friday', soma(enesimo(a, 10, 4, 4), 1), 'contagem regressiva e oferta'], ['Natal', new Date(a, 11, 25), 'enfeites, presépio e presente personalizado'],
  ].map(([nome, d, ideia]) => ({ nome, ideia, dia: localISO(d).slice(0, 10), faltam: Math.round((d - zero) / 864e5) })) }).filter((x) => x.faltam >= 0 && x.faltam <= dias).sort((a, b) => a.faltam - b.faltam)
}

// ---------- ideias ----------
// {peca}, {fio}, {tema}, {data} e {alta} são trocados por coisas suas.
const F = (nome, formato, titulo, gancho, roteiro, motivo) => ({ nome, formato, titulo, gancho, roteiro, motivo })
export const MODELOS = {
  empresa: [
    F('Do nada ao pronto', 'curto', '{peca}: do zero ao pronto em 20 segundos', 'Mostre a peça pronta por 1 segundo e corte para a mesa vazia.', ['Peça pronta na mão', 'Mesa vazia e primeira camada', 'Timelapse acelerando', 'Peça soltando da mesa', 'Peça no lugar onde vai ser usada'], 'O final aparece no começo, então quem assiste fica para ver como chegou lá.'),
    F('Tirando os suportes', 'curto', 'O som de tirar os suportes de {peca}', 'Comece já com o primeiro estalo, sem fala.', ['Close no suporte', 'Tira pedaço por pedaço, som alto', 'Peça limpa girando na luz'], 'Vídeo de som e acabamento prende até o fim sem precisar de legenda.'),
    F('Troca de cor', 'curto', 'O que acontece quando a cor muda no meio de {peca}', 'Aponte para a linha exata onde a cor vai trocar.', ['Camada antes da troca', 'Purga e troca do fio', 'Camadas novas subindo', 'Peça inteira com as cores'], 'Cor mudando dá um motivo para esperar a próxima camada.'),
    F('Rolo multicolorido', 'curto', 'Imprimi {peca} com {fio} e olha as cores', 'Mostre só o rolo e pergunte como a peça vai ficar.', ['Rolo de frente', 'Pausa: peça o palpite', 'Timelapse', 'Peça girando devagar'], 'Palpite gera comentário, e o resultado muda a cada impressão.'),
    F('Quanto custa de verdade', 'curto', 'Quanto custa fazer {peca}?', 'Diga um preço errado e risque na tela.', ['Peça na mão', 'Gramas de filamento', 'Horas e energia', 'Seu tempo', 'Preço de venda e por quê'], 'Transparência ajuda quem acha caro a entender o preço. A Calculadora já tem esses números.'),
    F('Embalando um pedido', 'curto', 'Embala comigo o pedido de {peca}', 'Mostre a etiqueta, sem nome nem endereço do cliente.', ['Conferindo a peça', 'Proteção e caixa', 'Brinde ou bilhete', 'Caixa fechada'], 'Mostra que a loja existe e entrega. Cubra os dados do cliente.'),
    F('Deu errado', 'curto', 'Perdi {peca} depois de horas imprimindo', 'Abra com o espaguete na mesa.', ['A falha', 'O que causou', 'O que mudei', 'A segunda tentativa'], 'Erro com solução ensina e passa confiança.'),
    F('Teste de força', 'curto', '{peca} aguenta quanto peso?', 'Mostre a peça ao lado do peso e pergunte se quebra.', ['Palpite', 'Primeiro peso', 'Vai aumentando', 'Limite ou quebra'], 'A dúvida segura até o último segundo.'),
    F('Cliente pediu', 'curto', 'Um cliente me pediu isto: {peca}', 'Leia o pedido na tela, sem mostrar quem pediu.', ['O pedido', 'O desenho', 'Imprimindo', 'Entrega'], 'Cada pedido vira episódio, e quem assiste imagina o próprio pedido.'),
    F('Três usos', 'foto', '3 jeitos de usar {peca}', 'Primeira imagem com o uso mais inesperado.', ['Uso inesperado', 'Uso do dia a dia', 'Uso para presente', 'Como pedir'], 'Carrossel é fácil de salvar e mandar para alguém.'),
    F('Data chegando', 'curto', 'O que estou imprimindo para {data}', 'Fale quantos dias faltam.', ['Mesa cheia de peças', 'A mais pedida', 'Prazo para encomendar'], 'Tem prazo, então dá motivo para pedir agora.'),
    F('Entrou em alta', 'curto', 'Imprimi algo sobre {alta}', 'Mostre a peça antes de explicar.', ['Peça pronta', 'De onde veio a ideia', 'Timelapse', 'Pergunta para os comentários'], 'Aproveita um assunto que as pessoas já estão procurando. Veja se combina com a marca antes.'),
    F('Guia completo', 'longo', 'Tudo o que aprendi imprimindo {peca}', 'Mostre três versões lado a lado, da pior para a melhor.', ['As três versões', 'Escolha do material', 'Ajustes que mudaram o resultado', 'Erros', 'Custo final', 'Onde pedir'], 'Vídeo longo responde quem procura no YouTube e continua sendo achado depois.'),
    F('Oficina ao vivo', 'live', 'Imprimindo pedidos ao vivo: {peca}', 'Comece com a impressora já rodando.', ['O que vai sair hoje', 'Perguntas sobre impressão', 'Votação da próxima cor', 'Peça saindo da mesa'], 'A impressão demora, e a live usa esse tempo para conversar.'),
  ],
  pessoal: [
    F('Primeira vez', 'curto', 'Testei {tema} pela primeira vez', 'Comece no momento mais estranho.', ['Reação', 'O que eu esperava', 'O que aconteceu', 'Nota final'], 'Curiosidade de quem também nunca tentou.'),
    F('Três erros', 'curto', '3 erros que todo mundo comete em {tema}', 'Mostre o erro número um acontecendo.', ['Erro 1 e conserto', 'Erro 2 e conserto', 'Erro 3, o que mais custa'], 'Lista curta mantém a pessoa esperando o último.'),
    F('Desafio com regra', 'longo', 'Só vale uma regra: {tema} por 24 horas', 'Diga a regra e o que acontece se perder.', ['Regra e castigo', 'Começo confiante', 'A primeira crise', 'A virada', 'Resultado'], 'Regra simples e risco claro seguram um vídeo longo.'),
    F('Opinião contra a maré', 'curto', 'Ninguém fala isto sobre {tema}', 'Diga a opinião inteira na primeira frase.', ['A opinião', 'O exemplo', 'O outro lado', 'Pergunta'], 'Quem discorda comenta. Defenda só o que você acredita mesmo.'),
    F('Entrou em alta', 'curto', 'O que está rolando com {alta}', 'Explique em uma frase.', ['O que é', 'Por que apareceu', 'O que eu acho'], 'Assunto que já está sendo procurado. Confira a informação antes.'),
    F('Antes e depois', 'curto', '30 dias de {tema}: o que mudou', 'Mostre o depois por um segundo.', ['Depois', 'Dia 1', 'Dia 10', 'Dia 30', 'Valeu?'], 'O resultado aparece primeiro e o caminho vira a história.'),
    F('Pergunta do comentário', 'curto', 'Vocês perguntaram sobre {tema}', 'Mostre o comentário na tela.', ['Pergunta', 'Resposta direta', 'Exemplo', 'Peça a próxima pergunta'], 'Responder rende assunto e faz mais gente comentar.'),
    F('Bastidores', 'curto', 'Como eu gravo um vídeo sobre {tema}', 'Mostre a bagunça atrás da câmera.', ['Cenário real', 'Equipamento', 'O que deu errado', 'Resultado'], 'Aproxima quem já acompanha você.'),
    F('Do zero', 'longo', '{tema} do zero: o que eu queria ter sabido antes', 'Prometa uma resposta concreta.', ['Onde quase todo mundo trava', 'Primeiro passo', 'Segundo passo', 'O que ignorar', 'Próximo vídeo'], 'Quem começa procura no YouTube, e esse vídeo continua sendo achado.'),
    F('Live com meta', 'live', '{tema} ao vivo até bater a meta', 'Deixe a meta escrita na tela o tempo todo.', ['A meta', 'Votações do chat', 'Marcos no meio', 'Final combinado'], 'Quem chega no meio entende na hora o que está acontecendo.'),
    F('Corte da live', 'curto', 'O melhor momento da live de {tema}', 'Comece dois segundos antes do auge.', ['O auge', 'Contexto em uma frase', 'Reação', 'Quando é a próxima'], 'Um conteúdo que já existe vira vários posts.'),
  ],
}

/** Sorteio repetível: a mesma semente dá as mesmas ideias, e "Outras ideias" troca a semente. */
export function ideias({ uso = 'empresa', pecas = [], fios = [], temas = [], altas = [], semente = 1, quantas = 6, formato = '', agora = new Date() }) {
  let s = (semente * 2654435761) >>> 0 || 1; const sorte = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 }
  const um = (l) => l[Math.floor(sorte() * l.length)]; const data = datasProximas(agora, 45).filter((d) => d.faltam >= 7)[0]
  const usa = (m, k) => [m.titulo, m.gancho].some((t) => t.includes(`{${k}}`))
  const l = MODELOS[uso].filter((m) => (!formato || m.formato === formato) && (!usa(m, 'fio') || fios.length) && (!usa(m, 'alta') || altas.length) && (!usa(m, 'data') || data)).map((m) => [sorte(), m]).sort((a, b) => a[0] - b[0]).slice(0, quantas)
  return l.map(([, m]) => {
    const p = um(pecas); const v = { peca: p?.nome || 'uma peça nova', fio: um(fios), tema: um(temas) || 'seu assunto', alta: um(altas), data: data?.nome }; const por = (t) => t.replace(/\{(\w+)\}/g, (_, k) => v[k])
    return { modelo: m.nome, formato: m.formato, titulo: por(m.titulo), gancho: por(m.gancho), roteiro: m.roteiro.map((x, i) => `${i + 1}. ${por(x)}`).join('\n'), motivo: m.motivo, uso, projeto_id: usa(m, 'peca') ? p?.id || null : null }
  })
}

export const DICAS = {
  youtube: [['Horário pesa pouco no longo prazo', 'O YouTube diz que a hora de publicar não costuma mudar o desempenho de um vídeo com o tempo. Use os horários para dar um bom começo, não como regra.', 'https://support.google.com/youtube/answer/16533387'], ['Qualidade antes de quantidade', 'A orientação deles é manter qualidade constante em vez de postar muito.', 'https://support.google.com/youtube/answer/16533387'], ['Curto à noite, longo de manhã', 'No estudo da Buffer, os dois formatos têm picos quase opostos.', 'https://buffer.com/resources/best-time-to-post-on-youtube/']],
  tiktok: [['O começo decide', 'A Buffer aponta que a reação na primeira hora ajuda o alcance. Poste quando puder responder comentários.', 'https://buffer.com/resources/best-time-to-post-on-tiktok/'], ['Sábado é o melhor dia', 'Depois vêm segunda e domingo. Quarta foi o pior. Outros estudos discordam, então compare com os seus.', 'https://buffer.com/resources/best-time-to-post-on-tiktok/']],
  instagram: [['Faça algo que alguém mande para um amigo', 'Nos Reels, o Instagram tenta prever se a pessoa vai repassar, assistir até o fim e curtir.', 'https://about.instagram.com/blog/announcements/instagram-ranking-explained'], ['Meio da semana', 'Quarta, quinta e terça foram melhor. Sexta e sábado, pior.', 'https://buffer.com/resources/when-is-the-best-time-to-post-on-instagram/']],
  twitch: [['Dias fixos', 'Escolha poucos dias e mantenha por algumas semanas. Aqui a fonte são blogs de streamers, não um estudo.', 'https://streamhub.world/pt/streamer-blog/strategy/1343-stream-schedule-optimization-finding-your-best-times-and-consistency/'], ['Fuja um pouco do pico', 'Às 20h tem mais público, mas também mais gente ao vivo. Canal pequeno pode aparecer mais começando antes.', 'https://stream-rise.com/pt-br/blog/best-time-to-stream-on-twitch']],
}
