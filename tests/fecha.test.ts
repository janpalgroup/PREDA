import test from 'node:test'
import assert from 'node:assert/strict'
import { aVista, aIso, fechaHora, fechaCorta, textoConFechas, formatoMonto } from '../src/lib/fecha'
test('fechas dd-mm-aaaa', () => {
  assert.equal(aVista('2026-12-03'), '03-12-2026'); assert.equal(aVista('2026-12-03T10:00:00Z'), '03-12-2026'); assert.equal(aVista(null), '')
  assert.equal(aIso('03-12-2026'), '2026-12-03'); assert.equal(aIso('3/1/2026'), '2026-01-03'); assert.equal(aIso('31-02-2026'), ''); assert.equal(aIso('03-12-26'), '')
  assert.equal(fechaHora('2026-12-04T02:30:00Z'), '03-12-2026 21:30'); assert.equal(fechaCorta('2026-12-03'), '03-12-2026')
  assert.equal(textoConFechas('Pago 2026-12-15 · est. 2027-06-03 (v2026-1)'), 'Pago 15-12-2026 · est. 03-06-2027 (v2026-1)')
})
test('montos con miles y decimales', () => {
  assert.deepEqual(formatoMonto('1234567.5'), { texto: '1,234,567.5', valor: 1234567.5 })
  assert.deepEqual(formatoMonto('S/ 12,500.789'), { texto: '12,500.78', valor: 12500.78 })
  assert.deepEqual(formatoMonto('0012'), { texto: '12', valor: 12 }); assert.deepEqual(formatoMonto(''), { texto: '', valor: null })
  assert.deepEqual(formatoMonto('.5'), { texto: '0.5', valor: 0.5 }); assert.equal(formatoMonto('1.').valor, 1)
})
