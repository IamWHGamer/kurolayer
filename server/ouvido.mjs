// Processo separado que ouve: transforma fala em texto e em "impressão de voz". Nada é gravado em disco nem vai para a internet.
// Fica fora do programa principal para um problema aqui nunca derrubar o app.
import { createRequire } from 'node:module'
import path from 'node:path'
const [, , pasta, motor] = process.argv
const s = createRequire(import.meta.url)(motor)
const m = path.join(pasta, 'modelo')
const fala = new s.OfflineRecognizer({ featConfig: { sampleRate: 16000, featureDim: 80 }, modelConfig: { transducer: { encoder: path.join(m, 'encoder.int8.onnx'), decoder: path.join(m, 'decoder.int8.onnx'), joiner: path.join(m, 'joiner.int8.onnx') }, tokens: path.join(m, 'tokens.txt'), numThreads: 2, provider: 'cpu', modelType: 'nemo_transducer' } })
const voz = new s.SpeakerEmbeddingExtractor({ model: path.join(pasta, 'quem-fala.onnx'), numThreads: 1 })
/** Tira o silêncio das pontas: ele atrapalha a comparação das vozes. */
function aparar(a, taxa) {
  const n = Math.round(taxa * 0.02); const q = []; for (let i = 0; i + n <= a.length; i += n) { let e = 0; for (let j = i; j < i + n; j++) e += a[j] ** 2; q.push(Math.sqrt(e / n)) }
  const lim = Math.max(0.002, Math.max(...q) * 0.06); const de = q.findIndex((x) => x > lim); const ate = q.findLastIndex((x) => x > lim)
  return de < 0 ? { a, fala: 0 } : { a: a.slice(Math.max(0, de - 3) * n, Math.min(q.length, ate + 4) * n), fala: (q.filter((x) => x > lim).length * n) / taxa }
}
// A voz do Kuro só entra na memória quando a primeira pessoa o acorda.
let boca; const f = path.join(pasta, 'fala')
function falar({ frase, timbre, velocidade }) {
  boca ||= new s.OfflineTts({ model: { supertonic: { durationPredictor: path.join(f, 'duration_predictor.int8.onnx'), textEncoder: path.join(f, 'text_encoder.int8.onnx'), vectorEstimator: path.join(f, 'vector_estimator.int8.onnx'), vocoder: path.join(f, 'vocoder.int8.onnx'), ttsJson: path.join(f, 'tts.json'), unicodeIndexer: path.join(f, 'unicode_indexer.bin'), voiceStyle: path.join(f, 'voice.bin') }, numThreads: 4, provider: 'cpu' } })
  const a = boca.generate({ text: frase, generationConfig: new s.GenerationConfig({ sid: timbre, speed: velocidade, numSteps: 6, extra: { lang: 'pt' } }), enableExternalBuffer: false })
  // WAV de 22 kHz: metade do tamanho e a voz continua limpa.
  const n = a.samples.length >> 1; const b = Buffer.alloc(44 + n * 2); const taxa = a.sampleRate >> 1
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(taxa, 24); b.writeUInt32LE(taxa * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round((a.samples[i * 2] + a.samples[i * 2 + 1]) * 16383))), 44 + i * 2)
  return b
}
process.on('message', ({ id, pcm, taxa, texto, frase, timbre, velocidade, aquecer }) => {
  try {
    if (aquecer) { falar({ frase: 'Oi.', timbre: 8, velocidade: 1.05 }); return process.send({ id }) }
    if (frase) return process.send({ id, wav: falar({ frase, timbre, velocidade }) })
    const i16 = new Int16Array(pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + pcm.byteLength)); const som = Float32Array.from(i16, (x) => x / 32768); const r = { id }
    const t = aparar(som, taxa); r.segundos = t.fala
    if (texto) { const st = fala.createStream(); st.acceptWaveform({ samples: som, sampleRate: taxa }); fala.decode(st); r.texto = String(fala.getResult(st).text || '').trim() }
    if (t.fala > 0.25) { const e = voz.createStream(); e.acceptWaveform({ samples: t.a, sampleRate: taxa }); e.inputFinished(); if (voz.isReady(e)) r.voz = Array.from(voz.compute(e, false)) }
    process.send(r)
  } catch (e) { process.send({ id, erro: e.message }) }
})
process.on('disconnect', () => process.exit(0))
process.send({ pronto: true })
