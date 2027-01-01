import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizarVenta } from '../src/lib/comisiones'
test('firmo_minuta y comentarios se recuperan del registro interno si faltan las columnas', () => {
  const v: any = normalizarVenta({ id: 'a', bonos_extra: [{ concepto: 'x', monto: 10 }, { _meta: true, firmo_minuta: false, comentarios: 'hola' }] })
  assert.equal(v.firmo_minuta, false); assert.equal(v.comentarios, 'hola'); assert.equal(v.bonos_extra.length, 1)
  const w: any = normalizarVenta({ id: 'b', firmo_minuta: true, comentarios: 'c', bonos_extra: [] })
  assert.equal(w.firmo_minuta, true); assert.equal(w.comentarios, 'c')
})
