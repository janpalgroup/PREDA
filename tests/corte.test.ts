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

import { nivelEscala, tarifaEscala, RUBROS } from '../src/lib/comisiones'
test('escala por niveles: todo el mes vs cada venta; premios suman a la medida de monto', () => {
  const esc: any = { activa: true, medida: 'cantidad', aplicacion: 'todo_mes', unidad: 'monto', niveles: [{ desde: 1, asesor: 300, supervisor: 50, jefe: 20 }, { desde: 4, asesor: 450, supervisor: 60, jefe: 30 }, { desde: 7, asesor: 600, supervisor: 70, jefe: 40 }] }
  const vs = Array.from({ length: 5 }, (_, i) => ({ id: 'v' + i, fecha: '2026-12-0' + (i + 1), monto: 100000 }))
  assert.equal(tarifaEscala(esc, vs, 'v0')!.nivel.asesor, 450)                              // todo el mes al nivel alcanzado (5 ventas → nivel 4+)
  assert.equal(tarifaEscala({ ...esc, aplicacion: 'marginal' }, vs, 'v0')!.nivel.asesor, 300)  // la 1.ª venta se queda en su nivel
  assert.equal(tarifaEscala({ ...esc, aplicacion: 'marginal' }, vs, 'v3')!.nivel.asesor, 450)  // la 4.ª sube
  assert.equal(nivelEscala(esc, 0), null); assert.equal(tarifaEscala({ ...esc, activa: false }, vs, 'v0'), null)
  const m: any = { ...esc, medida: 'monto', niveles: [{ desde: 0, asesor: 1, supervisor: 0, jefe: 0 }, { desde: 600000, asesor: 2, supervisor: 0, jefe: 0 }] }
  assert.equal(tarifaEscala(m, vs, 'v0')!.nivel.asesor, 1); assert.equal(tarifaEscala(m, vs, 'v0', 100000)!.nivel.asesor, 2)   // un premio que computa lo sube de nivel
  assert.equal(RUBROS.automotriz.esquema.modo, 'pago_total'); assert.equal(RUBROS.fondos_colectivos.esquema.modo, 'certificado'); assert.ok(RUBROS.tecnologia && RUBROS.consumo_masivo)
})
test('premio se rotula Premio y bono Bono', () => {
  const P: any = { a: { id: 'a', puesto_comercial: 'asesor' } }
  const t = calcularVenta({ id: 'x', fecha_minuta: '2026-12-03', canal: 'multiproducto', precio_minuta: 118000, vendedor_id: 'a', inicial_completa: true, bonos_extra: [{ concepto: 'Viaje', monto: 500, tipo: 'premio' }, { concepto: 'Meta', monto: 100 }] } as any, P, ESQUEMA_INMOBILIARIA)
  assert.ok(t.some(x => x.concepto === 'Premio: Viaje')); assert.ok(t.some(x => x.concepto === 'Bono: Meta'))
})

