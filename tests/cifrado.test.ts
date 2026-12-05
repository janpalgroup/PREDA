import test from 'node:test'
import assert from 'node:assert/strict'
import { cifrarCampos, descifrarCampos, descifrar } from '../src/lib/cifrado'
test('cifrado de campos sensibles', () => {
  const o = cifrarCampos({ dni: '123', discapacidad: 'Sí', condicion_relevante: 'asma' })
  assert.equal(o.dni, '123'); assert.ok(o.discapacidad.startsWith('enc1:')); assert.notEqual(o.condicion_relevante, 'asma')
  assert.deepEqual(descifrarCampos(o), { dni: '123', discapacidad: 'Sí', condicion_relevante: 'asma' })
  assert.equal(descifrar('enc1:corrupto'), '')
})
