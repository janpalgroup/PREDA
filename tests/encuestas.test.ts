import test from 'node:test'
import assert from 'node:assert/strict'
import { limpiarRespuestas, resumen, validarPreguntas, PREG_CLIMA } from '../src/lib/encuestas'
test('encuestas: validación y resumen', () => {
  const p = [{ q: 'a', t: 'escala' as const }, { q: 'b', t: 'texto' as const }]
  assert.deepEqual(limpiarRespuestas(p, [4, ' hola ']), [4, 'hola']); assert.deepEqual(limpiarRespuestas(p, [9, '']), null); assert.deepEqual(limpiarRespuestas(p, [null, 'x']), [null, 'x'])
  const r = resumen(p, [{ respuestas: [5, 'x'] }, { respuestas: [3, null] }, { respuestas: [4, 'y'] }]); assert.equal(r[0].prom, 4); assert.equal(r[0].favorable, 67); assert.deepEqual(r[1].textos, ['x', 'y'])
  assert.equal(validarPreguntas([]), null); assert.equal(validarPreguntas(PREG_CLIMA)?.length, 10)
})
import { caja, sugerirDesempeno, valido } from '../src/lib/talento'
test('9-box y validación', () => {
  assert.equal(caja({ desempeno: 3, potencial: 3 }), 'Estrella'); assert.equal(caja({ desempeno: 1, potencial: 1 }), 'Bajo rendimiento'); assert.equal(sugerirDesempeno(85), 2); assert.equal(sugerirDesempeno(null), null)
  assert.equal(valido({ desempeno: 2, potencial: 4, periodo: '2026' }), false); assert.equal(valido({ desempeno: 2, potencial: 3, periodo: '2026-S2' }), true)
})
import { validarPlame, hojasPlame } from '../src/lib/plame'
test('plame: validación y hojas', () => {
  const emps: any = { a: { id: 'a', dni: '1', tipo_doc: 'DNI', pension: 'AFP', afp: 'Prima AFP', fecha_ingreso: '2026-03-02', sueldo_basico: 2000, nombres: 'A', apellidos: 'B' }, b: { id: 'b', pension: 'AFP', afp: 'No aplica', nombres: 'C', apellidos: 'D' } }
  assert.equal(validarPlame('2026-03', null, [], emps)[0].nivel, 'error')
  const v = validarPlame('2026-03', { estado: 'cerrada' }, [{ empleado_id: 'a' }, { empleado_id: 'b' }], emps); assert.ok(v.some(x => x.nivel === 'error' && x.texto.includes('C')) && !v.some(x => x.nivel === 'ok'))
  const h = hojasPlame('2026-03', [{ empleado_id: 'a', neto: 100, detalle: { dias: 30, ingresos: [{ concepto: 'Sueldo', monto: 2000 }], descuentos: [], aportes_empleador: [] } }], emps)
  assert.equal(h.find(x => x.sheet === 'Ingresos')!.filas.length, 1); assert.equal(h.find(x => x.sheet === 'Altas y bajas')!.filas[0][0], 'ALTA')
})
import { ultimoDiaMes } from '../src/lib/utilidades'
test('último día del mes', () => { assert.equal(ultimoDiaMes('2026-02'), '2026-02-28'); assert.equal(ultimoDiaMes('2028-02'), '2028-02-29'); assert.equal(ultimoDiaMes('2026-04'), '2026-04-30'); assert.equal(ultimoDiaMes('2026-12'), '2026-12-31') })
