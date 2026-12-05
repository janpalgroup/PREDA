import test from 'node:test'
import assert from 'node:assert/strict'
import { PLANTILLAS, rellenar } from '../src/lib/rrhh-plantillas'
import { pdfDocumento } from '../src/lib/pdf-documento'
const V: any = { nombres: 'Ana', apellidos: 'Pérez', dni: '1', direccion: 'x', distrito: 'y', cargo: 'c', area: 'a', sueldo: '1.00', sueldo_letras: 'uno', fecha_ingreso_larga: 'f', fecha_fin_larga: 'f', fecha_larga: 'f', ciudad: 'Lima', empresa_nombre: 'E', empresa_ruc: '2', empresa_domicilio: 'd', rep_nombre: 'r', rep_dni: '3', horario_ingreso: '09:00', horario_salida: '18:00', refrigerio: '60 minutos', movilidad_texto: 'm', regimen: 'g', jornada: 8, detalle: '' }
test('contratos completos con cláusulas clave', () => {
  const c = PLANTILLAS.find(p => p.clave === 'contrato_indeterminado')!.contenido
  for (const k of ['CONFIDENCIALIDAD', 'RESPONSABILIDADES DEL TRABAJADOR', 'RESPONSABILIDADES DEL EMPLEADOR', 'BENEFICIOS', 'DERECHOS', 'PLAZO']) assert.ok(c.toUpperCase().includes(k), k)
  assert.ok(!/\{\{(fecha_ingreso|fecha_fin)\}\}/.test(c))
})
test('contratos se rellenan sin variables huérfanas', () => {
  for (const p of PLANTILLAS.filter(p => p.categoria === 'contrato' && p.contenido.includes('CLÁUSULA'))) assert.ok(!/\{\{\w+\}\}/.test(rellenar(p.contenido, V)), p.clave)
})
test('pdf válido', async () => { const b = await pdfDocumento('T', 'T\n\nCLÁUSULA PRIMERA — X. texto'); assert.equal(b.subarray(0, 4).toString(), '%PDF') })
