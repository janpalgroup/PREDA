import test from 'node:test'
import assert from 'node:assert/strict'
import { PARAM_DEF } from '../src/lib/rrhh-parametros'
import { generarAlertas } from '../src/lib/rrhh-alertas'
const base = (o: any = {}) => ({ hoy: '2026-11-10', p: PARAM_DEF, empleados: [], planillas: [], vacaciones: [], documentos: [], asistencia: [], ...o })
const emp = (o: any) => ({ id: 'e1', nombres: 'Ana', apellidos: 'Pérez', estado: 'activo', fecha_ingreso: '2024-01-01', tipo_contrato: 'indeterminado', dni: '1', cuenta: '1', cuenta_cts: '1', pension: 'ONP', ...o })
test('contrato vencido y por vencer', () => {
  const a = generarAlertas(base({ empleados: [emp({ id: 'a', tipo_contrato: 'plazo_fijo', fecha_fin_contrato: '2026-11-01' }), emp({ id: 'b', tipo_contrato: 'plazo_fijo', fecha_fin_contrato: '2026-11-15' })] })).filter(x => x.categoria === 'Contratos')
  assert.equal(a[0].nivel, 'vencido'); assert.equal(a[1].nivel, 'urgente')
})
test('CTS de noviembre vence el 15: alerta hasta cerrar la planilla de CTS', () => {
  assert.ok(generarAlertas(base({ empleados: [emp({})] })).some(x => x.id === 'pago-cts2026-11'))
  assert.ok(!generarAlertas(base({ empleados: [emp({})], planillas: [{ tipo: 'cts', periodo: '2026-11', estado: 'cerrada' }] })).some(x => x.id === 'pago-cts2026-11'))
})
test('gratificación de diciembre aparece con 15 días de anticipación', () => {
  assert.ok(generarAlertas(base({ hoy: '2026-12-01', empleados: [emp({})] })).some(x => x.id === 'pago-gratificacion2026-12'))
  assert.ok(!generarAlertas(base({ hoy: '2026-11-10', empleados: [emp({})] })).some(x => x.id === 'pago-gratificacion2026-12'))
})
test('fin de periodo de prueba y datos faltantes', () => {
  const a = generarAlertas(base({ empleados: [emp({ fecha_ingreso: '2026-08-15', dni: '', cuenta: '', cuenta_cts: '' })] }))
  assert.ok(a.some(x => x.categoria === 'Periodo de prueba')); assert.ok(a.some(x => x.id === 'sin-dni')); assert.ok(a.some(x => x.id === 'sin-cts'))
})
