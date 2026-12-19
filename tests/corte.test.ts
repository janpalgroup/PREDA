import test from 'node:test'
import assert from 'node:assert/strict'
import { fechaPago, ESQUEMA_INMOBILIARIA, ESQUEMA_INMOBILIARIA as E18 } from '../src/lib/comisiones'
test('corte: 1-15 se paga a fin de mes; 16-fin se paga el 15 del mes siguiente', () => {
  assert.equal(fechaPago('2026-11-15', ESQUEMA_INMOBILIARIA), '2026-11-30')
  assert.equal(fechaPago('2026-11-16', ESQUEMA_INMOBILIARIA), '2026-12-15')
  assert.equal(fechaPago('2026-11-26', ESQUEMA_INMOBILIARIA), '2026-12-15')
  assert.equal(fechaPago('2026-12-20', ESQUEMA_INMOBILIARIA), '2027-01-15')
  assert.equal(fechaPago('2026-02-10', ESQUEMA_INMOBILIARIA), '2026-02-28')
})
import { calcularVenta, mezclarEsquema } from '../src/lib/comisiones'
const base: any = { id: 'v', fecha_minuta: '2026-11-10', canal: 'multiproducto', precio_minuta: 100000, vendedor_id: 'a', inicial_completa: false, tipo_credito: 'ahorro_casa', plazo_meses: 12, inicial_exigida_pct: 20 }
const pers: any = { a: { id: 'a', puesto_comercial: 'asesor' } }
test('Ahorro Casa: 70 % con el 50 % de la inicial exigida y 30 % al desembolso con la inicial completa', () => {
  const e = { ...mezclarEsquema(null), igv_pct: 0 }
  let t = calcularVenta({ ...base, inicial_monto: 5000 }, pers, e).filter(x => x.beneficiario_id === 'a')   // 5 % < 10 % (50 % de lo exigido)
  assert.ok(t.every(x => !x.fecha_pago))
  t = calcularVenta({ ...base, inicial_monto: 10000 }, pers, e).filter(x => x.beneficiario_id === 'a')       // primera estación cubierta
  assert.equal(t.find(x => x.tramo === 'firma')!.fecha_pago, '2026-11-30'); assert.equal(t.find(x => x.tramo === 'desembolso')!.fecha_pago, null)
  assert.ok(/completar la inicial/.test(t.find(x => x.tramo === 'desembolso')!.pendiente || ''))
  t = calcularVenta({ ...base, inicial_monto: 20000, fecha_desembolso: '2027-12-05' }, pers, e).filter(x => x.beneficiario_id === 'a')
  assert.equal(t.find(x => x.tramo === 'desembolso')!.fecha_pago, '2027-12-31')
  assert.equal(Math.round(t.reduce((s, x) => s + x.monto, 0) * 100) / 100, 400)
})
test('caso real: asesor con supervisor, Ahorro Casa multiproducto → el supervisor cobra 0.1 % sin IGV', () => {
  const personas: any = { h: { id: 'h', puesto_comercial: 'asesor', supervisor_id: 'j' }, j: { id: 'j', puesto_comercial: 'supervisor' } }
  const v: any = { id: 'x', fecha_minuta: '2026-11-25', canal: 'multiproducto', precio_minuta: 351000, vendedor_id: 'h', proyecto_id: 'p', tipo_credito: 'ahorro_casa', plazo_meses: 6, inicial_exigida_pct: 10, inicial_monto: 17550, fecha_desembolso: '2027-05-31', firmo_minuta: true }
  const t = calcularVenta(v, personas, mezclarEsquema(null), { p: { id: 'p', responsable_id: null } } as any)
  const s = t.filter(x => x.beneficiario_id === 'j'); assert.ok(s.length === 2, 'filas del supervisor: ' + s.length)
  assert.equal(Math.round(s.reduce((c, x) => c + x.monto, 0) * 100) / 100, 297.46)
  const t2 = calcularVenta(v, personas, mezclarEsquema(null), { p: { id: 'p', responsable_id: 'noexiste' } } as any); assert.equal(t2.filter(x => x.beneficiario_id === 'j').length, 2)
})

test('comisión de supervisión: la cobra el supervisor del asesor, no el responsable del proyecto', () => {
  const P: any = { a: { id: 'a', puesto_comercial: 'asesor', supervisor_id: 'smulti' }, smulti: { id: 'smulti', puesto_comercial: 'supervisor' }, sexcl: { id: 'sexcl', puesto_comercial: 'supervisor' } }
  const v: any = { id: 'x', fecha_minuta: '2026-12-03', canal: 'multiproducto', precio_minuta: 118000, vendedor_id: 'a', proyecto_id: 'ativa', inicial_completa: true }
  const t = calcularVenta(v, P, E18, { ativa: { id: 'ativa', nombre: 'ATIVA', canal: 'exclusivo', responsable_id: 'sexcl' } } as any)
  assert.ok(t.some(x => x.beneficiario_id === 'smulti' && x.monto > 0)); assert.ok(!t.some(x => x.beneficiario_id === 'sexcl'))
})

import { bonosCuota } from '../src/lib/comisiones'
test('meta de proyecto: al cumplirse la cuota se activa el bono del catálogo para todos los que vendieron (supervisor y asesor, exclusivo o multiproducto); el 0.1% no incluye bonos', () => {
  const E2: any = { ...ESQUEMA_INMOBILIARIA, catalogo_bonos: [{ id: 'k1', nombre: 'Meta MUVIN', monto: 900, meta_proyecto_id: 'pm' }, { id: 'k2', nombre: 'Manual', monto: 100 }] }
  const mk = (id: string, vend: string, d: string): any => ({ id, fecha_minuta: d, canal: 'multiproducto', precio_minuta: 118000, vendedor_id: vend, proyecto_id: 'pm', inicial_completa: true })
  const vs = [mk('a', 'asesor1', '2026-12-02'), mk('b', 'sup1', '2026-12-05')]
  const p: any = [{ id: 'pm', nombre: 'MUVIN', canal: 'multiproducto', cuota_ventas: 2 }]
  const r = bonosCuota(vs, p, '2026-12', E2)
  assert.equal(r.length, 2); assert.deepEqual(r.map(x => x.beneficiario_id).sort(), ['asesor1', 'sup1']); assert.ok(r.every(x => x.monto === 900))
  assert.equal(bonosCuota([vs[0]], p, '2026-12', E2).length, 0)                       // cuota no cumplida → nada automático
  assert.equal(bonosCuota(vs, [{ ...p[0], cuota_ventas: 0 }], '2026-12', E2).length, 0)  // sin cuota (proyecto en liquidación) → bonos solo manuales
  const P: any = { asesor1: { id: 'asesor1', puesto_comercial: 'asesor', supervisor_id: 'sup1' }, sup1: { id: 'sup1', puesto_comercial: 'supervisor' } }
  const t = calcularVenta({ ...vs[0], bonos_extra: [{ concepto: 'x', monto: 5000 }] }, P, E2)
  assert.equal(t.filter(x => x.beneficiario_id === 'sup1' && x.concepto.startsWith('Comisión')).reduce((s, x) => s + x.monto, 0), 100)
})
