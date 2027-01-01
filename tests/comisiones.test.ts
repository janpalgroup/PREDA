import test from 'node:test'
import assert from 'node:assert/strict'
import { ESQUEMA_INMOBILIARIA as E18, fechaPago, calcularVenta, bonosCuota } from '../src/lib/comisiones'
const E = { ...E18, igv_pct: 0 }   // las pruebas históricas usan montos brutos; abajo hay pruebas con IGV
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

test('la comisión de supervisión la cobra el supervisor del asesor aunque el proyecto tenga otro responsable (que solo es respaldo si el asesor no tiene supervisor)', () => {
  const v: any = { id: 'v7', fecha_minuta: '2026-11-02', canal: 'exclusivo', precio_minuta: 100000, vendedor_id: 'a', inicial_completa: true, proyecto_id: 'pj' }
  const t = calcularVenta(v, P, E, { pj: { id: 'pj', nombre: 'X', canal: 'exclusivo', responsable_id: 'j' } })
  assert.equal(t.filter(x => x.beneficiario_id === 's').reduce((s, x) => s + x.monto, 0), 100)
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
import { filasDetalle, COLUMNAS_DETALLE, IC } from '../src/lib/comisiones-detalle'
test('cuadro de detalle por venta: exclusivo 70/30 y multiproducto 100 %', () => {
  const mk = (id: string, canal: string, extra: any = {}) => ({ id, fecha_minuta: '2026-11-10', canal, precio_minuta: 200000, vendedor_id: 'a', inicial_completa: true, inicial_monto: 20000, ...extra })
  const vs: any[] = [mk('e1', 'exclusivo', { fecha_desembolso: '2026-12-05', cliente: 'Ana' }), mk('m1', 'multiproducto'), mk('e2', 'exclusivo', { firmo_minuta: false })]
  const tr = vs.flatMap(v => calcularVenta(v, P, E)); const f = filasDetalle(vs, tr, [], { a: 'A Asesor' })
  const g = (id: string) => f.find(x => x.venta_id === id && x.valores[IC.persona] === 'A Asesor')!.valores
  assert.equal(f[0].valores.length, COLUMNAS_DETALLE.length)
  assert.equal(g('e1')[IC.total], 800); assert.equal(g('e1')[IC.montoMin], 560); assert.equal(g('e1')[IC.montoDes], 240); assert.equal(g('e1')[IC.siMin], 'Sí'); assert.equal(g('e1')[IC.siDes], 'Sí'); assert.equal(g('e1')[IC.sinIgv], 169491.53); assert.equal(g('e1')[IC.pctIni], 10); assert.equal(g('e1')[IC.mes], 'Noviembre'); assert.equal(g('e1')[IC.anio], 2026)
  assert.equal(g('m1')[IC.montoMin], 800); assert.equal(g('m1')[IC.siDes], 'No'); assert.equal(g('m1')[IC.montoDes], 0)
  assert.ok(Number(g('e1')[IC.num]) >= 1 && g('e1')[IC.num] !== g('m1')[IC.num])
  assert.equal(g('e2')[IC.siMin], 'No'); assert.equal(g('e2')[IC.montoMin], 0)
})

test('la comisión se calcula sobre el valor SIN IGV: asesor 0.4 %, supervisor 0.1 %, supervisor que vende 0.5 % y nadie más', () => {
  const v: any = { id: 'g1', fecha_minuta: '2026-11-10', canal: 'multiproducto', precio_minuta: 118000, vendedor_id: 'a', inicial_completa: true }
  const t = calcularVenta(v, P, E18); const suma = (id: string) => Math.round(t.filter(x => x.beneficiario_id === id).reduce((c, x) => c + x.monto, 0) * 100) / 100
  assert.equal(suma('a'), 400); assert.equal(suma('s'), 100)   // 100 000 sin IGV × 0.4 % y × 0.1 %
  const w = calcularVenta({ ...v, id: 'g2', vendedor_id: 's' }, P, E18); assert.equal(w.length, 1); assert.equal(w[0].beneficiario_id, 's'); assert.equal(w[0].monto, 500)
  const x = calcularVenta({ ...v, id: 'g3', vendedor_id: 'j' }, P, E18); assert.equal(x.length, 1); assert.equal(x[0].monto, 500)
})
test('cuadro: primero supervisor/jefe (propias y por ventas de sus asesores, con origen) y luego asesores', () => {
  const vs: any[] = [{ id: 'h1', fecha_minuta: '2026-11-10', canal: 'multiproducto', precio_minuta: 118000, vendedor_id: 'a', inicial_completa: true, cliente: 'C1' }, { id: 'h2', fecha_minuta: '2026-11-05', canal: 'multiproducto', precio_minuta: 118000, vendedor_id: 's', inicial_completa: true, cliente: 'C2' }]
  const tr = vs.flatMap(v => calcularVenta(v, P, E18)); const f = filasDetalle(vs, tr, [], { a: 'Asesor', s: 'Sup', j: 'Jefe' }, 18, { a: 'asesor', s: 'supervisor', j: 'jefe' })
  assert.deepEqual(f.map(x => x.valores[IC.persona]), ['Sup', 'Sup', 'Asesor']); assert.equal(f[0].valores[IC.cliente], 'C2')
  assert.ok(/por la venta de Asesor/.test(String(f[1].valores[IC.coment])))
})

import { pagoCercano, finDeMes, filasDePago } from '../src/lib/comisiones-detalle'
test('fecha de pago más cercana y filtro de pagos por fecha (15 / fin de mes)', () => {
  assert.deepEqual(pagoCercano('2026-12-10'), { mes: '2026-12', fecha: '2026-12-15' })
  assert.deepEqual(pagoCercano('2026-12-16'), { mes: '2026-12', fecha: '2026-12-31' })
  assert.equal(finDeMes('2026-02'), '2026-02-28')
  const vs: any[] = [{ id: 'p1', fecha_minuta: '2026-11-20', canal: 'multiproducto', precio_minuta: 118000, vendedor_id: 'a', inicial_completa: true, cliente: 'X' }, { id: 'p2', fecha_minuta: '2026-12-03', canal: 'multiproducto', precio_minuta: 118000, vendedor_id: 'a', inicial_completa: true, cliente: 'Y' }]
  const Pn: any = { a: { id: 'a', puesto_comercial: 'asesor' } }; const tr = vs.flatMap(v => calcularVenta(v, Pn, E18)); const f = filasDetalle(vs, tr, [], { a: 'Asesor' }, 18)
  const d15 = filasDePago(f, '2026-12-15'), dFin = filasDePago(f, '2026-12-31')
  assert.equal(d15.length, 1); assert.equal(d15[0].fila.valores[IC.cliente], 'X'); assert.equal(d15[0].aPagar, 400)
  assert.equal(dFin.length, 1); assert.equal(dFin[0].fila.valores[IC.cliente], 'Y')
})
