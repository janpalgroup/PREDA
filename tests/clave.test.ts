import test from 'node:test'
import assert from 'node:assert/strict'
import { validarClave } from '../src/lib/clave'
test('política de contraseñas', () => {
  assert.ok(validarClave('corta1A'))
  assert.ok(validarClave('todominusculas123'))
  assert.ok(validarClave('SinNumerosAquiXX'))
  assert.ok(validarClave('Password12345'))
  assert.equal(validarClave('MiClaveSegura26'), null)
})
