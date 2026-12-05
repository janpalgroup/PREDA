import test from 'node:test'
import assert from 'node:assert/strict'
import { videoEmbed, normalizarEncuesta, visibleParaArea } from '../src/lib/muro'
test('video: YouTube/Vimeo/Drive embebidos; solo https', () => {
  assert.equal(videoEmbed('https://youtu.be/dQw4w9WgXcQ').embed, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ')
  assert.match(videoEmbed('https://vimeo.com/123456').embed!, /player\.vimeo\.com\/video\/123456/)
  assert.equal(videoEmbed('http://youtu.be/dQw4w9WgXcQ').embed, null); assert.equal(videoEmbed('javascript:alert(1)').enlace, '')
})
test('encuesta válida y audiencia por área', () => {
  assert.equal(normalizarEncuesta({ pregunta: 'P', opciones: ['a'] }), null)
  assert.deepEqual(normalizarEncuesta({ pregunta: 'P', opciones: ['a', ' b ', ''], multiple: 1 })!.opciones, ['a', 'b'])
  assert.ok(visibleParaArea(null, 'X')); assert.ok(visibleParaArea(['Comercial'], 'COMERCIAL')); assert.ok(!visibleParaArea(['Comercial'], 'Ventas'))
})
import { puedePublicar } from '../src/lib/muro'
test('publican gerencia/admin y personal de Marketing; RR.HH. y demás no', () => {
  assert.ok(puedePublicar('gerencia', null)); assert.ok(puedePublicar('admin_empresa', null))
  assert.ok(puedePublicar('colaborador', { area: 'MARKETING', cargo: 'Asistente' })); assert.ok(puedePublicar('colaborador', { area: 'Comercial', cargo: 'Practicante de Márketing' }))
  assert.ok(puedePublicar('analista', { area: 'Mercadeo', cargo: 'Jefe' }))
  assert.ok(!puedePublicar('planillero', { area: 'RR.HH.', cargo: 'Analista' })); assert.ok(!puedePublicar('colaborador', { area: 'Comercial', cargo: 'Asesor' })); assert.ok(!puedePublicar('colaborador', null))
})
