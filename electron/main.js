// App do Windows: abre a janela e mantém o servidor da empresa rodando para o iPhone.
import { app, BrowserWindow, Menu, Tray, dialog, ipcMain, nativeImage, session, shell } from 'electron'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { iniciarServidor } from '../server/index.js'
import { variaveis } from '../src/lib/tema.js'

const aqui = path.dirname(fileURLToPath(import.meta.url))
const recurso = (n) => path.join(aqui, '..', 'recursos', n)
let janela, bandeja, servidor, marca, saindo = false, avisouBandeja = false

// O programa já se chamou Camada. A pasta de dados e o identificador continuam os mesmos para nada se perder na troca de nome.
app.setPath('userData', process.env.CAMADA_DADOS ? path.resolve(process.env.CAMADA_DADOS) : path.join(app.getPath('appData'), 'Camada'))
app.setAppUserModelId('br.camada.gestao')
const pasta = () => path.join(app.getPath('userData'), 'dados')

async function ligarServidor() {
  // Se a porta estiver ocupada por outro programa, tenta as vizinhas.
  for (let porta = 4780; porta < 4790; porta++) {
    try { return await iniciarServidor({ pasta: pasta(), porta, aoMudarMarca: vestir }) } catch (e) { if (e.code !== 'EADDRINUSE') throw e }
  }
  throw new Error('As portas 4780 a 4789 já estão em uso neste PC.')
}

/** Cor da barra de cima da janela, a mesma do menu lateral. */
const barra = (m) => { const v = variaveis({ cor: m?.cor, fundo: m?.fundo }); return { color: v['--lado'], symbolColor: v['--lado-t'], height: 34 } }
/** Ícone escolhido em Ajustes, ou o original. Uma imagem que não abre volta para o original. */
function imagemIcone() { const i = marca?.icone ? nativeImage.createFromPath(servidor.foto(marca.icone)) : null; return i && !i.isEmpty() ? i : null }
function vestir(m) {
  marca = m; const meu = imagemIcone()
  janela?.setBackgroundColor(m.fundo); janela?.setTitleBarOverlay(barra(m)); janela?.setIcon(meu || nativeImage.createFromPath(recurso('icon.png'))); bandeja?.setImage(meu ? meu.resize({ width: 32, height: 32, quality: 'best' }) : nativeImage.createFromPath(recurso('bandeja.png')))
  // Os atalhos do Windows guardam o próprio ícone. Só mexe nos que abrem este programa.
  if (!app.isPackaged || process.env.CAMADA_DADOS) return
  const ico = path.join(app.getPath('userData'), `icone-${meu ? marca.icone.slice(0, 12).replace(/\W/g, '') : ''}.ico`)
  try {
    if (meu && !fs.existsSync(ico)) { const png = meu.resize({ width: 256, height: 256, quality: 'best' }).toPNG(); const c = Buffer.alloc(22); c.writeUInt16LE(1, 2); c.writeUInt16LE(1, 4); c.writeUInt16LE(1, 10); c.writeUInt16LE(32, 12); c.writeUInt32LE(png.length, 14); c.writeUInt32LE(22, 18); fs.writeFileSync(ico, Buffer.concat([c, png])) }
    for (const l of [path.join(app.getPath('desktop'), 'KuroLayer.lnk'), path.join(app.getPath('appData'), 'Microsoft/Windows/Start Menu/Programs/KuroLayer.lnk')]) {
      if (!fs.existsSync(l)) continue; const a = shell.readShortcutLink(l); const icon = meu ? ico : process.execPath
      if (a.target.toLowerCase() === process.execPath.toLowerCase() && (a.icon || process.execPath) !== icon) shell.writeShortcutLink(l, 'update', { target: a.target, icon, iconIndex: 0 })
    }
  } catch (e) { console.error('atalho', e.message) }
}

function mostrar() {
  if (!janela) return criarJanela()
  if (janela.isMinimized()) janela.restore()
  janela.show(); janela.focus()
}

