import test from 'node:test'
import assert from 'node:assert/strict'
import { ESQUEMA_INMOBILIARIA as E, fechaPago, calcularVenta, bonosCuota } from '../src/lib/comisiones'
const P: any = { j: { id: 'j', puesto_comercial: 'jefe' }, s: { id: 's', puesto_comercial: 'supervisor', supervisor_id: 'j' }, a: { id: 'a', puesto_comercial: 'asesor', supervisor_id: 's' } }
test('fechas de corte', () => {
  assert.equal(fechaPago('2026-11-10', E), '2026-11-30'); assert.equal(fechaPago('2026-11-15', E), '2026-11-30')
  assert.equal(fechaPago('2026-11-16', E), '2026-12-15'); assert.equal(fechaPago('2026-12-20', E), '2027-01-15'); assert.equal(fechaPago('2026-02-14', E), '2026-02-28')
})
test('exclusivo, inicial completa: asesor 0.4% y supervisor 0.1%, 70/30', () => {
  const v: any = { id: 'v1', fecha_minuta: '2026-11-10', canal: 'exclusivo', precio_minuta: 200000, vendedor_id: 'a', inicial_completa: true, fecha_desembolso: '2026-12-05' }
  const t = calcularVenta(v, P, E)
  const a = t.filter(x => x.beneficiario_id === 'a'), s = t.filter(x => x.beneficiario_id === 's')
  assert.deepEqual(a.map(x => x.monto), [560, 240]); assert.deepEqual(s.map(x => x.monto), [140, 60])
  assert.equal(a[0].fecha_pago, '2026-11-30'); assert.equal(a[1].fecha_pago, '2026-12-31')
})
test('exclusivo, inicial incompleta: sin comisión hasta regularizar', () => {
  const v: any = { id: 'v2', fecha_minuta: '2026-11-10', canal: 'exclusivo', precio_minuta: 100000, vendedor_id: 'a', inicial_completa: false }
  assert.ok(calcularVenta(v, P, E).every(x => x.fecha_pago === null))
  const t = calcularVenta({ ...v, fecha_regularizacion_inicial: '2026-11-20' }, P, E).filter(x => x.beneficiario_id === 'a')
  assert.equal(t[0].fecha_pago, '2026-12-15')
})
test('multiproducto: completa 100%; incompleta 70/30', () => {
  const v: any = { id: 'v3', fecha_minuta: '2026-11-18', canal: 'multiproducto', precio_minuta: 100000, vendedor_id: 'a', inicial_completa: true }
  const t = calcularVenta(v, P, E).filter(x => x.beneficiario_id === 'a'); assert.equal(t.length, 1); assert.equal(t[0].monto, 400)
  const u = calcularVenta({ ...v, inicial_completa: false }, P, E).filter(x => x.beneficiario_id === 'a'); assert.deepEqual(u.map(x => x.monto), [280, 120])
})
test('supervisor que vende gana 0.5%; sin override propio', () => {
  const v: any = { id: 'v4', fecha_minuta: '2026-11-02', canal: 'multiproducto', precio_minuta: 100000, vendedor_id: 's', inicial_completa: true }
  const t = calcularVenta(v, P, E); assert.equal(t.length, 1); assert.equal(t[0].monto, 500)
})
test('bonos: desembolso inmediato, feria, cuota de proyecto', () => {
  const e = { ...E, bono_desembolso_inmediato: 300, bono_feria: 100 }
  const v: any = { id: 'v5', fecha_minuta: '2026-11-10', canal: 'exclusivo', precio_minuta: 100000, vendedor_id: 'a', inicial_completa: true, fecha_desembolso: '2026-11-30', feria: true, proyecto_id: 'p1' }
  const t = calcularVenta(v, P, e); assert.ok(t.find(x => x.concepto.startsWith('Bono desembolso'))); assert.ok(t.find(x => x.concepto === 'Bono por feria'))
  const b = bonosCuota([v], [{ id: 'p1', nombre: 'Proy', canal: 'exclusivo', cuota_ventas: 1, bono_cuota: 500 }], '2026-11', e); assert.equal(b[0].monto, 500); assert.equal(b[0].fecha_pago, '2026-12-15')
  const v2: any = { ...v, id: 'v6', unidad: 'L2' }; const b2 = bonosCuota([v, v2], [{ id: 'p1', nombre: 'Proy', canal: 'exclusivo', cuota_ventas: 2, bono_cuota: 500 }], '2026-11', e)
  assert.equal(b2.length, 2); assert.equal(b2.reduce((s, x) => s + x.monto, 0), 1000)
})

