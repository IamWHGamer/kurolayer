import { useEffect, useState } from 'react'
import { pc } from '../aparelho.js'
import { LETRAS, experimentar, restaurar } from '../aparencia.js'
import { chamar, useDados } from '../conexao.js'
import { TIPOS_PIX, adivinharTipo, chavePix, pixCopiaCola } from '../lib/pix.js'
import { PALETAS } from '../lib/tema.js'
import { Cabeca } from '../bento.jsx'
import { Campo, Chave, Dinheiro, Espera, Filtros, Foto, perguntar, useAcao, useForm } from '../ui.jsx'

function Aparencia({ f, mudar }) {
  const atual = Object.entries(PALETAS).find(([, [, c, b]]) => c === f.cor && b === f.cor_fundo)?.[0]
  return <><section><h2>Cores</h2>
    <div className="paletas">{Object.entries(PALETAS).map(([k, [nome, c, b]]) => <button type="button" key={k} aria-pressed={k === atual} onClick={() => mudar({ cor: c, cor_fundo: b })}><i style={{ background: b }}><b style={{ background: c }} /></i>{nome}</button>)}</div>
    <div className="grade"><Campo nome="Cor da marca"><input type="color" value={f.cor} onChange={(e) => mudar({ cor: e.target.value })} /></Campo><Campo nome="Cor do fundo"><input type="color" value={f.cor_fundo} onChange={(e) => mudar({ cor_fundo: e.target.value })} /></Campo></div></section>
    <section><h2>Letra dos títulos</h2><div className="letras">{Object.entries(LETRAS).map(([k, [nome]]) => <button type="button" key={k} aria-pressed={f.letra === k} onClick={() => mudar({ letra: k })}>{nome}</button>)}</div></section>
    <section className="grade"><div className="campo"><span>Logo</span><Foto logo foto={f.logo} mudar={(v) => mudar({ logo: v })} vazio="Escolher logo" />{f.logo && <button type="button" className="liga" onClick={() => mudar({ logo: '' })}>Tirar logo</button>}</div>
      <div className="campo"><span>Ícone do programa no PC</span><Foto logo foto={f.icone} mudar={(v) => mudar({ icone: v })} vazio="Escolher ícone" />{f.icone && <button type="button" className="liga" onClick={() => mudar({ icone: '' })}>Voltar ao ícone original</button>}<small>No iPhone, o ícone é definido quando o app é montado.</small></div></section></>
}

