import test from 'node:test'
import assert from 'node:assert/strict'
import { resolverHorario, evaluarSalida, horasTrabajadas, puedeAprobar } from '../src/lib/marcacion'
import { resumenAsistencia } from '../src/lib/planilla'
const P: any = {}
test('usa el del empleado, luego sede, luego 09-18', () => {
    assert.deepEqual(resolverHorario({ horario_ingreso: '10:00', horario_salida: '19:00:00', tolerancia_min: 0 }, { hora_ingreso: '08:00', tolerancia_min: 9 }), { ingreso: '10:00', salida: '19:00', tolerancia: 0, refrigerio: 60 })
    assert.deepEqual(resolverHorario({}, { hora_ingreso: '08:30', tolerancia_min: 10 }), { ingreso: '08:30', salida: '18:00', tolerancia: 10, refrigerio: 60 })
    assert.deepEqual(resolverHorario(null), { ingreso: '09:00', salida: '18:00', tolerancia: 5, refrigerio: 60 })
  })
  const h = { ingreso: '10:00', salida: '19:00', tolerancia: 5, refrigerio: 60 }
test('salida anticipada, normal y extra', () => {
    assert.deepEqual(evaluarSalida('18:30:00', h), { tipo: 'anticipada', minutos: 30 })
    assert.equal(evaluarSalida('18:56:00', h).tipo, 'normal')
    assert.equal(evaluarSalida('19:10:00', h).tipo, 'normal')
    assert.deepEqual(evaluarSalida('20:00:00', h), { tipo: 'extra', minutos: 60 })
  })
test('horas trabajadas descuenta refrigerio', () => {
    assert.equal(horasTrabajadas('10:00', '19:00', 60), 8)
    assert.equal(horasTrabajadas('10:00', '19:00', 60, [{ tipo: 'refrigerio_inicio', hora: '13:00:00' }, { tipo: 'refrigerio_fin', hora: '13:30:00' }]), 8.5)
  })
test('autoridad de aprobación', () => {
    const sup = { a: 'b', b: 'c', c: null }
    assert.equal(puedeAprobar({ empleadoId: 'b', global: false }, 'a', sup), true)
    assert.equal(puedeAprobar({ empleadoId: 'c', global: false }, 'a', sup), true)
    assert.equal(puedeAprobar({ empleadoId: 'a', global: false }, 'b', sup), false)
    assert.equal(puedeAprobar({ empleadoId: 'a', global: true }, 'a', sup), false)
    assert.equal(puedeAprobar({ empleadoId: null, global: true }, 'c', sup), true)
    assert.equal(puedeAprobar({ empleadoId: 'x', global: false }, 'a', sup), false)
  })
test('planilla: salida anticipada rechazada suma a tardanza; aprobada o pendiente no', () => {
    const r = (e: string | null) => resumenAsistencia([{ fecha: '2026-01-01', tipo: 'asistio', min_salida_anticipada: 30, salida_anticipada_estado: e }], P).tardanza_min
    assert.equal(r('rechazada'), 30); assert.equal(r('aprobada'), 0); assert.equal(r('pendiente'), 0)
  })
test('día libre por cumpleaños no descuenta y selfies: fecha de corte a 60 días', async () => {
  const r = resumenAsistencia([{ tipo: 'cumpleanos', fecha: '2026-03-10' } as any], {} as any)
  assert.equal(r.faltas, 0); assert.equal(r.cumpleanos, 1)
  const { fechaCorte, limpiarSelfies } = await import('../src/lib/limpieza-selfies')
  assert.equal(fechaCorte(new Date('2026-12-04T12:00:00Z')), '2026-10-05')
  const borrado: string[] = []; let upd: any = null
  const db: any = { from: () => ({ select: () => ({ not: () => ({ lt: (_c: string, f: string) => ({ limit: async () => ({ data: f === '2026-10-05' && !upd ? [{ id: 'a', foto_path: 'e/1.jpg' }] : [] }) }) }), }), update: (u: any) => ({ in: async () => { upd = u } }) }), storage: { from: () => ({ remove: async (r: string[]) => { borrado.push(...r); return {} } }) } }
  const o = await limpiarSelfies(db, new Date('2026-12-04T12:00:00Z'))
  assert.equal(o.borradas, 1); assert.deepEqual(borrado, ['e/1.jpg']); assert.deepEqual(upd, { foto_path: null })
})