test('responsable de proyecto (jefe o supervisor) cobra 0.1% de las ventas del asesor en ese proyecto', () => {
  const v: any = { id: 'v7', fecha_minuta: '2026-11-02', canal: 'exclusivo', precio_minuta: 100000, vendedor_id: 'a', inicial_completa: true, proyecto_id: 'pj' }
  const t = calcularVenta(v, P, E, { pj: { id: 'pj', nombre: 'X', canal: 'exclusivo', responsable_id: 'j' } })
  assert.equal(t.filter(x => x.beneficiario_id === 'j').reduce((s, x) => s + x.monto, 0), 100); assert.equal(t.filter(x => x.beneficiario_id === 's').length, 0)
  const t2 = calcularVenta(v, P, E, { pj: { id: 'pj', nombre: 'X', canal: 'exclusivo', responsable_id: null } })
  assert.equal(t2.filter(x => x.beneficiario_id === 's').reduce((s, x) => s + x.monto, 0), 100)
})
test('bonos personalizados se pagan al vendedor; la movilidad ya NO es bono; supervisor que vende cobra su % propio', () => {
  const v: any = { id: 'v9', fecha_minuta: '2026-11-10', canal: 'exclusivo', precio_minuta: 200000, vendedor_id: 's', inicial_completa: true, movilidad: 80, bonos_extra: [{ concepto: 'Campaña', monto: 300 }, { concepto: 'Meta', monto: 150 }, { concepto: 'vacío', monto: 0 }] }
  const t = calcularVenta(v, P, E)
  assert.equal(t.find(x => x.concepto === 'Movilidad'), undefined)
  assert.equal(t.filter(x => x.concepto.startsWith('Bono: ')).map(x => x.monto).join(), '300,150')
  assert.ok(t.filter(x => x.beneficiario_id === 's' && x.concepto.startsWith('Comisión')).reduce((s, x) => s + x.monto, 0) > 0)
})
test('supervisor y jefe también venden y ganan comisión propia (exclusivo y multiproducto)', () => {
  const base: any = { fecha_minuta: '2026-11-10', precio_minuta: 200000, inicial_completa: true, fecha_desembolso: '2026-12-05' }
  for (const canal of ['exclusivo', 'multiproducto']) {
    const vs = calcularVenta({ ...base, id: 'x1' + canal, canal, vendedor_id: 's' }, P, E).filter(x => x.beneficiario_id === 's')
    assert.ok(vs.length > 0 && vs.every(x => x.rol === 'supervisor') && Math.round(vs.reduce((n, x) => n + x.monto, 0)) === 1000, 'supervisor: 0.5 % propio ' + canal)
    const vj = calcularVenta({ ...base, id: 'x2' + canal, canal, vendedor_id: 'j' }, P, E).filter(x => x.beneficiario_id === 'j')
    assert.ok(vj.length > 0 && vj.every(x => x.rol === 'jefe') && Math.round(vj.reduce((n, x) => n + x.monto, 0)) === 1000, 'jefe: 0.5 % propio ' + canal)
  }
})
import { filasDetalle, COLUMNAS_DETALLE } from '../src/lib/comisiones-detalle'
test('cuadro de detalle por venta: exclusivo 70/30 y multiproducto 100 %', () => {
  const mk = (id: string, canal: string, extra: any = {}) => ({ id, fecha_minuta: '2026-11-10', canal, precio_minuta: 200000, vendedor_id: 'a', inicial_completa: true, inicial_monto: 20000, ...extra })
  const vs: any[] = [mk('e1', 'exclusivo', { fecha_desembolso: '2026-12-05', cliente: 'Ana' }), mk('m1', 'multiproducto'), mk('e2', 'exclusivo', { firmo_minuta: false })]
  const tr = vs.flatMap(v => calcularVenta(v, P, E)); const f = filasDetalle(vs, tr, [], { a: 'A Asesor' })
  const g = (id: string) => f.find(x => x.venta_id === id)!.valores
  assert.equal(f[0].valores.length, COLUMNAS_DETALLE.length)
  assert.equal(g('e1')[9], 800); assert.equal(g('e1')[11], 560); assert.equal(g('e1')[14], 240); assert.equal(g('e1')[13], 'Sí'); assert.equal(g('e1')[6], 169491.53); assert.equal(g('e1')[8], 10)
  assert.equal(g('m1')[11], 800); assert.equal(g('m1')[13], 'No'); assert.equal(g('m1')[14], 0)
  assert.equal(g('e2')[10], 'No'); assert.equal(g('e2')[11], 0)
})
