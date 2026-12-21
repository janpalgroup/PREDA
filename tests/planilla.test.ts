import test from 'node:test'
import assert from 'node:assert/strict'
import { PARAM_DEF } from '../src/lib/rrhh-parametros'
import { impuestoAnual, quinta, calcularMensual, calcularGratificacion, calcularCts, montoEnLetras, diasLaborados } from '../src/lib/planilla'
const p = PARAM_DEF
test('IR 5.ª: ejemplos con UIT 2026 (S/ 4,500 → 163; S/ 8,000 → 720 mensual en ene-mar)', () => {
  assert.equal(impuestoAnual(24500, p), 1960)
  assert.equal(impuestoAnual(73500, p), 8640)
  const e: any = { id: '1', fecha_ingreso: '2020-01-01', sueldo_basico: 4500 }
  const q = quinta({ mes: 1, remFija: 4500, gratisRegimen: 1, ytd: { ingresos_afectos_previos: 0, retenciones: {} }, extraMes: 0, emp: e, p: { ...p, bonif_extra_afecta_ir: false } })
  assert.equal(Math.round(q.retencion), 163)
  const q2 = quinta({ mes: 1, remFija: 8000, gratisRegimen: 1, ytd: { ingresos_afectos_previos: 0, retenciones: {} }, extraMes: 0, emp: { ...e, sueldo_basico: 8000 }, p: { ...p, bonif_extra_afecta_ir: false } })
  assert.equal(q2.retencion, 720)
})
test('sin retención si la renta anual no supera 7 UIT', () => {
  const e: any = { id: '1', fecha_ingreso: '2020-01-01', sueldo_basico: 2500 }
  const r = calcularMensual({ emp: e, periodo: '2026-03', asis: [], p, ytd: { ingresos_afectos_previos: 5000, retenciones: {} } })
  assert.equal(r.quinta.retencion_total, 0)
})
test('mensual ONP: sueldo 3000 con asignación familiar', () => {
  const e: any = { id: '1', fecha_ingreso: '2020-01-01', sueldo_basico: 3000, asignacion_familiar: true, pension: 'ONP' }
  const r = calcularMensual({ emp: e, periodo: '2026-05', asis: [], p, ytd: { ingresos_afectos_previos: 12000, retenciones: {} } })
  assert.equal(r.total_ingresos, 3123)
  assert.equal(r.descuento_pension, 405.99)
  assert.equal(r.aportes_empleador[0].monto, 281.07)
})
test('mensual AFP flujo vs mixta y prima con tope MRA', () => {
  const e: any = { id: '1', fecha_ingreso: '2020-01-01', sueldo_basico: 4000, pension: 'AFP', afp: 'AFP Integra', afp_comision: 'flujo' }
  const r = calcularMensual({ emp: e, periodo: '2026-02', asis: [], p, ytd: { ingresos_afectos_previos: 4000, retenciones: {} } })
  assert.equal(r.descuento_pension, 516.8) // 400 + 54.80 + 62 (ejemplo publicado)
  const m = calcularMensual({ emp: { ...e, afp_comision: 'mixta' }, periodo: '2026-02', asis: [], p, ytd: { ingresos_afectos_previos: 4000, retenciones: {} } })
  assert.equal(m.descuento_pension, 454.8)
})
test('faltas y tardanzas descuentan; días prorrateados por ingreso', () => {
  const e: any = { id: '1', fecha_ingreso: '2020-01-01', sueldo_basico: 3000, pension: 'ONP' }
  const r = calcularMensual({ emp: e, periodo: '2026-06', asis: [{ fecha: '2026-06-02', tipo: 'falta' }, { fecha: '2026-06-03', tipo: 'tardanza', minutos_tarde: 30 }], p, ytd: { ingresos_afectos_previos: 15000, retenciones: {} } })
  assert.equal(r.descuentos.find(d => d.concepto.startsWith('Faltas'))!.monto, 100)
  assert.equal(r.descuentos.find(d => d.concepto.startsWith('Tardanzas'))!.monto, 6.25)
  assert.equal(diasLaborados({ ...e, fecha_ingreso: '2026-06-16' }, '2026-06', p), 15)
})
test('gratificación: 6 meses = 1 sueldo + 9%; 3 meses = media', () => {
  const e: any = { id: '1', fecha_ingreso: '2020-01-01', sueldo_basico: 3000, regimen: 'general' }
  const g = calcularGratificacion({ emp: e, anio: 2026, semestre: 2, faltasInjust: 0, p })
  assert.equal(g.grati_neta, 3000); assert.equal(g.bonif_extra, 270)
  const g2 = calcularGratificacion({ emp: { ...e, fecha_ingreso: '2026-10-01' }, anio: 2026, semestre: 2, faltasInjust: 0, p })
  assert.equal(g2.grati_neta, 1500)
  const gp = calcularGratificacion({ emp: { ...e, regimen: 'pequena' }, anio: 2026, semestre: 2, faltasInjust: 0, p })
  assert.equal(gp.grati_neta, 1500)
})
test('CTS: semestre completo = (rem + 1/6 grati)/2', () => {
  const e: any = { id: '1', fecha_ingreso: '2020-01-01', sueldo_basico: 3000, regimen: 'general' }
  const c = calcularCts({ emp: e, anio: 2026, deposito: 'noviembre', faltasInjust: 0, ultimaGratificacion: 3000, p })
  assert.equal(c.cts, 1750) // (3000 + 500) / 2
  const mayo = calcularCts({ emp: e, anio: 2026, deposito: 'mayo', faltasInjust: 0, ultimaGratificacion: 3000, p })
  assert.equal(mayo.cts, 1750)
})
test('monto en letras', () => {
  assert.equal(montoEnLetras(1230), 'MIL DOSCIENTOS TREINTA CON 00/100 SOLES')
  assert.equal(montoEnLetras(2500.5), 'DOS MIL QUINIENTOS CON 50/100 SOLES')
  assert.equal(montoEnLetras(100), 'CIEN CON 00/100 SOLES')
  assert.equal(montoEnLetras(21000), 'VEINTIÚN MIL CON 00/100 SOLES')
})
test('movilidad: condición de trabajo, proporcional a días y no afecta la base de aportes', () => {
  const base: any = { sueldo_basico: 3000, fecha_ingreso: '2020-01-01', pension: 'ONP', regimen: 'general', jornada_horas: 8 }
  const y: any = { ingresos_afectos_previos: 0, retenciones: {} }
  const a = calcularMensual({ emp: base, periodo: '2026-06', asis: [], p: PARAM_DEF, ytd: y })
  const b = calcularMensual({ emp: { ...base, movilidad_aplica: true, movilidad_monto: 300 }, periodo: '2026-06', asis: [], p: PARAM_DEF, ytd: y })
  assert.equal(Math.round((b.total_ingresos - a.total_ingresos) * 100) / 100, 300)
  assert.equal(b.base_aportes, a.base_aportes); assert.ok(b.ingresos.some((x: any) => /Movilidad/.test(x.concepto)))
})
