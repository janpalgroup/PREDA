import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizarTel } from '../src/lib/whatsapp'
test('normaliza teléfonos peruanos', () => {
  assert.equal(normalizarTel('987 654 321'), '51987654321')
  assert.equal(normalizarTel('+51 987654321'), '51987654321')
  assert.equal(normalizarTel('12345'), null)
  assert.equal(normalizarTel(''), null)
})
