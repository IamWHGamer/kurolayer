const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('camadaPC', {
  nome: 'Windows',
  iniciarComWindows: (ligar) => ipcRenderer.invoke('iniciar-com-windows', ligar),
  lerSessao: () => ipcRenderer.invoke('ler-sessao'),
  guardarSessao: (v) => ipcRenderer.invoke('guardar-sessao', v),
  escolherPasta: () => ipcRenderer.invoke('escolher-pasta'),
  instalarTunel: () => ipcRenderer.invoke('instalar-tunel'),
  mostrar: () => ipcRenderer.invoke('mostrar-janela'),
  abrirCopias: () => ipcRenderer.invoke('abrir-copias'),
})
