import { NextRequest, NextResponse } from 'next/server'
import { getCtx, esCtx, puedeProceso, procesosVisibles } from '@/lib/alcance'
import { enviarCorreo, plantillaCorreo } from '@/lib/correo'
import { auditar } from '@/lib/auditoria'
export const dynamic = 'force-dynamic'
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s })
// Agenda de entrevistas: cada analista ve las suyas y las de los procesos que se le compartieron
export async function GET(req: NextRequest) {
  const c = await getCtx(); if (!esCtx(c)) return c
  const { data, error } = await c.db.from('preda_agenda').select('*').eq('empresa_id', c.eid).order('fecha').order('hora').limit(500)
  if (error) return err(error.message + ' (¿ejecutó el SQL v28?)', 500)
  const vis = await procesosVisibles(c)
  return NextResponse.json((data || []).filter((a: any) => !vis || a.usuario_id === c.s.id || (a.proceso_id && vis.includes(a.proceso_id))))
}
export async function POST(req: NextRequest) {
  const c = await getCtx(); if (!esCtx(c)) return c; const b = await req.json().catch(() => ({}))
  if (b.proceso_id && !(await puedeProceso(c, b.proceso_id))) return err('Proceso no disponible', 403)
  if (b.accion === 'estado') { const { data: a } = await c.db.from('preda_agenda').select('usuario_id,proceso_id').eq('id', b.id).eq('empresa_id', c.eid).maybeSingle(); if (!a) return err('No encontrada', 404)
    if (!c.todos && a.usuario_id !== c.s.id && !(a.proceso_id && await puedeProceso(c, a.proceso_id))) return err('Sin permiso', 403)
    await c.db.from('preda_agenda').update({ estado: ['programada', 'realizada', 'cancelada'].includes(b.estado) ? b.estado : 'programada' }).eq('id', b.id); return NextResponse.json({ ok: true }) }
  if (!b.fecha || !/^\d{2}:\d{2}$/.test(String(b.hora || ''))) return err('Indique fecha y hora (HH:MM)')
  if (!String(b.candidato_nombre || '').trim()) return err('Indique el candidato')
  const row = { empresa_id: c.eid, proceso_id: b.proceso_id || null, candidato_id: b.candidato_id || null, candidato_nombre: String(b.candidato_nombre).trim(), candidato_email: b.candidato_email || null, fecha: b.fecha, hora: b.hora, duracion_min: Number(b.duracion_min) || 45, modalidad: b.modalidad || 'virtual', enlace: b.enlace || null, notas: b.notas || null, usuario_id: c.s.id }
  const { data, error } = await c.db.from('preda_agenda').insert(row).select().single(); if (error) return err(error.message + ' (¿ejecutó el SQL v28?)', 500)
  await auditar(c.db, c.s, 'agenda_entrevista', 'agenda', data.id, { fecha: b.fecha })
  let enviado = false
  if (b.avisar && row.candidato_email) enviado = await enviarCorreo(row.candidato_email, 'Invitación a entrevista — ' + b.fecha + ' ' + b.hora, plantillaCorreo('Invitación a entrevista', `Hola <b>${row.candidato_nombre.replace(/</g, '')}</b>, lo/la invitamos a una entrevista el <b>${b.fecha}</b> a las <b>${b.hora}</b> (${row.duracion_min} min, ${row.modalidad}).${row.enlace ? '<br>Enlace / lugar: ' + String(row.enlace).replace(/</g, '') : ''}<br><br>Por favor confirme su asistencia respondiendo este correo.`))
  return NextResponse.json({ ...data, correo_enviado: enviado })
}
export async function DELETE(req: NextRequest) {
  const c = await getCtx(); if (!esCtx(c)) return c; const id = req.nextUrl.searchParams.get('id'); if (!id) return err('Falta id')
  const { data: a } = await c.db.from('preda_agenda').select('usuario_id').eq('id', id).eq('empresa_id', c.eid).maybeSingle(); if (!a) return err('No encontrada', 404)
  if (!c.todos && a.usuario_id !== c.s.id) return err('Solo quien la creó puede eliminarla', 403)
  await c.db.from('preda_agenda').delete().eq('id', id); return NextResponse.json({ ok: true })
}
