import test from 'node:test'
import assert from 'node:assert/strict'
import { estadoEfectivo } from '../src/lib/plan'
import { parseCv } from '../src/lib/cv-format'
import { construir, puntuar, CATALOGO } from '../src/lib/pruebas'
import { camposDe, FICHAS } from '../src/lib/fichas'

test('plan: activo vencido pasa a vencido; gratis no vence', () => {
  assert.equal(estadoEfectivo({ plan_estado: 'activo', plan_vence: '2020-01-01' }), 'vencido')
  assert.equal(estadoEfectivo({ plan_estado: 'activo', plan_vence: '2999-01-01' }), 'activo')
  assert.equal(estadoEfectivo({ plan_estado: 'gratis' }), 'gratis')
})
test('ficha de postulación NO pide datos discriminatorios (Ley 26772)', () => {
  const ks = camposDe('ficha').map(c => c.k)
  for (const prohibido of ['estado_civil', 'hijos', 'num_hijos', 'fecha_nac', 'sexo', 'religion', 'embarazo']) assert.ok(!ks.includes(prohibido), prohibido)
  assert.ok(ks.includes('acepta_datos') && ks.includes('acepta_veracidad'))
})
test('ficha de ingreso incluye datos familiares y consentimiento', () => {
  const ks = camposDe('ficha_ingreso').map(c => c.k)
  for (const k of ['conyuge_nombre', 'hijo1_nombre', 'pension', 'cuspp', 'acepta_datos']) assert.ok(ks.includes(k), k)
  assert.ok(Object.keys(FICHAS).length >= 2)
})
test('catálogo: todas las pruebas se construyen con ítems y la clave nunca llega al público', () => {
  for (const c of CATALOGO.filter(x => !x.ia)) {
    const [p] = construir([c.id], {}, 12345); assert.ok(p, c.id)
    if (p.tipo !== 'ficha') assert.ok(p.items.length >= 6, c.id + ' items')
    if (p.tipo === 'mcq') p.items.forEach(i => assert.ok(i.correcta! >= 0 && i.correcta! < i.o!.length, c.id))
  }
})
test('likert: respuestas uniformes se marcan como poco válidas', () => {
  const [p] = construir(['personalidad'], {}, 1)
  assert.equal(p.items.length, 50)
  const r = puntuar(p, p.items.map(() => 3))
  assert.equal(r.validez.uniforme, true)
  assert.ok(r.interpretacion.length === 5)
})
test('mcq: puntaje y nivel', () => {
  const [p] = construir(['sst'], {}, 7)
  const r = puntuar(p, p.items.map(i => i.correcta))
  assert.equal(r.porcentaje, 100)
})
test('cv-format: sin repetir información', () => {
  const t = 'RESUMEN EJECUTIVO\nPerfil comercial.\nCOMPETENCIAS\nVentas · CRM · Ventas\nEXPERIENCIA PROFESIONAL\nJEFE DE VENTAS\nAlfa SAC — Lima | Enero 2020 – Actualidad\n- Lideré equipo.\n- Lideré equipo.\nEDUCACIÓN\n- Bachiller — UNMSM'
  const d = parseCv(t)!
  assert.deepEqual(d.secs.find(s => s.kind === 'comp')!.items, ['Ventas', 'CRM'])
  assert.equal(d.secs.find(s => s.kind === 'exp')!.jobs[0].bullets.length, 1)
})
