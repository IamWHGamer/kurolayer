import test from 'node:test'
import assert from 'node:assert/strict'
import { coresDaFoto, lerEtiqueta, nomeDaCor } from '../src/lib/filamento.js'

test('entende etiquetas comuns', () => {
  assert.deepEqual(lerEtiqueta('eSUN 3D Filament\nPLA+ 1.75mm\nColor: Fire Red\nN.W. 1KG\nPrint Temp 210-230°C\nBed 45-60°C'), { marca: 'eSUN', material: 'PLA+', cor: 'Vermelho', hex: '#c8202b', peso_rolo: 1000, diametro: 1.75, bico: '210-230', mesa: '45-60' })
  const v = lerEtiqueta('VOOLT3D PETG AZUL Peso líquido 1,0 kg 1,75 mm bico 220 a 250 mesa 70 a 85')
  assert.deepEqual([v.marca, v.material, v.cor, v.peso_rolo, v.bico, v.mesa], ['Voolt3D', 'PETG', 'Azul', 1000, '220-250', '70-85'])
  assert.equal(lerEtiqueta('Bambu Lab PLA Matte Black 750g').material, 'PLA MATTE')
  assert.equal(lerEtiqueta('SILK PLA Gold').material, 'PLA SILK')
  assert.equal(lerEtiqueta('').material, '')
})

test('acha a cor do rolo no meio de uma mesa cinza', () => {
  const L = 60; const d = new Uint8ClampedArray(L * L * 4)
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
    const c = Math.hypot(x - 30, y - 30) < 18 ? [30, 95, 190] : [170, 168, 165]
    d.set([...c, 255], (y * L + x) * 4)
  }
  const [cor] = coresDaFoto(d, L, L)
  assert.equal(nomeDaCor(cor), 'Azul')
  assert.equal(nomeDaCor('#111111'), 'Preto'); assert.equal(nomeDaCor('#ffffff'), 'Branco'); assert.equal(nomeDaCor('#ff7a1a'), 'Laranja')
})