function criarJanela(escondida) {
  const origem = `http://127.0.0.1:${servidor.porta}`
  janela = new BrowserWindow({
    width: 1380, height: 880, minWidth: 420, minHeight: 560, show: false, backgroundColor: marca?.fundo || '#0d0f12', autoHideMenuBar: true, title: 'KuroLayer', titleBarStyle: 'hidden', titleBarOverlay: barra(marca), icon: imagemIcone() || recurso('icon.png'),
    webPreferences: { preload: path.join(aqui, 'preload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
  })
  janela.loadURL(origem + '/')
  if (!escondida) janela.once('ready-to-show', () => janela.show())
  // A janela só mostra o próprio app. Links vão para o navegador da pessoa.
  janela.webContents.on('will-navigate', (e, url) => { if (new URL(url).origin !== origem) e.preventDefault() })
  janela.webContents.setWindowOpenHandler(({ url }) => {
    if (/^(https:\/\/|mailto:)/.test(url) || new URL(url).origin === `http://127.0.0.1:${servidor.portaSite}`) shell.openExternal(url)
    return { action: 'deny' }
  })
  janela.on('close', (e) => {
    if (saindo) return
    e.preventDefault(); janela.hide()
    if (!avisouBandeja) { avisouBandeja = true; bandeja.displayBalloon({ title: 'O KuroLayer continua aberto', content: 'Assim o iPhone segue conectado. Para fechar de vez, clique no ícone perto do relógio e escolha Sair.' }) }
  })
}

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', mostrar)
  app.on('before-quit', () => { saindo = true })
  app.on('window-all-closed', () => {})
  app.on('will-quit', (e) => { if (servidor) { e.preventDefault(); const s = servidor; servidor = null; s.parar().finally(() => app.quit()) } })

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: 'editMenu', label: 'Editar' }, { role: 'viewMenu', label: 'Exibir' }]))
    try { servidor = await ligarServidor() } catch (e) {
      dialog.showErrorBox('O KuroLayer não conseguiu abrir', `${e.message}\n\nSeus dados estão em:\n${pasta()}`)
      return app.exit(1)
    }
    const pode = new Set(['notifications', 'clipboard-sanitized-write'])
    // Microfone só para o Kuro, só na tela do próprio app, e nunca a câmera.
    const nosso = (u) => { try { return !!servidor && new URL(u).origin === `http://127.0.0.1:${servidor.porta}` } catch { return false } }
    session.defaultSession.setPermissionRequestHandler((_w, p, ok, d) => ok(pode.has(p) || (p === 'media' && nosso(d.requestingUrl) && d.mediaTypes?.length > 0 && d.mediaTypes.every((t) => t === 'audio'))))
    session.defaultSession.setPermissionCheckHandler((_w, p, origem, d) => pode.has(p) || (p === 'media' && nosso(origem) && d.mediaType !== 'video'))

    const iniciar = { path: process.execPath, args: ['--escondido'] }
    // Quem ligou "abrir com o Windows" no nome antigo continua com ele ligado.
    if (app.isPackaged && !process.env.CAMADA_DADOS && app.getLoginItemSettings().launchItems?.some((x) => /[\\/]Camada\.exe$/i.test(x.path))) app.setLoginItemSettings({ openAtLogin: true, ...iniciar })
    const doApp = (e) => servidor && new URL(e.senderFrame.url).origin === `http://127.0.0.1:${servidor.porta}`
    ipcMain.handle('iniciar-com-windows', (e, ligar) => {
      if (!doApp(e)) return false
      if (typeof ligar === 'boolean') app.setLoginItemSettings({ openAtLogin: ligar, ...iniciar })
      return app.getLoginItemSettings(iniciar).openAtLogin
    })
    // Fica ao lado do banco, na pasta deste usuário do Windows. Gravar na hora evita perder o login se o PC desligar de repente.
    const arqSessao = path.join(app.getPath('userData'), 'sessao.txt')
    ipcMain.handle('ler-sessao', (e) => { if (!doApp(e)) return null; try { return fs.readFileSync(arqSessao, 'utf8') } catch { return null } })
    ipcMain.handle('guardar-sessao', (e, v) => {
      if (!doApp(e)) return
      if (typeof v !== 'string') return fs.rmSync(arqSessao, { force: true })
      fs.writeFileSync(arqSessao + '.novo', v); fs.renameSync(arqSessao + '.novo', arqSessao)
    })
    ipcMain.handle('escolher-pasta', async (e) => { if (!doApp(e)) return null; const r = await dialog.showOpenDialog(janela, { properties: ['openDirectory'], title: 'Pasta que o KuroLayer acompanha' }); return r.filePaths[0] || null })
    // Abre o instalador oficial do Windows numa janela visível. Quem aceita os termos é a pessoa.
    ipcMain.handle('instalar-tunel', (e) => { if (doApp(e)) spawn('cmd.exe', ['/c', 'start', 'Instalar cloudflared', 'cmd', '/k', 'winget install --id Cloudflare.cloudflared -e --source winget'], { detached: true, stdio: 'ignore' }).unref() })
    ipcMain.handle('mostrar-janela', (e) => { if (doApp(e)) mostrar() })
    ipcMain.handle('abrir-copias', (e) => { if (doApp(e)) shell.openPath(path.join(pasta(), 'copias')) })

    bandeja = new Tray(nativeImage.createFromPath(recurso('bandeja.png')))
    bandeja.setToolTip('KuroLayer')
    bandeja.setContextMenu(Menu.buildFromTemplate([{ label: 'Abrir o KuroLayer', click: mostrar }, { type: 'separator' }, { label: 'Sair (desconecta o iPhone)', click: () => app.quit() }]))
    bandeja.on('click', mostrar)
    marca = servidor.marca(); criarJanela(process.argv.includes('--escondido')); vestir(marca)
    console.log('pronto', servidor.porta, os.hostname())
  })
}
