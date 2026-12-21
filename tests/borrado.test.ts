import test from 'node:test'
import assert from 'node:assert/strict'
import { clasificarUsuarios, borrarPorFases } from '../src/lib/borrado'
const us = [
  { id: 'a', rol: 'admin', empresas: [] }, { id: 'c1', rol: 'colaborador', empresas: ['E1'] }, { id: 'c2', rol: 'colaborador', empresas: ['E1', 'E2'] },
  { id: 'c3', rol: 'colaborador', empresas: ['E2'] }, { id: 's1', rol: 'supervisor', empresas: ['E1'] }, { id: 'v1', rol: 'analista', empresas: ['E1'] },
]
test('datos: elimina colaboradores/vinculados exclusivos, quita empresa a compartidos, no toca otras empresas', () => {
  const r = clasificarUsuarios(us, 'E1', 'datos', new Set(['s1']))
  assert.deepEqual(r.eliminar.sort(), ['c1', 's1']); assert.deepEqual(r.quitarEmpresa, ['c2'])
})
test('empresa: todos los no admin de la empresa', () => {
  const r = clasificarUsuarios(us, 'E1', 'empresa', new Set())
  assert.deepEqual(r.eliminar.sort(), ['c1', 's1', 'v1']); assert.deepEqual(r.quitarEmpresa, ['c2'])
})
test('empleados se borra al final, tras las demás tablas y solo de su empresa', async () => {
  const orden: string[] = []
  const db: any = { from: (t: string) => ({ delete: () => ({ eq: async (c: string, v: string) => { assert.equal(c, 'empresa_id'); assert.equal(v, 'E1'); await new Promise(r => setTimeout(r, t === 'preda_empleados' ? 0 : 5)); orden.push(t); return { count: 1, error: null } } }) }) }
  await borrarPorFases(db, ['preda_empleados', 'preda_asistencia', 'preda_planillas'], 'E1', ['preda_empleados'], () => {})
  assert.equal(orden[orden.length - 1], 'preda_empleados'); assert.equal(orden.length, 3)
})
import { esJefatura, calcularVenta } from '../src/lib/comisiones'
test('gerente (puesto) cuenta como jefatura y es distinto de jefe', () => {
  assert.equal(esJefatura({ puesto_comercial: 'gerente' }), true)
  assert.equal(esJefatura({ puesto_comercial: 'asesor', cargo: 'Asesor' }), false)
  assert.ok(typeof calcularVenta === 'function')
})
import { quitarDeEmpresa } from '../src/lib/borrado'
test('quitar de empresa: conserva otras empresas; sin empresas queda inactivo', () => {
  assert.deepEqual(quitarDeEmpresa(['E1', 'E2'], 'E1'), { empresas: ['E2'] })
  assert.deepEqual(quitarDeEmpresa(['E1'], 'E1'), { empresas: [], activo: false })
  assert.deepEqual(quitarDeEmpresa(['E2'], 'E1'), { empresas: ['E2'] })
})
import { nivelDe, ordenarPorNivel } from '../src/lib/nivel'
test('reporte: orden gerente, jefe, supervisor, asesor, otros', () => {
  const l = [{ apellidos: 'Z', cargo: 'Asesor de ventas', puesto_comercial: 'asesor' }, { apellidos: 'Y', cargo: 'Contador' }, { apellidos: 'A', puesto_comercial: 'supervisor' }, { apellidos: 'B', cargo: 'Jefe de ventas' }, { apellidos: 'C', cargo: 'Gerente General' }]
  assert.deepEqual(ordenarPorNivel(l).map(x => x.apellidos), ['C', 'B', 'A', 'Z', 'Y'])
  assert.equal(nivelDe({ puesto_comercial: 'gerente' }), 'gerente')
})
