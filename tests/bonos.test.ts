import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bonoCorresponde, ajustesDeBonos, tipoRemuneracion } from '../src/lib/bonos'
const b = (o: any = {}) => ({ id: 'b1', empleado_id: 'e1', concepto: 'Desempeño', monto: 500, periodicidad: 'trimestral', desde: '2026-03-01', activo: true, ...o })
test('trimestral paga cada 3 meses desde el primer pago', () => {
  assert.equal(bonoCorresponde(b(), '2026-03'), true); assert.equal(bonoCorresponde(b(), '2026-04'), false); assert.equal(bonoCorresponde(b(), '2026-06'), true); assert.equal(bonoCorresponde(b(), '2026-02'), false)
})
test('anual, semestral, mensual y único', () => {
  assert.equal(bonoCorresponde(b({ periodicidad: 'anual' }), '2027-03'), true); assert.equal(bonoCorresponde(b({ periodicidad: 'anual' }), '2026-09'), false)
  assert.equal(bonoCorresponde(b({ periodicidad: 'semestral' }), '2026-09'), true); assert.equal(bonoCorresponde(b({ periodicidad: 'mensual' }), '2026-05'), true)
  assert.equal(bonoCorresponde(b({ periodicidad: 'unico' }), '2026-03'), true); assert.equal(bonoCorresponde(b({ periodicidad: 'unico' }), '2026-04'), false)
})
test('respeta hasta, inactivo y monto', () => {
  assert.equal(bonoCorresponde(b({ hasta: '2026-05-01' }), '2026-06'), false); assert.equal(bonoCorresponde(b({ activo: false }), '2026-03'), false); assert.equal(bonoCorresponde(b({ monto: 0 }), '2026-03'), false)
})
test('ajustesDeBonos no duplica y filtra por empleado', () => {
  assert.equal(ajustesDeBonos([b()], 'e1', '2026-03', []).length, 1)
  assert.equal(ajustesDeBonos([b()], 'e1', '2026-03', [{ bono_id: 'b1' }]).length, 0)
  assert.equal(ajustesDeBonos([b()], 'e2', '2026-03', []).length, 0)
})
test('tipo de remuneración', () => {
  assert.equal(tipoRemuneracion({ puesto_comercial: 'asesor' }), 'comercial'); assert.equal(tipoRemuneracion({}), 'fijo'); assert.equal(tipoRemuneracion({ puesto_comercial: 'asesor', tipo_remuneracion: 'fijo' }), 'fijo')
})
import { cumplimiento, pctPago, ventanaMeses } from '../src/lib/bonos'
import { calcularUtilidades, diasEnAnio } from '../src/lib/utilidades'
test('metas: ventas, manual y escalas', () => {
  const bn: any = { id: 'b1', empleado_id: 'e1', concepto: 'Meta', monto: 1000, periodicidad: 'mensual', desde: '2026-01-01', activo: true, meta_tipo: 'ventas_cant', meta_valor: 4, escalas: [{ desde: 100, pct: 100 }, { desde: 75, pct: 50 }] }
  const vs = [1, 2, 3].map(i => ({ vendedor_id: 'e1', fecha_minuta: '2026-03-0' + i, precio_minuta: 100 })).concat([{ vendedor_id: 'e2', fecha_minuta: '2026-03-05', precio_minuta: 100 }])
  assert.equal(cumplimiento(bn, '2026-03', { ventas: vs }), 75); assert.equal(pctPago(bn.escalas, 75), 50); assert.equal(pctPago(bn.escalas, 60), 0)
  assert.equal(ajustesDeBonos([bn], 'e1', '2026-03', [], { ventas: vs })[0].monto, 500)
  const m = { ...bn, meta_tipo: 'manual' }; assert.equal(cumplimiento(m, '2026-03', {}), null); assert.equal(ajustesDeBonos([m], 'e1', '2026-03', [], {}).length, 0)
  assert.equal(ajustesDeBonos([m], 'e1', '2026-03', [], { resultados: [{ bono_id: 'b1', periodo: '2026-03', logro: 110 }] })[0].monto, 1000)
  assert.deepEqual(ventanaMeses('2026-02', 'trimestral'), ['2025-12', '2026-01', '2026-02'])
})
test('utilidades: reparto 50/50 y tope de 18 sueldos', () => {
  const o = calcularUtilidades({ renta: 100000, pct: 5, trabajadores: [{ id: 'a', dias: 365, rem: 36000, sueldoMensual: 3000 }, { id: 'b', dias: 365, rem: 36000, sueldoMensual: 3000 }] })
  assert.equal(o.pool, 5000); assert.equal(o.filas[0].total, 2500); assert.equal(diasEnAnio('2026-07-01', null, 2026), 184)
  const t = calcularUtilidades({ renta: 1000000, pct: 10, trabajadores: [{ id: 'a', dias: 365, rem: 1000, sueldoMensual: 100 }] }); assert.equal(t.filas[0].total, 1800); assert.equal(t.filas[0].excede_tope, true)
})
import { cuotaDelPeriodo, descuentosPrestamos } from '../src/lib/ciclo'
test('préstamos: cuotas por mes y ajuste de centavos', () => {
  const p: any = { id: 'p1', empleado_id: 'e1', tipo: 'prestamo', monto: 1000, cuotas: 3, desde: '2026-01-01', activo: true }
  assert.deepEqual(['2025-12', '2026-01', '2026-02', '2026-03', '2026-04'].map(x => cuotaDelPeriodo(p, x)), [0, 333.33, 333.33, 333.34, 0])
  assert.equal(descuentosPrestamos([p], 'e1', '2026-02', []).length, 1); assert.equal(descuentosPrestamos([p], 'e1', '2026-02', [{ prestamo_id: 'p1' }]).length, 0); assert.equal(cuotaDelPeriodo({ ...p, activo: false }, '2026-01'), 0)
})
import { cumplimientoObjetivos, organigrama } from '../src/lib/desempeno'
test('objetivos ponderados y bono por objetivos', () => {
  const os = [{ empleado_id: 'e1', periodo: '2026-03', meta: 100, logro: 80, peso: 1 }, { empleado_id: 'e1', periodo: '2026-03', meta: 10, logro: 10, peso: 3 }, { empleado_id: 'e2', periodo: '2026-03', meta: 1, logro: 1, peso: 1 }]
  assert.equal(cumplimientoObjetivos(os, 'e1', ['2026-03']), 95); assert.equal(cumplimientoObjetivos(os, 'e1', ['2026-04']), null)
  const bn: any = { id: 'b', empleado_id: 'e1', concepto: 'x', monto: 100, periodicidad: 'mensual', desde: '2026-01-01', meta_tipo: 'objetivos' }
  assert.equal(cumplimiento(bn, '2026-03', { objetivos: os }), 95); assert.equal(cumplimiento(bn, '2026-04', { objetivos: os }), null)
})
test('organigrama por jefe inmediato sin ciclos', () => {
  const e = (id: string, n: string, a: string, j = '') => ({ id, nombres: n, apellidos: a, jefe_inmediato: j, estado: 'activo' })
  const t = organigrama([e('1', 'Ana', 'Ruiz'), e('2', 'Luis', 'Paz', 'Ruiz Ana'), e('3', 'Eva', 'Gil', 'Luis Paz')]); assert.equal(t.length, 1); assert.equal(t[0].hijos[0].hijos[0].emp.id, '3')
  assert.equal(organigrama([e('1', 'A', 'B', 'C D'), e('2', 'C', 'D', 'A B')]).length, 2)
})
