// Roda só o servidor, sem janela. Útil para desenvolvimento: node server/avulso.js <pasta-de-dados> <porta> <porta-do-site>
import path from 'node:path'
import { iniciarServidor } from './index.js'

const s = await iniciarServidor({ pasta: path.resolve(process.argv[2] || 'dados-teste'), porta: Number(process.argv[3] || 4780), portaSite: Number(process.argv[4] || 4800) })
console.log(`KuroLayer rodando em http://127.0.0.1:${s.porta}`)
