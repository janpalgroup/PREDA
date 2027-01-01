import test from 'node:test'
import assert from 'node:assert/strict'
import { construirRespaldo, respaldoLibro } from '../src/lib/respaldo-libro'
const T: any = {
  preda_empleados: [{ id: 'e1', empresa_id: 'E', apellidos: 'Pérez', nombres: 'Ana', dni: '1', estado: 'activo', cargo: 'Asesora', area: 'Comercial', fecha_ingreso: '2024-03-05', sueldo_basico: 1500, usuario_id: 'u1', datos_extra: { hijos: [{ nombre: 'Luis', fecha_nacimiento: '2020-01-02' }], departamento: 'Lima' } }],
  preda_asistencia: [{ id: 'a1', empresa_id: 'E', empleado_id: 'e1', fecha: '2026-12-01', tipo: 'cumpleanos', justificado: true }],
  preda_planillas: [{ id: 'p1', empresa_id: 'E', periodo: '2026-11', tipo: 'mensual', totales: { neto: 1200 } }],
  preda_planilla_lineas: [{ id: 'l1', empresa_id: 'E', planilla_id: 'p1', empleado_id: 'e1', neto: 1200, ingresos: [{ concepto: 'Sueldo', monto: 1500 }] }],
}
const db: any = { from: (t: string) => { const rows = T[t] || []; const q: any = { select: () => q, eq: () => q, range: async () => ({ data: rows }), then: (r: any) => r({ data: t === 'preda_usuarios' ? [{ id: 'u1', nombre: 'Ana', email: 'a@x.pe', rol: 'colaborador', activo: true, permisos: null, empresas: ['E'] }, { id: 'u2', nombre: 'Otro', email: 'o@x.pe', rol: 'analista', activo: true, empresas: ['OTRA'] }] : t === 'preda_empresas' ? [{ id: 'E', nombre: 'Vibra' }] : [] }) }; return q } }
test('respaldo: hojas, nombres en vez de ids, accesos sin contraseñas', async () => {
  const { hojas } = await construirRespaldo(db, { id: 'E', nombre: 'Vibra' })
  const h = (n: string) => hojas.find(x => x.sheet === n)!
  assert.equal(h('Asistencia').filas[0][0], 'Pérez, Ana'); assert.ok(h('Asistencia').filas[0].includes('01-12-2026'))
  assert.equal(h('Planilla detalle').filas[0][0], '2026-11'); assert.ok(h('Planilla detalle').filas[0].includes('Sueldo: 1500'))
  assert.equal(h('Accesos').filas.length, 1); assert.ok(!JSON.stringify(h('Accesos')).includes('password'))
  assert.match(String(h('Tiempo de servicio').filas[0][7]), /años/); assert.equal(h('Familia (hijos)').filas[0][2], 'Luis')
  assert.ok(h('Empleados').cols.includes('Datos extra'))
  const buf = await respaldoLibro(db, { id: 'E', nombre: 'Vibra' }); assert.equal(buf.subarray(0, 2).toString(), 'PK'); require('fs').writeFileSync('/tmp/rb/r.xlsx', buf)
})
