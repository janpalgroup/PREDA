import test from 'node:test'
import assert from 'node:assert/strict'
import { armarConsultas, puntuarOferta, limpiarPerfil, etiquetaAfinidad } from '../src/lib/precision'
const p = limpiarPerfil({ titulo_principal: 'Jefe de Ventas', equivalentes: ['Gerente Comercial', 'Jefe Comercial'], relacionados: ['Ejecutivo de Cuentas Clave'], habilidades: ['CRM', 'Negociación', 'Excel', 'Liderazgo de equipos'], anios: 10, nivel: 'jefatura' }, 'x')
test('consultas por nivel y límites', () => {
  const c = armarConsultas(p, ['Jefe de Ventas'], [1, 2, 3, 4]); assert.equal(c[0].nivel, 1); assert.ok(c[0].q.includes('CRM')); assert.ok(c.some(x => x.nivel === 4)); assert.ok(c.length <= 6)
  assert.ok(armarConsultas(p, [], [2]).every(x => x.nivel === 2))
})
test('afinidad: título + habilidades + nivel', () => {
  const buena = puntuarOferta(p, { titulo: 'Jefe de Ventas', descripcion: 'Manejo de CRM, negociación y Excel avanzado' })
  const mala = puntuarOferta(p, { titulo: 'Practicante de Ventas', descripcion: 'Apoyo administrativo' })
  assert.ok(buena.score >= 80, 'buena ' + buena.score); assert.ok(mala.score < 40, 'mala ' + mala.score); assert.deepEqual(buena.coincidencias.sort(), ['CRM', 'Excel', 'Negociación'].sort()); assert.equal(etiquetaAfinidad(85), 'Alta')
})
