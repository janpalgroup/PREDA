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
import { enlaceSocial } from '../src/lib/muro'
import { parseFacebook, parseInstagram, parseTikTok, guardarSecretos, leerSecretos } from '../src/lib/muro-redes'
test('enlaces sociales: incrustado por red, solo https', () => {
  assert.equal(enlaceSocial('https://www.instagram.com/p/Cabc123/')!.embed, 'https://www.instagram.com/p/Cabc123/embed')
  assert.equal(enlaceSocial('https://www.instagram.com/reel/XyZ_1/?igsh=1')!.embed, 'https://www.instagram.com/reel/XyZ_1/embed')
  assert.equal(enlaceSocial('https://www.tiktok.com/@vibra/video/7123456789012345678')!.embed, 'https://www.tiktok.com/embed/v2/7123456789012345678')
  assert.equal(enlaceSocial('https://vm.tiktok.com/ZM123/')!.embed, null)
  assert.match(enlaceSocial('https://www.facebook.com/vibra/posts/123')!.embed!, /plugins\/post\.php\?href=https%3A%2F%2Fwww\.facebook\.com/)
  assert.equal(enlaceSocial('http://instagram.com/p/x/'), null); assert.equal(enlaceSocial('https://evil.com/instagram.com/p/x/'), null); assert.equal(enlaceSocial('javascript:alert(1)'), null)
})
test('importación: parsers y secretos cifrados', () => {
  assert.equal(parseFacebook({ data: [{ id: '1_2', message: 'Hola', created_time: '2026-12-01T10:00:00+0000', permalink_url: 'https://www.facebook.com/x/posts/2' }, { id: 'sin-enlace' }] }).length, 1)
  assert.equal(parseInstagram({ data: [{ id: '9', caption: 'c', permalink: 'https://www.instagram.com/p/a/', timestamp: '2026-12-01T10:00:00+0000' }] })[0].red, 'instagram')
  assert.equal(parseTikTok({ data: { videos: [{ id: '123456789012', share_url: 'https://www.tiktok.com/@v/video/123456789012', create_time: 1764590000 }] } })[0].enlace.includes('/video/123456789012'), true)
  const c = guardarSecretos({ token: 'SECRETO' }); assert.ok(!c.includes('SECRETO')); assert.deepEqual(leerSecretos(c), { token: 'SECRETO' })
})
import { felicitaciones, fraseDelDia, parseRss, urlSegura, paginaFacebookValida, textoTarjeta } from '../src/lib/muro-auto'
test('felicitaciones: cumpleaños, aniversario, bienvenida y privacidad', () => {
  const emps = [{ id: 'a', foto_perfil: 'p', estado: 'activo', nombres: 'Ana María', apellidos: 'Pérez Soto', area: 'Ventas', fecha_nacimiento: '1990-12-05', fecha_ingreso: '2022-12-05' },
    { id: 'b', foto_perfil: 'p', estado: 'activo', nombres: 'Luis', apellidos: 'Díaz', fecha_nacimiento: '1990-12-05', fecha_ingreso: '2026-12-03', sin_felicitaciones: true },
    { id: 'c', foto_perfil: 'p', estado: 'activo', nombres: 'Rosa', apellidos: 'Gil', fecha_ingreso: '2026-12-03' }, { id: 'd', estado: 'baja', nombres: 'X', apellidos: 'Y', fecha_nacimiento: '1990-12-05' },
    { id: 'e', foto_perfil: 'x', estado: 'activo', nombres: 'Leap', apellidos: 'Z', fecha_nacimiento: '2000-02-29' }]
  const r = felicitaciones(emps, '2026-12-05'); const k = (id: string) => r.filter(x => x.empleado_id === id).map(x => x.kind).sort()
  assert.deepEqual(k('a'), ['aniversario', 'cumple']); assert.equal(r.find(x => x.kind === 'aniversario')!.anios, 4); assert.deepEqual(k('b'), []); assert.deepEqual(k('c'), ['bienvenida']); assert.deepEqual(k('d'), [])
  assert.deepEqual(felicitaciones(emps, '2027-02-28').filter(x => x.empleado_id === 'e').map(x => x.kind), ['cumple'])
  assert.deepEqual(felicitaciones([{ id: 'z', estado: 'activo', nombres: 'Sin', apellidos: 'Foto', fecha_nacimiento: '1990-12-05' }], '2026-12-05'), [])   // sin foto no se publica
  assert.match(textoTarjeta(r[0]).titulo, /Ana Pérez/); assert.ok(fraseDelDia('2026-12-05').length > 10)
})
test('RSS y seguridad de direcciones', () => {
  const x = '<rss><channel><item><title><![CDATA[Buena noticia &amp; más]]></title><link>https://sitio.pe/n1</link><pubDate>Fri, 05 Dec 2026 10:00:00 GMT</pubDate><description>&lt;p&gt;Resumen &lt;b&gt;ok&lt;/b&gt;&lt;/p&gt;</description></item><item><title>sin https</title><link>http://x.pe/a</link></item></channel></rss>'
  const r = parseRss(x); assert.equal(r.length, 1); assert.equal(r[0].titulo, 'Buena noticia & más'); assert.equal(r[0].resumen, 'Resumen ok')
  assert.equal(parseRss('<feed><entry><title>T</title><link href="https://a.pe/x"/><updated>2026-12-01T00:00:00Z</updated></entry></feed>')[0].enlace, 'https://a.pe/x')
  for (const u of ['http://a.pe/rss', 'https://localhost/x', 'https://127.0.0.1/x', 'https://169.254.169.254/latest', 'https://intranet/x', 'https://a.internal/x', 'https://a.pe:8443/x', 'https://[::1]/x']) assert.equal(urlSegura(u), false, u)
  assert.ok(urlSegura('https://www.andina.pe/rss.xml')); assert.ok(paginaFacebookValida('https://www.facebook.com/pandero')); assert.ok(!paginaFacebookValida('https://evil.com/facebook.com'))
})
import { resumenPuntualidad, estadoRefrigerio } from '../src/lib/muro-puntualidad'
test('puntualidad: aparece 20 min después de la tolerancia; no expone a quienes no marcaron; exentos no cuentan', () => {
  const emps: any[] = [{ id: '1', nombres: 'Ana', apellidos: 'Pérez', area: 'Ventas' }, { id: '2', nombres: 'Luis', apellidos: 'Gil', area: 'Ventas' }, { id: '3', nombres: 'Eva', apellidos: 'Sol', area: 'RRHH' }, { id: '4', nombres: 'Vac', apellidos: 'X', area: 'RRHH' }]
  const ent = [{ empleado_id: '1', hora: '08:40:00' }, { empleado_id: '3', hora: '08:58:00' }]; const ex = new Set(['4'])
  assert.equal(resumenPuntualidad(emps, ent, [], ex, '09:20'), null); const r = resumenPuntualidad(emps, ent, [], ex, '09:26')!
  assert.equal(r.fase, 'manana'); assert.equal(r.total, 3); assert.equal(r.marcaron, 2); assert.equal(r.pct, 67); assert.equal(r.temprano[0].nombre, 'Ana Pérez'); assert.ok(!JSON.stringify(r).includes('Luis'))
  assert.equal(resumenPuntualidad(emps, ent, [{ empleado_id: '1', hora: '18:05' }], ex, '18:10')!.fase, 'cierre')
})
test('refrigerio: en curso, excedido y cierre con exceso', () => {
  assert.deepEqual(estadoRefrigerio([], 60, '13:00'), { estado: '', usados: 0 })
  assert.equal(estadoRefrigerio([{ tipo: 'refrigerio_inicio', hora: '13:00' }], 60, '13:30').estado, 'en')
  assert.deepEqual(estadoRefrigerio([{ tipo: 'refrigerio_inicio', hora: '13:00' }], 60, '14:10'), { estado: 'excedido', usados: 70 })
  assert.equal(estadoRefrigerio([{ tipo: 'refrigerio_inicio', hora: '13:00' }, { tipo: 'refrigerio_fin', hora: '14:05' }], 60, '15:00').estado, 'exceso')
  assert.equal(estadoRefrigerio([{ tipo: 'refrigerio_inicio', hora: '13:00' }, { tipo: 'refrigerio_fin', hora: '13:55' }], 60, '15:00').estado, 'ok')
})

import { diaAnterior, MOTIVOS_FALTA } from '../src/lib/faltas-auto'
test('faltas pendientes: dia anterior y motivos', () => {
  assert.equal(diaAnterior('2026-12-01'), '2026-11-30'); assert.equal(diaAnterior('2026-03-01', 2), '2026-02-27')
  assert.equal(MOTIVOS_FALTA.injustificada.tipo, 'falta'); assert.equal(MOTIVOS_FALTA.injustificada.justificado, false)
  assert.ok(MOTIVOS_FALTA.internet.pideHora && MOTIVOS_FALTA.olvido.pideHora)
})