test('modo pago total (automotriz): comisión al pagar el 100 %, escala por niveles, manual y supervisor', () => {
  const esc: any = { activa: true, medida: 'cantidad', aplicacion: 'todo_mes', unidad: 'monto', niveles: [{ desde: 1, asesor: 300, supervisor: 50, jefe: 20 }, { desde: 3, asesor: 450, supervisor: 60, jefe: 30 }] }
  const EA: any = { ...ESQUEMA_INMOBILIARIA, modo: 'pago_total', escala: esc, catalogo_bonos: [{ id: 'p1', nombre: 'Viaje', monto: 500, tipo: 'premio', computa_nivel: true }] }
  const P: any = { a: { id: 'a', puesto_comercial: 'asesor', supervisor_id: 's' }, s: { id: 's', puesto_comercial: 'supervisor', supervisor_id: 'g' }, g: { id: 'g', puesto_comercial: 'gerente' } }
  const mk = (id: string, d: string, extra: any = {}): any => ({ id, fecha_minuta: d, canal: 'exclusivo', precio_minuta: 118000, vendedor_id: 'a', inicial_completa: false, firmo_minuta: false, ...extra })
  const vs = [mk('1', '2026-12-02', { fecha_desembolso: '2026-12-10' }), mk('2', '2026-12-05'), mk('3', '2026-12-09')]
  const t = calcularVenta(vs[0], P, EA, {}, vs)
  const m = (b: string) => t.filter(x => x.beneficiario_id === b).reduce((s, x) => s + x.monto, 0)
  assert.equal(m('a'), 450); assert.equal(m('s'), 60); assert.equal(m('g'), 30)             // 3 ventas en el mes → nivel 2 para todo el mes
  assert.equal(t.find(x => x.beneficiario_id === 'a')!.fecha_pago, '2026-12-31')            // pagada al 100 % el 10 → corte → fin de mes
  assert.ok(calcularVenta(vs[1], P, EA, {}, vs)[0].pendiente)                                // sin fecha de pago total → pendiente (sin importar «firmó minuta»)
  const man = calcularVenta({ ...vs[0], comision_manual: 1000, comision_sup_manual: 0 } as any, P, EA, {}, vs)
  assert.equal(man.filter(x => x.beneficiario_id === 'a').reduce((s, x) => s + x.monto, 0), 1000); assert.equal(man.filter(x => x.beneficiario_id === 's').length, 0)
  const conPremio = [...vs.slice(0, 2), mk('3', '2026-12-09', { bonos_extra: [{ concepto: 'Viaje', monto: 500, bono_id: 'p1', tipo: 'premio' }] })]
  assert.equal(calcularVenta(conPremio[0], P, { ...EA, escala: { ...esc, medida: 'monto', niveles: [{ desde: 0, asesor: 100, supervisor: 0, jefe: 0 }, { desde: 354500, asesor: 200, supervisor: 0, jefe: 0 }] } }, {}, conPremio).find(x => x.beneficiario_id === 'a')!.monto, 200)   // 3 × 118 000 sin IGV…
  const pct = calcularVenta(vs[0], P, { ...EA, escala: undefined, pct_asesor: 1, pct_supervisor: 0.5, pct_jefe: 0.25 }, {}, vs)
  assert.equal(pct.find(x => x.beneficiario_id === 'a')!.monto, 1000); assert.equal(pct.find(x => x.beneficiario_id === 's')!.monto, 500)   // base sin IGV 100 000
})

test('fondos colectivos: la comisión nace al pagar la inscripción al 100 % y se paga en ciclos configurables', () => {
  const EC: any = { ...ESQUEMA_INMOBILIARIA, modo: 'certificado', igv_pct: 0, pct_asesor: 1, pct_supervisor: 0, certificados: [{ id: 'c1', plan: 'Plan 60', valor: 40000, comision_pct: 2 }], cert_parte1_pct: 50, cert_parte1_mes: 1, cert_parte1_dia: 15, cert_parte2_mes: 2, cert_parte2_dia: 0 }
  const P: any = { a: { id: 'a', puesto_comercial: 'asesor' } }
  const v: any = { id: 'x', fecha_minuta: '2026-12-03', canal: 'exclusivo', precio_minuta: 40000, unidad: 'Plan 60', vendedor_id: 'a', inicial_completa: false, fecha_desembolso: '2026-12-20' }
  const f = (e: any, vv: any = v) => calcularVenta(vv, P, e, {}, [vv]).filter(x => x.tramo !== 'bono').map(x => [x.tramo, x.monto, x.fecha_pago])
  assert.deepEqual(f(EC), [['firma', 400, '2027-01-15'], ['desembolso', 400, '2027-02-28']])      // 2 % de 40 000 = 800: 1.ª al siguiente ciclo, 2.ª al siguiente
  assert.deepEqual(f({ ...EC, cert_parte1_pct: 100, cert_parte1_mes: 0, cert_parte1_dia: 0 }), [['firma', 800, '2026-12-31']])   // todo a fin del mismo mes
  assert.deepEqual(f({ ...EC, cert_parte1_pct: 0 }), [['desembolso', 800, '2027-02-28']])
  const pend = calcularVenta({ ...v, fecha_desembolso: null }, P, EC, {}, [v]).filter(x => x.tramo !== 'bono')
  assert.ok(pend.length === 2 && pend.every(x => !x.fecha_pago && x.pendiente))                    // sin inscripción pagada al 100 % → pendiente
  assert.equal(calcularVenta({ ...v, unidad: 'otro' }, P, EC, {}, [v]).filter(x => x.tramo !== 'bono').reduce((s, x) => s + x.monto, 0), 400)   // fuera de tabla → % del asesor (1 %)
})
