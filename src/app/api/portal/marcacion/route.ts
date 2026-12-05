import { NextRequest, NextResponse } from 'next/server'
import { getCtx, esCtx } from '@/lib/alcance'
import { usuarioActual } from '@/lib/usuario'
import { efectivos } from '@/lib/permisos'
import { auditar } from '@/lib/auditoria'
import { TIPOS_MARCA, ETQ_MARCA, ahoraLima, evaluarUbicacion, siguienteMarca, tardanzaMin, resolverHorario, evaluarSalida, horasTrabajadas } from '@/lib/marcacion'
import { cerrarJornadasAbiertas } from '@/lib/cierre-jornada'
export const dynamic = 'force-dynamic'
export const maxDuration = 30
const BUCKET = 'preda-marcaciones'
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s })
// El colaborador marca SU asistencia: el servidor pone la hora, calcula la geocerca y guarda la selfie en almacenamiento privado.
async function yoEmpleado(c: any) {
  const u = await usuarioActual(c.admin, c.s.id)
  if (!efectivos(u?.rol || c.s.rol, u?.permisos).includes('portal:mi')) return { error: err('Sin permiso', 403) }
  const { data: yo } = await c.db.from('preda_empleados').select('id,nombres,apellidos,estado,horario_ingreso,horario_salida,tolerancia_min,refrigerio_min').eq('empresa_id', c.eid).eq('usuario_id', c.s.id).maybeSingle()
  if (!yo) return { error: err('Su usuario aún no está vinculado a una ficha de empleado. Pida a RR.HH. vincularlo.', 404) }
  if (yo.estado !== 'activo') return { error: err('Su ficha de empleado no está activa', 403) }
  return { yo }
}
export async function GET() {
  const c = await getCtx(); if (!esCtx(c)) return c; const x: any = await yoEmpleado(c); if (x.error) return x.error
  const { fecha } = ahoraLima()
  try { await cerrarJornadasAbiertas(c.db, c.eid, x.yo.id) } catch {}
  const [{ data: hoy }, { data: sedes }, { data: hist }] = await Promise.all([
    c.db.from('preda_marcaciones').select('tipo,hora,dentro,distancia_m').eq('empresa_id', c.eid).eq('empleado_id', x.yo.id).eq('fecha', fecha).order('created_at'),
    c.db.from('preda_sedes').select('id,nombre,lat,lng,radio_m').eq('empresa_id', c.eid).eq('activa', true),
    c.db.from('preda_marcaciones').select('fecha,tipo,hora,dentro').eq('empresa_id', c.eid).eq('empleado_id', x.yo.id).order('created_at', { ascending: false }).limit(30)])
  const hechas = (hoy || []).map((m: any) => m.tipo)
  return NextResponse.json({ nombre: x.yo.nombres + ' ' + x.yo.apellidos, fecha, hoy: hoy || [], siguientes: siguienteMarca(hechas), sedes: sedes || [], horario: resolverHorario(x.yo, (sedes || [])[0]), historial: hist || [] })
}
export async function POST(req: NextRequest) {
  const c = await getCtx(); if (!esCtx(c)) return c; const x: any = await yoEmpleado(c); if (x.error) return x.error
  const b = await req.json().catch(() => ({}))
  const tipo = String(b.tipo || ''); if (!(TIPOS_MARCA as readonly string[]).includes(tipo)) return err('Tipo de marcación inválido')
  const lat = Number(b.lat), lng = Number(b.lng), prec = Number(b.precision)
  if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return err('No se pudo obtener su ubicación. Active el GPS y permita el acceso a la ubicación.')
  if (isFinite(prec) && prec > 300) return err('La señal de GPS es muy débil (±' + Math.round(prec) + ' m, máximo 300 m). Si está en una PC, use el celular o acérquese a una ventana; en el celular active el GPS de alta precisión.')
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.foto || '')); if (!m) return err('Falta la selfie (foto de su rostro)')
  const buf = Buffer.from(m[1], 'base64'); if (buf.length < 3000) return err('La foto no es válida'); if (buf.length > 600 * 1024) return err('La foto es demasiado grande')
  const { fecha, hora } = ahoraLima()
  const { data: hoy } = await c.db.from('preda_marcaciones').select('tipo').eq('empresa_id', c.eid).eq('empleado_id', x.yo.id).eq('fecha', fecha)
  if (!siguienteMarca((hoy || []).map((h: any) => h.tipo)).includes(tipo as any)) return err('Esa marcación no corresponde ahora (ya la registró o falta la anterior).')
  const { data: sedes } = await c.db.from('preda_sedes').select('*').eq('empresa_id', c.eid).eq('activa', true)
  const ev = evaluarUbicacion(lat, lng, sedes || [])
  const sede: any = ev.sede
  if (ev.dentro === false && sede?.bloquear_fuera) return err('Está a ' + ev.distancia + ' m de «' + sede.nombre + '» (máximo ' + sede.radio_m + ' m). Debe estar en la sede para marcar.', 403)
  const hor = resolverHorario(x.yo, sede)
  const sal = tipo === 'salida' ? evaluarSalida(hora, hor) : null
  const motivo = String(b.motivo || '').trim().substring(0, 300)
  if (ev.dentro === false && motivo.length < 5) return NextResponse.json({ error: 'Está fuera de la sede (' + ev.distancia + ' m). Indique el motivo (trabajo en campo, comisión, etc.) para registrar la marcación.', pide_motivo: true, distancia: ev.distancia }, { status: 422 })
  const motivoAnt = String(b.motivo_anticipada || '').trim().substring(0, 300)
  if (sal?.tipo === 'anticipada' && motivoAnt.length < 5) return NextResponse.json({ error: 'Su jornada termina a las ' + hor.salida + '. Está marcando ' + sal.minutos + ' min antes: indique el motivo. Su supervisor o jefe deberá aprobarlo.', pide_motivo_anticipada: true, minutos: sal.minutos }, { status: 422 })
  const path = c.eid + '/' + x.yo.id + '/' + fecha + '_' + tipo + '_' + Date.now() + '.jpg'
  let up: any = await c.admin.storage.from(BUCKET).upload(path, buf, { contentType: 'image/jpeg' })
  if (up.error && /not found|bucket/i.test(up.error.message)) { await c.admin.storage.createBucket(BUCKET, { public: false }); up = await c.admin.storage.from(BUCKET).upload(path, buf, { contentType: 'image/jpeg' }) }
  if (up.error) return err('No se pudo guardar la foto: ' + up.error.message, 500)
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || null
  const { error } = await c.db.from('preda_marcaciones').insert({ empresa_id: c.eid, empleado_id: x.yo.id, fecha, hora, tipo, lat, lng, precision_m: isFinite(prec) ? Math.round(prec) : null, sede_id: sede?.id || null, distancia_m: ev.distancia, dentro: ev.dentro, foto_path: path, motivo_fuera: ev.dentro === false ? motivo : null, ip, dispositivo: String(req.headers.get('user-agent') || '').substring(0, 160) })
  if (error) return err(error.message, 500)
  // Alimenta la asistencia (que usa la planilla) con el horario propio del empleado
  let pendiente: string | null = null
  try {
    const { data: ya } = await c.db.from('preda_asistencia').select('id,tipo,hora_ingreso').eq('empresa_id', c.eid).eq('empleado_id', x.yo.id).eq('fecha', fecha).maybeSingle()
    const protegido = ya && !['asistio', 'tardanza', 'falta'].includes(ya.tipo)   // vacaciones, permiso, descanso médico… no se pisan
    if (!protegido) {
      if (tipo === 'entrada') { const t = tardanzaMin(hora, hor.ingreso, hor.tolerancia); await c.db.from('preda_asistencia').upsert({ empresa_id: c.eid, empleado_id: x.yo.id, fecha, tipo: t ? 'tardanza' : 'asistio', hora_ingreso: hora.substring(0, 5), minutos_tarde: t, observacion: 'Marcación con selfie' }, { onConflict: 'empleado_id,fecha' }) }
      else if (tipo === 'salida') {
        const { data: ms } = await c.db.from('preda_marcaciones').select('tipo,hora').eq('empresa_id', c.eid).eq('empleado_id', x.yo.id).eq('fecha', fecha)
        const ent = (ms || []).find((m: any) => m.tipo === 'entrada')
        const fila: any = { empresa_id: c.eid, empleado_id: x.yo.id, fecha, tipo: ya?.tipo === 'tardanza' ? 'tardanza' : 'asistio', hora_salida: hora.substring(0, 5), salida_auto: false, horas_trabajadas: ent ? horasTrabajadas(ent.hora.substring(0, 5), hora.substring(0, 5), hor.refrigerio, ms || []) : null }
        if (sal?.tipo === 'anticipada') { fila.min_salida_anticipada = sal.minutos; fila.salida_anticipada_estado = 'pendiente' }
        await c.db.from('preda_asistencia').upsert(fila, { onConflict: 'empleado_id,fecha' })
        if (sal && sal.tipo !== 'normal') {
          const tp = sal.tipo === 'anticipada' ? 'salida_anticipada' : 'horas_extra'
          await c.db.from('preda_aprobaciones').upsert({ empresa_id: c.eid, empleado_id: x.yo.id, fecha, tipo: tp, minutos: sal.minutos, motivo: sal.tipo === 'anticipada' ? motivoAnt : (String(b.motivo_anticipada || '').trim().substring(0, 300) || 'Permanencia después de la jornada'), estado: 'pendiente', solicitado_por: c.s.id }, { onConflict: 'empleado_id,fecha,tipo' })
          pendiente = tp
        }
      }
    }
  } catch {}
  await auditar(c.db, c.s, 'marcacion', 'empleado', x.yo.id, { tipo, dentro: ev.dentro, distancia: ev.distancia })
  return NextResponse.json({ ok: true, tipo, etiqueta: ETQ_MARCA[tipo], hora, dentro: ev.dentro, distancia: ev.distancia, sede: sede?.nombre || null, pendiente_aprobacion: pendiente, minutos_pendientes: sal?.minutos || 0 })
}
