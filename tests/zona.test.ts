import test from 'node:test'
import assert from 'node:assert/strict'
import { clasificarZona, compatibilidadTotal, rangoDe } from '../src/lib/zona'
const sel = { departamento: 'Lima', provincia: 'Lima', distritos: ['Miraflores', 'San Isidro'] }
test('zona: distrito elegido', () => { assert.equal(clasificarZona('San Isidro, Lima, Perú', sel).zona, 'zona'); assert.equal(clasificarZona('Miraflores', sel).zona, 'zona') })
test('otra: distrito distinto o departamento distinto', () => {
  assert.equal(clasificarZona('Ate, Lima', sel).zona, 'otra'); assert.equal(clasificarZona('Arequipa, Perú', sel).zona, 'otra')
  assert.equal(clasificarZona('San Juan de Lurigancho', sel).zona, 'otra') })
test('sin dato: solo «Lima, Perú» no basta cuando hay distritos', () => { assert.equal(clasificarZona('Lima, Perú', sel).zona, 'sin_dato'); assert.equal(clasificarZona('', sel).zona, 'sin_dato') })
test('sin distritos: provincia completa', () => { const s = { departamento: 'Lima', provincia: 'Lima', distritos: [] }; assert.equal(clasificarZona('Lima, Perú', s).zona, 'zona'); assert.equal(clasificarZona('Cusco', s).zona, 'otra') })
test('departamento sin provincia', () => { assert.equal(clasificarZona('Arequipa', { departamento: 'Arequipa' }).zona, 'zona'); assert.equal(clasificarZona('Cusco', { departamento: 'Arequipa' }).zona, 'otra') })
test('compatibilidad y rangos', () => { assert.equal(compatibilidadTotal(100, 'zona', 1), 100); assert.ok(compatibilidadTotal(80, 'otra', 40) < 60); assert.equal(rangoDe(92), '90-100'); assert.equal(rangoDe(75), '75-89'); assert.equal(rangoDe(40), '<60') })
import { seleccionarNuevas, armarCorreoAlerta } from '../src/lib/alertas-empleo'
test('alertas: solo nuevas, compatibles y de la zona', () => {
  const of = [{ link_postular: 'a', compatibilidad: 90, zona: 'zona' }, { link_postular: 'b', compatibilidad: 95, zona: 'otra' }, { link_postular: 'c', compatibilidad: 50, zona: 'zona' }, { link_postular: 'd', compatibilidad: 80, zona: 'sin_dato' }]
  assert.deepEqual(seleccionarNuevas(of, ['d'], 70).map(o => o.link_postular), ['a'])
  assert.ok(armarCorreoAlerta([{ titulo: '<b>X</b>', link_postular: 'https://x', compatibilidad: 80, plataforma: 'P' }], 'u').includes('&lt;b&gt;'))
})
