import test from 'node:test'
import assert from 'node:assert/strict'
import { distanciaM, ahoraLima, evaluarUbicacion, siguienteMarca, tardanzaMin } from '../src/lib/marcacion'
test('distancia: ~111 m por 0.001° de latitud', () => { const d = distanciaM(-12.0464, -77.0428, -12.0474, -77.0428); assert.ok(d > 105 && d < 117, String(d)) })
test('hora de Lima = UTC-5', () => { const r = ahoraLima(new Date('2026-12-01T14:30:00Z')); assert.deepEqual(r, { fecha: '2026-12-01', hora: '09:30:00' }); assert.equal(ahoraLima(new Date('2026-12-01T03:00:00Z')).fecha, '2026-11-30') })
test('geocerca: dentro/fuera y sede más cercana', () => {
  const sedes = [{ id: 'a', nombre: 'Central', lat: -12.0464, lng: -77.0428, radio_m: 150 }, { id: 'b', nombre: 'Sucursal', lat: -12.1, lng: -77.0, radio_m: 100 }]
  const i = evaluarUbicacion(-12.0466, -77.0428, sedes); assert.equal(i.sede.id, 'a'); assert.equal(i.dentro, true)
  const o = evaluarUbicacion(-12.06, -77.0428, sedes); assert.equal(o.dentro, false)
  assert.equal(evaluarUbicacion(0, 0, []).dentro, null)
})
test('secuencia de marcaciones', () => {
  assert.deepEqual(siguienteMarca([]), ['entrada']); assert.deepEqual(siguienteMarca(['entrada']), ['refrigerio_inicio', 'salida'])
  assert.deepEqual(siguienteMarca(['entrada', 'refrigerio_inicio']), ['refrigerio_fin']); assert.deepEqual(siguienteMarca(['entrada', 'salida']), [])
})
test('tardanza con tolerancia', () => { assert.equal(tardanzaMin('09:04:00', '09:00', 5), 0); assert.equal(tardanzaMin('09:20:00', '09:00', 5), 20) })
