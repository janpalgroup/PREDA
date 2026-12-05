import test from 'node:test'
import assert from 'node:assert/strict'
import { unicos, canonico } from '../src/lib/catalogo-texto'
test('COMERCIAL y Comercial son la misma área', () => {
  assert.deepEqual(unicos(['Comercial', 'COMERCIAL', 'comercial ', 'Ventas']), ['Comercial', 'Ventas'])
  assert.equal(canonico('COMERCIAL', ['Comercial', 'Comercial']), 'Comercial')
  assert.equal(canonico('  nueva  área ', ['Comercial']), 'nueva área')
  assert.equal(canonico('administracion', ['Administración']), 'Administración')
})
