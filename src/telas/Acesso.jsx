import { useEffect, useRef, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { abrirFoto, aparelho, confirmarDono, iphone, reduzir } from '../aparelho.js'
import { arrumarEndereco, chamar, guardarEnderecos, guardarToken, naoReconhecido, parear, procurar } from '../conexao.js'
import { Campo, aviso, useAcao, useForm } from '../ui.jsx'

export function Reservas({ codigos, pronto }) {
  const texto = codigos.join('\n')
  return <div className="reservas">
    <p>Se você perder o celular, estes códigos são o único jeito de entrar. Cada um funciona uma vez. Anote em papel ou guarde fora deste PC.</p>
    <pre>{texto}</pre>
    <div className="acoes"><button className="b" onClick={() => navigator.clipboard.writeText(texto).then(() => aviso('Códigos copiados'), () => aviso('Não consegui copiar. Anote à mão.', true))}>Copiar códigos</button><button className="b forte" onClick={pronto}>Já guardei</button></div>
  </div>
}

export function Comecar({ local, pronto }) {
  const [f, , c] = useForm({ empresa: '', nome: '', usuario: '', senha: '', repetir: '' })
  const [reservas, setR] = useState(null); const [rodar, ocupado] = useAcao()
  if (!local) return <div className="porta"><h1>Quase lá</h1><p>Primeiro crie a conta do dono no KuroLayer do PC. Depois volte aqui.</p><button className="b forte" onClick={pronto}>Já criei</button></div>
  if (reservas) return <div className="porta"><h1>Guarde seus códigos</h1><Reservas codigos={reservas} pronto={pronto} /></div>
  const enviar = (e) => {
    e.preventDefault()
    if (f.senha !== f.repetir) return aviso('As duas senhas estão diferentes.', true)
    rodar(async () => { const r = await chamar('POST', 'comecar', { ...f, aparelho }); await guardarToken(r.token); setR(r.reservas) })
  }
  return <div className="porta"><form onSubmit={enviar}>
    <h1>Vamos montar sua oficina</h1><p>Esta é a conta do dono. Só ela vê o dinheiro e cria outros usuários.</p>
    <Campo nome="Nome da empresa"><input required autoFocus {...c('empresa')} /></Campo>
    <Campo nome="Seu nome"><input required autoComplete="name" {...c('nome')} /></Campo>
    <Campo nome="Nome de usuário" dica="É o que você digita para entrar. Sem espaço nem acento."><input required autoCapitalize="none" autoComplete="username" {...c('usuario')} /></Campo>
    <Campo nome="Senha" dica="Pelo menos 8 caracteres."><input required type="password" minLength={8} autoComplete="new-password" {...c('senha')} /></Campo>
    <Campo nome="Repita a senha"><input required type="password" autoComplete="new-password" {...c('repetir')} /></Campo>
    <button className="b forte" disabled={ocupado}>Criar minha conta</button>
  </form></div>
}

export function Entrar({ pronto, voltar }) {
  const [f, , c] = useForm({ usuario: '', senha: '', codigo: '' })
  const [acesso, setA] = useState(null); const [rodar, ocupado] = useAcao()
  const senha = (e) => { e.preventDefault(); rodar(async () => setA(await chamar('POST', 'entrar', { usuario: f.usuario, senha: f.senha, aparelho }))) }
  const codigo = (e) => { e.preventDefault(); rodar(async () => { const r = await chamar('POST', 'entrar/codigo', { acesso: acesso.acesso, codigo: f.codigo }); await guardarToken(r.token); pronto() }) }
  if (acesso) return <div className="porta dentro"><form onSubmit={codigo}>
    <h1>Agora, o código do celular</h1>
    <p>{acesso.dono ? 'Abra o KuroLayer no seu iPhone: o código de 6 números aparece lá. Se ainda não conectou um iPhone, ele aparece no PC onde você já está.' : 'O código apareceu no celular do dono da empresa. Peça para ele, ou veja no seu iPhone se já tiver o app.'}</p>
    <Campo nome="Código" dica="Vale por 5 minutos. Sem o celular? Use um código reserva."><input required autoFocus className="codigo" autoComplete="one-time-code" maxLength={11} {...c('codigo')} /></Campo>
    <button className="b forte" disabled={ocupado}>Entrar com o código</button><button type="button" className="b" onClick={() => setA(null)}>Voltar</button>
  </form></div>
  return <div className="porta dentro"><form onSubmit={senha}>
    <h1>Entrar na conta</h1>
    <Campo nome="Usuário"><input required autoFocus autoCapitalize="none" autoComplete="username" {...c('usuario')} /></Campo>
    <Campo nome="Senha"><input required type="password" autoComplete="current-password" {...c('senha')} /></Campo>
    <button className="b forte" disabled={ocupado}>Pedir código de acesso</button><button type="button" className="b" onClick={voltar}>Ver a loja</button>
  </form></div>
}

/** Primeira tela do iPhone: aponta a câmera para o QR code do PC. */
export function Conectar({ pronto }) {
  const video = useRef(); const [lendo, setL] = useState(false); const [end, setE] = useState(''); const [rodar, ocupado] = useAcao()
  const usar = (link) => rodar(async () => { await parear(link); pronto() })
  const usarRef = useRef(usar); usarRef.current = usar
  useEffect(() => {
    if (!lendo) return
    let fluxo; let vivo = true; let t
    ;(async () => {
      try {
        const [{ default: jsQR }, f] = await Promise.all([import('jsqr'), navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })])
        fluxo = f; if (!vivo) return f.getTracks().forEach((x) => x.stop())
        video.current.srcObject = f; await video.current.play()
        const olhar = () => {
          if (!vivo) return
          const v = video.current
          if (v?.videoWidth) {
            const k = reduzir({ width: v.videoWidth, height: v.videoHeight }, 640, v); const d = k.getContext('2d').getImageData(0, 0, k.width, k.height)
            const q = jsQR(d.data, d.width, d.height)
            if (q?.data?.startsWith('camada:')) { setL(false); usarRef.current(q.data); return }
          }
          t = setTimeout(olhar, 200)
        }
        olhar()
      } catch { if (vivo) { setL(false); aviso('Não consegui abrir a câmera. Libere em Ajustes do iPhone ou use uma foto do QR code.', true) } }
    })()
    return () => { vivo = false; clearTimeout(t); fluxo?.getTracks().forEach((x) => x.stop()) }
  }, [lendo])
  const porFoto = (e) => { const a = e.target.files[0]; e.target.value = ''; if (a) rodar(async () => {
    const { default: jsQR } = await import('jsqr'); const k = reduzir(await abrirFoto(a), 1200); const d = k.getContext('2d').getImageData(0, 0, k.width, k.height); const q = jsQR(d.data, d.width, d.height)
    if (!q) throw new Error('Não achei um QR code nessa foto. Chegue mais perto e tente de novo.')
    await parear(q.data); pronto()
  }) }
  const manual = (e) => { e.preventDefault(); rodar(async () => {
    const x = arrumarEndereco(end)
    // Endereço de outro PC: a chave antiga não serve e não deve ir para ele.
    if (!(await procurar([x])) && naoReconhecido()) await guardarToken(null)
    if (!(await procurar([x]))) throw new Error('Ninguém respondeu nesse endereço. Confira se o KuroLayer está aberto no PC e se o iPhone está no mesmo Wi-Fi ou com o Tailscale ligado.')
    await guardarEnderecos([x]); pronto()
  }) }
  return <div className="porta"><h1>Conecte ao PC</h1><p>No KuroLayer do PC, abra Minha conta e toque em Conectar iPhone. Vai aparecer um QR code.</p>
    {lendo ? <video ref={video} playsInline muted className="mira" /> : null}
    <button className="b forte" disabled={ocupado} onClick={() => setL(!lendo)}>{lendo ? 'Parar câmera' : 'Ler QR code'}</button>
    <label className="b">Usar foto do QR code<input type="file" accept="image/*" hidden onChange={porFoto} /></label>
    <form onSubmit={manual} className="ou"><Campo nome="Ou digite o endereço do PC"><input value={end} onChange={(e) => setE(e.target.value)} placeholder="192.168.0.10" autoCapitalize="none" inputMode="url" required /></Campo><button className="b" disabled={ocupado}>Conectar</button></form>
  </div>
}

