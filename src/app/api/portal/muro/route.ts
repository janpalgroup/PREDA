import { NextRequest, NextResponse } from 'next/server'
import { getCtx, esCtx } from '@/lib/alcance'
import { usuarioActual } from '@/lib/usuario'
import { efectivos } from '@/lib/permisos'
import { auditar } from '@/lib/auditoria'
import { resumenPuntualidad } from '@/lib/muro-puntualidad'
import { unicos } from '@/lib/catalogo-texto'
import { generarAutomaticos } from '@/lib/muro-auto'
import { ahoraLima } from '@/lib/marcacion'
import { enlaceSocial, puedePublicar, TIPOS_POST, REACCIONES, videoEmbed, normalizarEncuesta, visibleParaArea } from '@/lib/muro'
export const dynamic = 'force-dynamic'
export const maxDuration = 30
const BUCKET = 'preda-muro'
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s })
// Muro: administran admin, administrador de empresa, gerencia y personal de Marketing (área o cargo); el resto ve, reacciona, vota y comenta (no puede modificar la publicación).
async function ctx() {
  const c = await getCtx(); if (!esCtx(c)) return { fallo: c as any }
  const u = await usuarioActual(c.admin, c.s.id); const rol = u?.rol || c.s.rol
  if (!efectivos(rol, u?.permisos).includes('portal:mi')) return { fallo: err('Sin permiso', 403) }
  const { data: yo } = await c.db.from('preda_empleados').select('id,nombres,apellidos,area,cargo').eq('empresa_id', c.eid).eq('usuario_id', c.s.id).maybeSingle()
  return { c, rol, yo, adm: puedePublicar(rol, yo), nombre: yo ? `${yo.nombres} ${yo.apellidos}`.trim() : (c.s.nombre || c.s.email || 'Usuario') }
}
async function subirImagenes(c: any, postId: string, imgs: any[]) {
  const rutas: string[] = []
  for (let i = 0; i < Math.min(imgs.length, 6); i++) {
    const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(imgs[i] || '')); if (!m) continue
    const buf = Buffer.from(m[1], 'base64'); if (buf.length < 500 || buf.length > 500 * 1024) throw new Error('Imagen demasiado grande (máx. 500 KB; se comprime automáticamente)')
    const path = `${c.eid}/${postId}/${Date.now()}_${i}.jpg`
    let up: any = await c.admin.storage.from(BUCKET).upload(path, buf, { contentType: 'image/jpeg' })
    if (up.error && /not found|bucket/i.test(up.error.message)) { await c.admin.storage.createBucket(BUCKET, { public: false }); up = await c.admin.storage.from(BUCKET).upload(path, buf, { contentType: 'image/jpeg' }) }
    if (up.error) throw new Error('No se pudo guardar la imagen: ' + up.error.message); rutas.push(path)
  }
  return rutas
}
async function puntualidad(c: any) {
  const { fecha, hora } = ahoraLima(); const dow = new Date(fecha + 'T12:00:00Z').getUTCDay(); if (dow === 0) return null
  const { data: emps } = await c.db.from('preda_empleados').select('id,nombres,apellidos,area,horario_ingreso,horario_salida,tolerancia_min').eq('empresa_id', c.eid).eq('estado', 'activo'); if (!emps?.length) return null
  const [{ data: ms }, { data: as }, { data: vs }] = await Promise.all([c.db.from('preda_marcaciones').select('empleado_id,hora,tipo').eq('empresa_id', c.eid).eq('fecha', fecha).in('tipo', ['entrada', 'salida']),
    c.db.from('preda_asistencia').select('empleado_id,tipo').eq('empresa_id', c.eid).eq('fecha', fecha).in('tipo', ['vacaciones', 'permiso', 'licencia', 'descanso_medico', 'cumpleanos', 'feriado', 'falta_justificada']), c.db.from('preda_vacaciones').select('empleado_id').eq('empresa_id', c.eid).neq('estado', 'cancelada').lte('desde', fecha).gte('hasta', fecha)])
  const ex = new Set<string>([...(as || []).map((x: any) => x.empleado_id), ...(vs || []).map((x: any) => x.empleado_id)])
  return resumenPuntualidad(emps, (ms || []).filter((m: any) => m.tipo === 'entrada'), (ms || []).filter((m: any) => m.tipo === 'salida'), ex, hora)
}
export async function GET(req: NextRequest) {
  const x = await ctx(); if (x.fallo) return x.fallo; const { c, adm, yo } = x as any; const u = req.nextUrl.searchParams
  const pid = u.get('comentarios')
  if (pid) { const { data } = await c.db.from('preda_muro_comentarios').select('id,usuario_id,autor_nombre,texto,created_at,oculto').eq('empresa_id', c.eid).eq('post_id', pid).order('created_at').limit(300)
    return NextResponse.json((data || []).filter((k: any) => adm || !k.oculto).map((k: any) => ({ ...k, mio: k.usuario_id === c.s.id, usuario_id: undefined }))) }
  const lec = u.get('lecturas')
  if (lec) { if (!adm) return err('Solo administración', 403); const { data: ls } = await c.db.from('preda_muro_lecturas').select('usuario_id,created_at').eq('empresa_id', c.eid).eq('post_id', lec)
    const { data: es } = await c.db.from('preda_empleados').select('nombres,apellidos,usuario_id,estado').eq('empresa_id', c.eid).eq('estado', 'activo'); const ley = new Set((ls || []).map((l: any) => l.usuario_id))
    return NextResponse.json({ leyeron: (es || []).filter((e: any) => ley.has(e.usuario_id)).map((e: any) => e.apellidos + ', ' + e.nombres), faltan: (es || []).filter((e: any) => !ley.has(e.usuario_id)).map((e: any) => e.apellidos + ', ' + e.nombres) }) }
  const antes = u.get('antes')
  let q = c.db.from('preda_muro_posts').select('*').eq('empresa_id', c.eid).eq('archivado', false).order('fijado', { ascending: false }).order('publicar_desde', { ascending: false }).limit(25)
  if (!adm) q = q.lte('publicar_desde', new Date().toISOString()).eq('revision', 'publicado')
  if (antes) q = q.lt('publicar_desde', antes)
  const { data: posts } = await q; const lista = (posts || []).filter((p: any) => adm || visibleParaArea(p.areas, yo?.area)); const ids = lista.map((p: any) => p.id)
  if (!ids.length) { let ar: string[] = []; if (adm) { const { data: es } = await c.db.from('preda_empleados').select('area').eq('empresa_id', c.eid).eq('estado', 'activo'); ar = unicos((es || []).map((e: any) => e.area)) } { const { data: fb } = await c.db.from('preda_muro_fuentes').select('nombre,url').eq('empresa_id', c.eid).eq('tipo', 'fb_pagina').eq('activo', true); return NextResponse.json({ posts: [], puntualidad: await puntualidad(c).catch(() => null), adm, areas: ar, fuentes_fb: fb || [], sin_leer: 0 }) } }
  const [rx, cm, vt, lc] = await Promise.all([
    c.db.from('preda_muro_reacciones').select('post_id,usuario_id,tipo').in('post_id', ids), c.db.from('preda_muro_comentarios').select('post_id').in('post_id', ids).eq('oculto', false),
    c.db.from('preda_muro_votos').select('post_id,usuario_id,opcion').in('post_id', ids), c.db.from('preda_muro_lecturas').select('post_id,usuario_id').in('post_id', ids)])
  const fotos: Record<string, string> = {}; const eids = [...new Set(lista.map((p: any) => p.tarjeta?.empleado_id).filter(Boolean))] as string[]
  if (eids.length) { const { data: fe } = await c.db.from('preda_empleados').select('id,foto_perfil').eq('empresa_id', c.eid).in('id', eids).not('foto_perfil', 'is', null); const ps = (fe || []).map((z: any) => z.foto_perfil); if (ps.length) { const { data: sg } = await c.admin.storage.from(BUCKET).createSignedUrls(ps, 3600); (fe || []).forEach((z: any, i: number) => { if (sg?.[i]?.signedUrl) fotos[z.id] = sg[i].signedUrl }) } }
  const out: any[] = []
  for (const p of lista) {
    const r = (rx.data || []).filter((z: any) => z.post_id === p.id), v = (vt.data || []).filter((z: any) => z.post_id === p.id), l = (lc.data || []).filter((z: any) => z.post_id === p.id)
    const cuenta: any = {}; r.forEach((z: any) => { cuenta[z.tipo] = (cuenta[z.tipo] || 0) + 1 })
    const votos = (p.encuesta?.opciones || []).map((_: any, i: number) => v.filter((z: any) => z.opcion === i).length)
    let imgs: string[] = []; if ((p.imagenes || []).length) { const { data: sg } = await c.admin.storage.from(BUCKET).createSignedUrls(p.imagenes, 3600); imgs = (sg || []).map((z: any) => z.signedUrl).filter(Boolean) }
    let vid: string | null = null; if (p.video_archivo) { const { data: sv } = await c.admin.storage.from(BUCKET).createSignedUrl(p.video_archivo, 7200); vid = sv?.signedUrl || null }
    const fotoT = p.tarjeta?.empleado_id ? fotos[p.tarjeta.empleado_id] || null : null
    out.push({ tarjeta: p.tarjeta ? { ...p.tarjeta, foto: fotoT } : null, video_archivo: vid, id: p.id, tipo: p.tipo, titulo: p.titulo, texto: p.texto, importante: p.importante, fijado: p.fijado, autor: p.autor_nombre, fecha: p.publicar_desde, programado: new Date(p.publicar_desde) > new Date(), revision: p.revision, origen: p.origen, red: p.red, social: p.enlace_social ? enlaceSocial(p.enlace_social) : null, pedir_lectura: p.pedir_lectura, comentarios_activos: p.comentarios_activos, areas: p.areas, imagenes: imgs, video: videoEmbed(p.video_url || '').embed, video_enlace: p.video_url || '',
      encuesta: p.encuesta ? { ...p.encuesta, votos, total: new Set(v.map((z: any) => z.usuario_id)).size, mis: v.filter((z: any) => z.usuario_id === c.s.id).map((z: any) => z.opcion), cerrada: !!p.encuesta.cierra && p.encuesta.cierra < new Date().toISOString().substring(0, 10) } : null,
      reacciones: cuenta, mi_reaccion: r.find((z: any) => z.usuario_id === c.s.id)?.tipo || null, comentarios: (cm.data || []).filter((z: any) => z.post_id === p.id).length, leido: l.some((z: any) => z.usuario_id === c.s.id), lecturas: adm ? l.length : undefined })
  }
  let areas: string[] = [], sin_foto: string[] = []; if (adm) { const { data: es } = await c.db.from('preda_empleados').select('area,nombres,apellidos,foto_perfil').eq('empresa_id', c.eid).eq('estado', 'activo'); areas = unicos((es || []).map((e: any) => e.area)); sin_foto = (es || []).filter((e: any) => !e.foto_perfil).map((e: any) => `${e.apellidos}, ${e.nombres}`) }
  const { data: fb } = await c.db.from('preda_muro_fuentes').select('nombre,url').eq('empresa_id', c.eid).eq('tipo', 'fb_pagina').eq('activo', true)
  return NextResponse.json({ posts: out, puntualidad: await puntualidad(c).catch(() => null), adm, areas, sin_foto, fuentes_fb: fb || [], sin_leer: out.filter(p => p.pedir_lectura && !p.leido).length })
}
export async function POST(req: NextRequest) {
  const x = await ctx(); if (x.fallo) return x.fallo; const { c, adm, nombre } = x as any; const b = await req.json().catch(() => ({})); const a = b.accion
  const post = async () => (await c.db.from('preda_muro_posts').select('*').eq('empresa_id', c.eid).eq('id', b.post_id || '').maybeSingle()).data
  if (a === 'mi-foto' || a === 'mi-privacidad') {
    const yo = (x as any).yo; if (!yo) return err('Su usuario no está vinculado a un empleado', 403)
    if (a === 'mi-privacidad') { await c.db.from('preda_empleados').update({ sin_felicitaciones: !!b.sin_felicitaciones }).eq('id', yo.id).eq('empresa_id', c.eid); return NextResponse.json({ ok: true }) }
    const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.imagen || '')); if (!m) return err('Imagen no válida'); const buf = Buffer.from(m[1], 'base64'); if (buf.length < 300 || buf.length > 150 * 1024) return err('La foto es demasiado grande')
    const path = `${c.eid}/perfil/${yo.id}.jpg`; let up: any = await c.admin.storage.from(BUCKET).upload(path, buf, { contentType: 'image/jpeg', upsert: true })
    if (up.error && /not found|bucket/i.test(up.error.message)) { await c.admin.storage.createBucket(BUCKET, { public: false }); up = await c.admin.storage.from(BUCKET).upload(path, buf, { contentType: 'image/jpeg', upsert: true }) }
    if (up.error) return err('No se pudo guardar la foto', 500); await c.db.from('preda_empleados').update({ foto_perfil: path }).eq('id', yo.id).eq('empresa_id', c.eid)
    try { await generarAutomaticos(c.db, c.eid, ahoraLima().fecha) } catch {}   // si hoy le corresponde una tarjeta, aparece al instante
    return NextResponse.json({ ok: true })
  }
  if (a === 'video-url') { // el navegador sube el video directo a Supabase (sin pasar por el servidor, que limita a 4,5 MB)
    if (!adm) return err('Solo Marketing y gerencia pueden publicar', 403)
    const tipo = String(b.tipo || ''); const ext = tipo === 'video/mp4' ? 'mp4' : tipo === 'video/webm' ? 'webm' : tipo === 'video/quicktime' ? 'mov' : ''
    if (!ext) return err('Formato no admitido: use MP4, WebM o MOV'); if (!(Number(b.size) > 0) || Number(b.size) > 45 * 1024 * 1024) return err('El video supera 45 MB. Comprímalo o publique el enlace de YouTube')
    const path = `${c.eid}/video/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`
    let r: any = await c.admin.storage.from(BUCKET).createSignedUploadUrl(path)
    if (r.error && /not found|bucket/i.test(r.error.message)) { await c.admin.storage.createBucket(BUCKET, { public: false }); r = await c.admin.storage.from(BUCKET).createSignedUploadUrl(path) }
    if (r.error) return err('No se pudo preparar la subida: ' + r.error.message, 500); return NextResponse.json({ url: r.data.signedUrl, path })
  }
  if (a === 'publicar' || a === 'editar') {
    if (!adm) return err('Solo Marketing y gerencia pueden publicar', 403)
    const texto = String(b.texto || '').trim().slice(0, 5000), titulo = String(b.titulo || '').trim().slice(0, 150); const enc = normalizarEncuesta(b.encuesta)
    if (!texto && !titulo && !enc && !(b.imagenes || []).length && !b.video_url && !b.enlace_social && !b.video_archivo) return err('Escriba algo para publicar')
    const video = b.video_url ? String(b.video_url).trim().slice(0, 400) : null; if (video && !/^https:\/\//i.test(video)) return err('El enlace del video debe comenzar con https://')
    const soc = b.enlace_social ? enlaceSocial(b.enlace_social) : null; if (b.enlace_social && !soc) return err('El enlace debe ser https:// de Facebook, Instagram o TikTok')
    const vp = b.video_archivo ? String(b.video_archivo) : null; if (vp && !vp.startsWith(c.eid + '/video/')) return err('Video no válido')
    const campos: any = { video_archivo: vp, enlace_social: soc ? soc.enlace : null, red: soc?.red || null, tipo: (TIPOS_POST as readonly string[]).includes(b.tipo) ? b.tipo : 'comunicado', titulo, texto, importante: !!b.importante, fijado: !!b.fijado, video_url: video, encuesta: enc, areas: Array.isArray(b.areas) && b.areas.length ? b.areas.map((z: any) => String(z).slice(0, 80)).slice(0, 30) : null,
      pedir_lectura: !!b.pedir_lectura, comentarios_activos: b.comentarios_activos !== false, updated_at: new Date().toISOString() }
    if (b.publicar_desde && !isNaN(+new Date(b.publicar_desde))) campos.publicar_desde = new Date(b.publicar_desde).toISOString()
    try {
      if (a === 'publicar') { const { data, error } = await c.db.from('preda_muro_posts').insert({ ...campos, empresa_id: c.eid, autor_id: c.s.id, autor_nombre: nombre }).select().single(); if (error) return err(error.message, 500)
        const rutas = await subirImagenes(c, data.id, b.imagenes || []); if (rutas.length) await c.db.from('preda_muro_posts').update({ imagenes: rutas }).eq('id', data.id)
        await auditar(c.db, c.s, 'muro_publicar', 'muro', data.id, { tipo: campos.tipo, importante: campos.importante }); return NextResponse.json({ ok: true, id: data.id }) }
      const p = await post(); if (!p) return err('No encontrada', 404)
      const nuevas = await subirImagenes(c, p.id, b.imagenes || []); const quitar: string[] = Array.isArray(b.quitar_imagenes) ? b.quitar_imagenes : []
      campos.imagenes = [...(p.imagenes || []), ...nuevas]; void quitar // las imágenes anteriores se conservan: no se borra información
      await c.db.from('preda_muro_posts').update(campos).eq('id', p.id).eq('empresa_id', c.eid); await auditar(c.db, c.s, 'muro_editar', 'muro', p.id, {}); return NextResponse.json({ ok: true })
    } catch (e: any) { return err(e.message, 400) }
  }
  if (['archivar', 'fijar', 'comentarios', 'ocultar', 'aprobar'].includes(a)) {
    if (!adm) return err('Solo Marketing y gerencia', 403)
    if (a === 'ocultar') { await c.db.from('preda_muro_comentarios').update({ oculto: !!b.oculto }).eq('empresa_id', c.eid).eq('id', b.comentario_id || ''); return NextResponse.json({ ok: true }) }
    const p = await post(); if (!p) return err('No encontrada', 404)
    const cambio = a === 'aprobar' ? { revision: 'publicado' } : a === 'archivar' ? { archivado: true } : a === 'fijar' ? { fijado: !p.fijado } : { comentarios_activos: !p.comentarios_activos }
    await c.db.from('preda_muro_posts').update(cambio).eq('id', p.id).eq('empresa_id', c.eid); await auditar(c.db, c.s, 'muro_' + a, 'muro', p.id, {}); return NextResponse.json({ ok: true })
  }
  const p = await post(); if (!p) return err('Publicación no encontrada', 404)
  if (a === 'reaccionar') {
    if (b.tipo && !(REACCIONES as readonly string[]).includes(b.tipo)) return err('Reacción inválida')
    if (!b.tipo) await c.db.from('preda_muro_reacciones').delete().eq('post_id', p.id).eq('usuario_id', c.s.id)
    else await c.db.from('preda_muro_reacciones').upsert({ post_id: p.id, empresa_id: c.eid, usuario_id: c.s.id, tipo: b.tipo }); return NextResponse.json({ ok: true })
  }
  if (a === 'comentar') {
    if (!p.comentarios_activos) return err('Los comentarios están desactivados en esta publicación'); const t = String(b.texto || '').trim().slice(0, 1000); if (!t) return err('Escriba un comentario')
    const { error } = await c.db.from('preda_muro_comentarios').insert({ post_id: p.id, empresa_id: c.eid, usuario_id: c.s.id, autor_nombre: nombre, texto: t }); if (error) return err(error.message, 500); return NextResponse.json({ ok: true })
  }
  if (a === 'borrar-comentario') { await c.db.from('preda_muro_comentarios').update({ oculto: true }).eq('empresa_id', c.eid).eq('id', b.comentario_id || '').eq('usuario_id', c.s.id); return NextResponse.json({ ok: true }) }
  if (a === 'votar') {
    const e = normalizarEncuesta(p.encuesta); if (!e) return err('Esta publicación no tiene encuesta'); if (e.cierra && e.cierra < new Date().toISOString().substring(0, 10)) return err('La encuesta ya cerró')
    const ops: number[] = [...new Set<number>((Array.isArray(b.opciones) ? b.opciones : []).map(Number).filter((n: number) => Number.isInteger(n) && n >= 0 && n < e.opciones.length))]; if (!ops.length || (!e.multiple && ops.length > 1)) return err('Elija ' + (e.multiple ? 'al menos una opción' : 'una opción'))
    await c.db.from('preda_muro_votos').delete().eq('post_id', p.id).eq('usuario_id', c.s.id); await c.db.from('preda_muro_votos').insert(ops.map(o => ({ post_id: p.id, empresa_id: c.eid, usuario_id: c.s.id, opcion: o }))); return NextResponse.json({ ok: true })
  }
  if (a === 'leido') { await c.db.from('preda_muro_lecturas').upsert({ post_id: p.id, empresa_id: c.eid, usuario_id: c.s.id }); return NextResponse.json({ ok: true }) }
  return err('Acción desconocida')
}