function Cartao({ inicial }) {
  const [s, setS] = useState(inicial); const [token, setT] = useState(''); const [rodar, ocupado] = useAcao()
  if (s.ligado) return <section><h2>Cartão pelo Mercado Pago</h2><p>Ligado na conta {s.conta}. O botão aparece para o cliente depois que você aprova o pedido.</p><button type="button" className="b neg" disabled={ocupado} onClick={async () => (await perguntar('Desligar o cartão?', 'Os clientes voltam a ver só o Pix. Pagamentos já registrados continuam.', 'Desligar', true)) && rodar(async () => setS(await chamar('DELETE', 'cartao')), 'Cartão desligado')}>Desligar cartão</button></section>
  return <section><h2>Cartão pelo Mercado Pago</h2>
    <ol className="passo-a-passo"><li>Entre no <a href="https://www.mercadopago.com.br/developers/panel/app" target="_blank" rel="noreferrer">painel do Mercado Pago</a> com a sua conta.</li><li>Crie uma aplicação e escolha Checkout Pro.</li><li>Em Credenciais de produção, copie o Access Token e cole aqui.</li></ol>
    <Campo nome="Access Token" dica="Fica guardado só neste PC. Não mande para ninguém."><input type="password" autoComplete="off" value={token} onChange={(e) => setT(e.target.value)} /></Campo>
    <button type="button" className="b" disabled={ocupado || !token.trim()} onClick={() => rodar(async () => { setS(await chamar('POST', 'cartao', { token })); setT('') }, 'Cartão ligado')}>Ligar cartão</button></section>
}
function Pagamentos({ f, mudar, c, a }) {
  const tipo = f.pix_tipo || adivinharTipo(f.pix); const pronto = pixCopiaCola({ chave: f.pix, tipo, nome: f.pix_nome || f.empresa, cidade: f.pix_cidade, valor: 100 })
  return <><section><h2>Pix</h2><div className="grade">
    <Campo nome="Chave Pix" dica={f.pix && !chavePix(f.pix, tipo) ? 'Essa chave não confere com o tipo.' : null}><input {...c('pix')} onChange={(e) => mudar({ pix: e.target.value, pix_tipo: adivinharTipo(e.target.value) })} /></Campo>
    <Campo nome="Tipo da chave"><select value={tipo} onChange={(e) => mudar({ pix_tipo: e.target.value })}><option value="">Escolha</option>{Object.entries(TIPOS_PIX).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Campo>
    <Campo nome="Nome de quem recebe"><input maxLength={25} placeholder={f.empresa} {...c('pix_nome')} /></Campo><Campo nome="Cidade"><input maxLength={15} {...c('pix_cidade')} /></Campo></div>
    <p className={pronto ? 'pos' : 'nota'} role="status">{pronto ? 'O QR code vai aparecer em cada pedido aprovado, já com o valor.' : 'Falta preencher chave, tipo e cidade para gerar o QR code.'}</p></section><Cartao inicial={a.cartao} /></>
}
import { KuroAjustes } from './Kuro.jsx'

const ABAS = [['empresa', 'Empresa'], ['aparencia', 'Aparência'], ['pagamentos', 'Pagamentos'], ['custos', 'Custos'], ['aparelho', 'Rede e PC'], ['kuro', 'Kuro']]
function Form({ a, tela, recarregar }) {
  const [f, mudar, c] = useForm(a); const [rodar, ocupado] = useAcao(); const [aba, setAba] = useState(tela.aba || 'empresa'); const [inicio, setI] = useState(null); const mudou = JSON.stringify(f) !== JSON.stringify(a)
  useEffect(() => { window.camadaPC?.iniciarComWindows().then(setI) }, [])
  useEffect(() => { experimentar({ cor: f.cor, fundo: f.cor_fundo, letra: f.letra }) }, [f.cor, f.cor_fundo, f.letra]); useEffect(() => restaurar, [])
  return <form id="ajustes" className="estreito ajustes" onSubmit={(e) => { e.preventDefault(); rodar(async () => { await chamar('PUT', 'ajustes', f); await recarregar() }, 'Configurações salvas') }}>
    <Cabeca titulo="Configurações"><button form="ajustes" className="b forte" disabled={ocupado || !mudou}>Salvar</button></Cabeca>
    <div className="abas"><Filtros rotulo="Parte das configurações" valor={aba} mudar={setAba} opcoes={ABAS} /></div>
    {aba === 'empresa' && <section className="grade"><Campo nome="Nome"><input required {...c('empresa')} /></Campo><Campo nome="Frase da loja"><input {...c('frase')} /></Campo><Campo nome="WhatsApp"><input inputMode="tel" placeholder="(11) 90000-0000" {...c('whatsapp')} /></Campo><Campo nome="E-mail"><input type="email" {...c('email')} /></Campo><Campo nome="Instagram"><input placeholder="@suaempresa" {...c('instagram')} /></Campo><Campo nome="TikTok"><input placeholder="@suaempresa" {...c('tiktok')} /></Campo><Campo nome="YouTube"><input placeholder="@suaempresa" {...c('youtube')} /></Campo><Campo nome="Horário"><input placeholder="Segunda a sexta, 9h às 18h" {...c('horario')} /></Campo><Campo nome="Endereço"><input {...c('endereco')} /></Campo><Campo nome="CNPJ ou CPF" dica="Só aparece nos PDFs."><input {...c('documento')} /></Campo></section>}
    {aba === 'aparencia' && <Aparencia f={f} mudar={mudar} />}
    {aba === 'pagamentos' && <Pagamentos {...{ f, mudar, c, a }} />}
    {aba === 'custos' && <section className="grade"><Campo nome="Preço do kWh" dica="Começa com um exemplo. Veja na sua conta de luz."><Dinheiro valor={f.kwh} mudar={(v) => mudar({ kwh: v })} /></Campo><Campo nome="Desgaste por hora" dica="Bico, correia, manutenção."><Dinheiro valor={f.desgaste_hora} mudar={(v) => mudar({ desgaste_hora: v })} /></Campo><Campo nome="Consumo padrão (watts)" dica="Usado quando o pedido não tem impressora."><input type="number" min="0" {...c('watts')} /></Campo><Campo nome="Margem sobre o custo (%)" dica="100% dobra o custo no preço sugerido."><input type="number" min="0" {...c('margem')} /></Campo><Campo nome="Quanto vale sua hora" dica="Entra no preço sugerido, não no custo."><Dinheiro valor={f.mao_obra_hora} mudar={(v) => mudar({ mao_obra_hora: v })} /></Campo><Campo nome="Reserva para falhas (%)" dica="Soma no preço sugerido."><input type="number" min="0" max="100" {...c('falha_pct')} /></Campo></section>}
    {aba === 'kuro' && <KuroAjustes />}
    {aba === 'aparelho' && <><section><h2>Loja na sua rede</h2><Chave ligada={f.site_ativo} mudar={(v) => mudar({ site_ativo: v })}>Deixar abrir a loja no navegador</Chave><p className="nota">{f.site_ativo ? `Depois de salvar, quem estiver no seu Wi-Fi abre em ${a.enderecos[0] || 'um endereço do PC'}. Para o público, use Meu site.` : 'Desligado, só os apps acessam.'}</p></section>
      {pc && <section><h2>Este PC</h2>{inicio != null && <Chave ligada={inicio} mudar={(v) => window.camadaPC.iniciarComWindows(v).then(setI)}>Abrir o KuroLayer junto com o Windows</Chave>}<p className="nota">O iPhone precisa do KuroLayer aberto no PC. Fechar a janela deixa ele rodando perto do relógio.</p><button type="button" className="b" onClick={() => window.camadaPC.abrirCopias()}>Abrir cópias de segurança</button></section>}</>}
  </form>
}
export function Ajustes({ tela, recarregar: abrirDeNovo }) {
  const { dados, erro, recarregar } = useDados('ajustes')
  return dados ? <Form key={JSON.stringify(dados)} a={dados} tela={tela} recarregar={abrirDeNovo} /> : <Espera erro={erro} recarregar={recarregar} />
}
