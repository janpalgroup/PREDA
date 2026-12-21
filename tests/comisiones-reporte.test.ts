import test from 'node:test'
import assert from 'node:assert/strict'
import { calcularVenta, desembolsoEstimado, ESQUEMA_INMOBILIARIA as EI } from '../src/lib/comisiones'
import { filasReporte } from '../src/lib/comisiones-reporte'
const ESQUEMA_INMOBILIARIA = { ...EI, igv_pct: 0 }
const personas: any = { a: { id: 'a', puesto_comercial: 'asesor', supervisor_id: 's' }, s: { id: 's', puesto_comercial: 'supervisor' } }
const venta: any = { id: 'v1', fecha_minuta: '2026-12-03', canal: 'exclusivo', precio_minuta: 100000, vendedor_id: 'a', inicial_completa: true, tipo_credito: 'ahorro_casa', plazo_meses: 6, inicial_monto: 10000, movilidad: 50, bonos_extra: [{ concepto: 'Meta', monto: 100 }] }
test('desembolso estimado: ahorro casa = minuta + meses; tradicional = null', () => {
  assert.equal(desembolsoEstimado(venta), '2027-06-03'); assert.equal(desembolsoEstimado({ ...venta, tipo_credito: 'tradicional' }), null)
  assert.equal(desembolsoEstimado({ fecha_minuta: '2026-08-31', tipo_credito: 'directo', plazo_meses: 6 }), '2027-02-28')
})
test('ahorro casa: desembolso queda pendiente con fecha estimada hasta registrar la real', () => {
  const t = calcularVenta(venta, personas, ESQUEMA_INMOBILIARIA)
  const d = t.find(x => x.tramo === 'desembolso' && x.beneficiario_id === 'a')!
  assert.equal(d.fecha_pago, null); assert.match(d.pendiente || '', /ahorro.*2027-06-03/)
  assert.ok(t.find(x => x.tramo === 'firma' && x.beneficiario_id === 'a')!.fecha_pago)
})
test('reporte horizontal: una fila por venta y persona, con bonos sumados y concepto', () => {
  const t = calcularVenta(venta, personas, ESQUEMA_INMOBILIARIA).map(x => ({ ...x, beneficiario: x.beneficiario_id === 'a' ? 'Ana' : 'Sol' }))
  const f = filasReporte(t, [venta], [], '2026-12', 'a')
  assert.equal(f.length, 1); const r = f[0]
  assert.equal(r.inicial_pct, 10); assert.equal(r.comision_total, 400)
  assert.equal(r.firma_monto, 280); assert.equal(r.desembolso_monto, 120)
  assert.equal(r.bonos, 100); assert.match(r.bonos_concepto, /Meta/)
  assert.equal(r.total_mes, 380)   // firma 280 + bono 100 en diciembre; desembolso pendiente
  assert.equal(filasReporte(t, [venta], [], '2026-12').length, 2)
})
import { hojaReporte } from '../src/lib/comisiones-xlsx'
test('Excel del reporte: se genera con encabezado azul/blanco y datos oscuros', async () => {
  const t = calcularVenta(venta, personas, ESQUEMA_INMOBILIARIA).map(x => ({ ...x, beneficiario: 'Ana' }))
  const f = filasReporte(t, [venta], [], '2026-12', 'a'); const h = hojaReporte(f, '2026-12')
  const m: any = await import('write-excel-file/node'); const w = m.default || m
  const buf = Buffer.from(await w(h.data, h.opciones).toBuffer())
  assert.equal(buf.subarray(0, 2).toString(), 'PK'); assert.ok(buf.length > 3000)
  assert.equal(h.data[0][0].backgroundColor, '#1F3A8A'); assert.equal(h.data[0][0].textColor, '#FFFFFF'); assert.equal(h.data[1][0].textColor, '#1F2937')
  assert.equal(h.data.length, f.length + 2)
  require('fs').writeFileSync('/tmp/muestra_reporte.xlsx', buf)
})
