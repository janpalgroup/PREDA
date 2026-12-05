import test from 'node:test'
import assert from 'node:assert/strict'
import { mapaHeuristico, normalizarFila, aFecha, aNumero } from '../src/lib/importar-empleados'
test('fechas y números peruanos', () => {
  assert.equal(aFecha('15/03/2024'), '2024-03-15'); assert.equal(aFecha(45366), '2024-03-15'); assert.equal(aFecha('2024-03-15'), '2024-03-15'); assert.equal(aFecha('15-mar-2024'), '2024-03-15'); assert.equal(aFecha('xx'), null)
  assert.equal(aNumero('S/ 1,500.50'), 1500.5); assert.equal(aNumero('1.500,50'), 1500.5); assert.equal(aNumero(2500), 2500)
})
test('detecta columnas por nombre y por contenido', () => {
  const h = ['N°', 'APELLIDOS Y NOMBRES', 'Nro Documento', 'F. Ingreso', 'Sueldo Básico', 'Sist. Pensión', 'Col7', 'Col8']
  const filas = [[1, 'Quispe Rojas, Ana', '45678912', '01/02/2023', 'S/ 2,000.00', 'AFP Integra', 'ana@x.com', '987654321'], [2, 'Perez Diaz, Luis', '41234567', '15/03/2022', '1500', 'ONP', 'luis@x.com', '987000111']]
  const m = mapaHeuristico(h, filas); const v = Object.values(m)
  for (const k of ['nombre_completo', 'dni', 'fecha_ingreso', 'sueldo_basico', 'pension', 'email', 'telefono']) assert.ok(v.includes(k), 'falta ' + k)
})
test('normaliza una fila', () => {
  const r = normalizarFila({ nombre_completo: 'Quispe Rojas, Ana', dni: '45678912', fecha_ingreso: '01/02/2023', sueldo_basico: 'S/ 2,000.00', pension: 'AFP Integra', sexo: 'F', hijos: 2, num_hijos: 2, tipo_contrato: 'Plazo fijo', cargo: 'Asesor comercial' })
  assert.equal(r.errores.length, 0); assert.equal(r.fila.nombres, 'Ana'); assert.equal(r.fila.apellidos, 'Quispe Rojas'); assert.equal(r.fila.pension, 'AFP'); assert.equal(r.fila.afp, 'AFP Integra')
  assert.equal(r.fila.sueldo_basico, 2000); assert.equal(r.fila.fecha_ingreso, '2023-02-01'); assert.equal(r.fila.sexo, 'Femenino'); assert.equal(r.fila.asignacion_familiar, true); assert.equal(r.fila.puesto_comercial, 'asesor'); assert.equal(r.fila.tipo_contrato, 'plazo_fijo')
  assert.ok(normalizarFila({ nombres: 'X' }).errores.length >= 1)
})