/** Aparece no celular quando alguém tenta entrar. O número só abre com Face ID ou a senha do iPhone. */
export function Codigos({ acessos }) {
  const [vistos, setV] = useState({}); const [rodar, ocupado] = useAcao()
  if (!acessos.length) return null
  const ver = (a) => rodar(async () => {
    if (!(await confirmarDono(`Mostrar o código de ${a.nome}`))) throw new Error('Confirme com o Face ID ou a senha do iPhone para ver o código.')
    const { codigo } = await chamar('POST', `acessos/${a.id}/ver`); setV((v) => ({ ...v, [a.id]: codigo }))
  })
  return <aside className="codigos" aria-live="polite">{acessos.map((a) => <article key={a.id}>
    <ShieldCheck size={22} /><div><strong>{a.nome} quer entrar</strong><p>{a.aparelho}. Se você não reconhece, bloqueie.</p>
      {vistos[a.id] && <output>{vistos[a.id].slice(0, 3)} {vistos[a.id].slice(3)}</output>}
      <div className="acoes">{!vistos[a.id] && <button className="b forte" disabled={ocupado} onClick={() => ver(a)}>Ver código{iphone ? ' com Face ID' : ''}</button>}
        <button className="b" disabled={ocupado} onClick={() => rodar(() => chamar('POST', `acessos/${a.id}/negar`), 'Acesso bloqueado')}>Bloquear</button></div></div>
  </article>)}</aside>
}
