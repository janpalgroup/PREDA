import { usuarioActual } from '@/lib/usuario'
import { NextRequest, NextResponse } from 'next/server'
import { getCtx, esCtx } from '@/lib/alcance'
import { auditar } from '@/lib/auditoria'
import { enviarCorreo, plantillaCorreo } from '@/lib/correo'
import { avisarWa } from '@/lib/whatsapp'
import { efectivos } from '@/lib/permisos'
import { puedeAprobar, ahoraLima, resolverHorario } from '@/lib/marcacion'
import { estadoRefrigerio } from '@/lib/muro-puntualidad'
export const dynamic = 'force-dynamic'
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s })
const dias = (a: string, b: string) => Math.max(1, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000) + 1)
// Portal del colaborador: cada usuario vinculado a un empleado ve SOLO lo suyo. Los jefes inmediatos y RR.HH. resuelven solicitudes.
async function contexto(c: any) {
  const u = await usuarioActual(c.admin, c.s.id)
  const rol = u?.rol || c.s.rol; if (!efectivos(rol, u?.permisos).includes('portal:mi')) return { error: err('Sin permiso', 403) }
  const { data: yo } = await c.db.from('preda_empleados').select('*').eq('empresa_id', c.eid).eq('usuario_id', c.s.id).maybeSingle()
  return { rol, yo, todos: ['admin', 'admin_empresa', 'gerencia', 'planillero'].includes(rol) }
}
export async function GET(req: NextRequest, { params }: { params: { r: string } }) {
  const c = await getCtx(); if (!esCtx(c)) return c; const x: any = await contexto(c); if (x.error) return x.error
  const { yo, todos } = x, r = params.r
  if (r === 'por-aprobar' || r === 'pendientes') { // el jefe inmediato, sus jefes superiores (cadena) y RR.HH. ven las solicitudes
    const { data: emps } = await c.db.from('preda_empleados').select('id,nombres,apellidos,supervisor_id').eq('empresa_id', c.eid)
    const nom: any = {}, sup: any = {}; (emps || []).forEach((e: any) => { nom[e.id] = e.apellidos + ', ' + e.nombres; sup[e.id] = e.supervisor_id })
    const q = { empleadoId: yo?.id || null, global: todos }
    const ids = (emps || []).filter((e: any) => puedeAprobar(q, e.id, sup)).map((e: any) => e.id)
    if (!ids.length) return NextResponse.json(r === 'pendientes' ? { n: 0 } : [])
    if (r === 'pendientes') { const { count } = await c.db.from('preda_solicitudes').select('id', { count: 'exact', head: true }).eq('empresa_id', c.eid).eq('estado', 'pendiente').in('empleado_id', ids); return NextResponse.json({ n: count || 0 }) }
    const { data } = await c.db.from('preda_solicitudes').select('*').eq('empresa_id', c.eid).in('empleado_id', ids).order('created_at', { ascending: false }).limit(200)
    return NextResponse.json((data || []).map((s: any) => ({ ...s, empleado: nom[s.empleado_id] })))
  }
  const NO_LABORA = ['vacaciones', 'permiso', 'licencia', 'descanso_medico', 'cumpleanos', 'feriado', 'falta_justificada']
  const aMin = (h: string) => { const [a, b] = String(h).split(':'); return Number(a) * 60 + Number(b || 0) }
  if (r === 'equipo-hoy') { // el jefe (y RR.HH.) ve quién ya marcó y quién no; con botón de WhatsApp manual
    const { fecha, hora } = ahoraLima(); const min = aMin(hora.substring(0, 5))
    const { data: emps } = await c.db.from('preda_empleados').select('id,nombres,apellidos,telefono,supervisor_id,estado,horario_ingreso,tolerancia_min,refrigerio_min').eq('empresa_id', c.eid).eq('estado', 'activo'); const sup: any = {}; (emps || []).forEach((e: any) => { sup[e.id] = e.supervisor_id })
    const mios = (emps || []).filter((e: any) => e.id !== yo?.id && puedeAprobar({ empleadoId: yo?.id || null, global: todos }, e.id, sup)).slice(0, 300); if (!mios.length) return NextResponse.json({ equipo: [], hora: hora.substring(0, 5) })
    const ids = mios.map((e: any) => e.id)
    const [{ data: ms }, { data: as }] = await Promise.all([c.db.from('preda_marcaciones').select('empleado_id,hora,tipo').eq('empresa_id', c.eid).eq('fecha', fecha).in('empleado_id', ids).order('hora'), c.db.from('preda_asistencia').select('empleado_id,tipo').eq('empresa_id', c.eid).eq('fecha', fecha).in('empleado_id', ids)])
    const equipo = mios.map((e: any) => { const todas = (ms || []).filter((x: any) => x.empleado_id === e.id); const m = todas.find((x: any) => x.tipo === 'entrada'); const refrig = estadoRefrigerio(todas, resolverHorario(e).refrigerio, hora.substring(0, 5)); const ex = (as || []).find((x: any) => x.empleado_id === e.id && NO_LABORA.includes(x.tipo)); const h = resolverHorario(e)
      const estado = m ? 'marco' : ex ? 'justificado' : min > aMin(h.ingreso) + h.tolerancia ? 'tarde' : 'pendiente'
      return { id: e.id, nombre: e.apellidos + ', ' + e.nombres, telefono: e.telefono || '', ingreso: h.ingreso, hora_marca: m ? String(m.hora).substring(0, 5) : null, refrigerio: refrig.estado, refrig_min: refrig.usados, refrig_permitido: resolverHorario(e).refrigerio, estado, motivo: ex?.tipo || '' } }).sort((a: any, b: any) => ({ tarde: 0, pendiente: 1, justificado: 2, marco: 3 } as any)[a.estado] - ({ tarde: 0, pendiente: 1, justificado: 2, marco: 3 } as any)[b.estado])
    return NextResponse.json({ equipo, hora: hora.substring(0, 5) })
  }
  if (!yo) return err('Su usuario aún no está vinculado a una ficha de empleado. Pida a RR.HH. vincularlo (ficha del empleado → Usuario del sistema).', 404)
  if (r === 'marcacion-hoy') { // aviso "aún no marcas": ¿es día laborable, ya llegó la hora y no tiene marcación?
    const { fecha, hora } = ahoraLima(); const dow = new Date(fecha + 'T12:00:00Z').getUTCDay(); const hor = resolverHorario(yo)
    const [{ data: ms }, { data: as }, { data: vs }] = await Promise.all([c.db.from('preda_marcaciones').select('tipo,hora').eq('empresa_id', c.eid).eq('empleado_id', yo.id).eq('fecha', fecha).order('hora'),
      c.db.from('preda_asistencia').select('tipo').eq('empresa_id', c.eid).eq('empleado_id', yo.id).eq('fecha', fecha), c.db.from('preda_vacaciones').select('id').eq('empresa_id', c.eid).eq('empleado_id', yo.id).neq('estado', 'cancelada').lte('desde', fecha).gte('hasta', fecha)])
    const exento = dow === 0 || (as || []).some((x: any) => NO_LABORA.includes(x.tipo)) || (vs || []).length > 0 || yo.estado !== 'activo'
    const marco = (ms || []).some((m: any) => m.tipo === 'entrada'); const min = aMin(hora.substring(0, 5)), ing = aMin(hor.ingreso)
    return NextResponse.json({ marco, ingreso: hor.ingreso, hora: hora.substring(0, 5), aviso: !exento && !marco && min >= ing - 15, tarde: !exento && !marco && min > ing + hor.tolerancia })
  }
  if (r === 'yo') {
    const { data: vac } = await c.db.from('preda_vacaciones').select('dias,estado').eq('empresa_id', c.eid).eq('empleado_id', yo.id)
    const base = yo.regimen === 'general' ? 30 : 15; const servicio = Math.max(0, (Date.now() - new Date(yo.fecha_ingreso).getTime()) / 86400000)
    const ganados = Math.round(base * servicio / 365 * 10) / 10, tomados = (vac || []).filter((v: any) => v.estado !== 'cancelada').reduce((s: number, v: any) => s + Number(v.dias || 0), 0)
    const jefe = yo.supervisor_id ? (await c.db.from('preda_empleados').select('nombres,apellidos').eq('id', yo.supervisor_id).maybeSingle()).data : null
    let foto: string | null = null; if (yo.foto_perfil) { const { data: sg } = await c.admin.storage.from('preda-muro').createSignedUrl(yo.foto_perfil, 3600); foto = sg?.signedUrl || null }
    return NextResponse.json({ foto, sin_felicitaciones: !!yo.sin_felicitaciones, nombre: yo.nombres + ' ' + yo.apellidos, cargo: yo.cargo, area: yo.area, fecha_ingreso: yo.fecha_ingreso, tipo_contrato: yo.tipo_contrato, fecha_fin_contrato: yo.fecha_fin_contrato, jefe: jefe ? jefe.nombres + ' ' + jefe.apellidos : null, vacaciones: { ganados, tomados, saldo: Math.round((ganados - tomados) * 10) / 10 } })
  }
  if (r === 'boletas') {
    const { data: pls } = await c.db.from('preda_planillas').select('id,periodo,tipo').eq('empresa_id', c.eid).eq('estado', 'cerrada')
    if (!(pls || []).length) return NextResponse.json([])
    const { data } = await c.db.from('preda_planilla_lineas').select('planilla_id,neto,detalle').eq('empresa_id', c.eid).eq('empleado_id', yo.id).in('planilla_id', pls!.map((p: any) => p.id))
    try { await auditar(c.db, c.s, 'portal_boletas', 'empleado', yo.id, {}) } catch {}
    return NextResponse.json((data || []).map((l: any) => { const p: any = pls!.find((q: any) => q.id === l.planilla_id); return { periodo: p.periodo, tipo: p.tipo, neto: l.neto, ingresos: l.detalle?.ingresos || [], descuentos: l.detalle?.descuentos || [], total_ingresos: l.detalle?.total_ingresos, total_descuentos: l.detalle?.total_descuentos } }).sort((a: any, b: any) => b.periodo.localeCompare(a.periodo)))
  }
  if (r === 'documentos') { const { data } = await c.db.from('preda_documentos').select('id,categoria,titulo,fecha,estado').eq('empresa_id', c.eid).eq('empleado_id', yo.id).order('fecha', { ascending: false }); return NextResponse.json(data || []) }
  if (r === 'solicitudes') { const { data } = await c.db.from('preda_solicitudes').select('*').eq('empresa_id', c.eid).eq('empleado_id', yo.id).order('created_at', { ascending: false }); return NextResponse.json(data || []) }
  return err('Recurso desconocido', 404)
}
export async function POST(req: NextRequest, { params }: { params: { r: string } }) {
  const c = await getCtx(); if (!esCtx(c)) return c; const x: any = await contexto(c); if (x.error) return x.error
  const { yo, todos } = x, r = params.r, b = await req.json().catch(() => ({}))
  if (r === 'solicitud') {
    if (!yo) return err('Su usuario no está vinculado a un empleado', 404)
    if (!['vacaciones', 'permiso', 'otro'].includes(b.tipo)) return err('Tipo inválido')
    if (!b.desde || !b.hasta || b.hasta < b.desde) return err('Indique fechas válidas (desde / hasta)')
    const n = dias(b.desde, b.hasta)
    const { data, error } = await c.db.from('preda_solicitudes').insert({ empresa_id: c.eid, empleado_id: yo.id, tipo: b.tipo, desde: b.desde, hasta: b.hasta, dias: n, motivo: String(b.motivo || '').slice(0, 500) }).select().single()
    if (error) return err(error.message + ' (¿ejecutó el SQL v27?)', 500)
    await auditar(c.db, c.s, 'portal_solicitud', 'solicitud', data.id, { tipo: b.tipo, dias: n })
    const aviso = yo.supervisor_id ? '' : 'Aún no tiene jefe inmediato asignado: su solicitud queda visible para RR.HH. Pida que le asignen un jefe en su ficha.'
    try { if (yo.supervisor_id) { const { data: j } = await c.db.from('preda_empleados').select('email,telefono').eq('id', yo.supervisor_id).maybeSingle(); await avisarWa(c.db, c.eid, { telefono: j?.telefono }, 'Nueva solicitud de ' + b.tipo + ' de ' + yo.nombres + ' (' + b.desde + ' al ' + b.hasta + '). Revísela en Mi portal.'); await enviarCorreo(j?.email, 'Solicitud de ' + b.tipo + ' pendiente: ' + yo.nombres, plantillaCorreo('Nueva solicitud por aprobar', `<b>${yo.nombres} ${yo.apellidos}</b> solicita <b>${b.tipo}</b> del ${b.desde} al ${b.hasta} (${n} días).<br>Motivo: ${String(b.motivo || '—').replace(/</g, '&lt;')}<br><br>Ingrese a PREDA → Mi portal → Por aprobar.`)) } } catch {}
    return NextResponse.json({ ...data, aviso })
  }
  if (r === 'resolver') {
    if (!['aprobada', 'rechazada'].includes(b.estado)) return err('Estado inválido')
    const { data: s } = await c.db.from('preda_solicitudes').select('*').eq('empresa_id', c.eid).eq('id', b.id).maybeSingle(); if (!s) return err('Solicitud no encontrada', 404)
    if (s.estado !== 'pendiente') return err('Esta solicitud ya fue resuelta')
    if (yo && s.empleado_id === yo.id) return err('No puede resolver su propia solicitud', 403)
    const { data: emps2 } = await c.db.from('preda_empleados').select('id,supervisor_id').eq('empresa_id', c.eid); const sup2: any = {}; (emps2 || []).forEach((e: any) => { sup2[e.id] = e.supervisor_id })
    if (!puedeAprobar({ empleadoId: yo?.id || null, global: todos }, s.empleado_id, sup2)) return err('Solo su jefe (inmediato o superior) o RR.HH. puede resolver esta solicitud', 403)
    await c.db.from('preda_solicitudes').update({ estado: b.estado, respuesta: String(b.respuesta || '').slice(0, 300), aprobador: c.s.nombre || c.s.email, resuelto_at: new Date().toISOString() }).eq('id', s.id)
    if (b.estado === 'aprobada' && s.tipo === 'vacaciones') await c.db.from('preda_vacaciones').insert({ empresa_id: c.eid, empleado_id: s.empleado_id, desde: s.desde, hasta: s.hasta, dias: s.dias, estado: 'programada', observacion: 'Aprobada desde el portal' })
    // Vacaciones y permisos aprobados quedan marcados día a día en la asistencia (sin pisar lo ya registrado; la planilla los lee de ahí)
    if (b.estado === 'aprobada' && (s.tipo === 'vacaciones' || s.tipo === 'permiso') && /^\d{4}-\d{2}-\d{2}$/.test(s.desde || '') && /^\d{4}-\d{2}-\d{2}$/.test(s.hasta || '')) {
      try {
        const dias: string[] = []; for (let d = new Date(s.desde + 'T12:00:00Z'); d <= new Date(s.hasta + 'T12:00:00Z') && dias.length < 62; d = new Date(d.getTime() + 86400000)) { if (s.tipo === 'permiso' && d.getUTCDay() === 0) continue; dias.push(d.toISOString().substring(0, 10)) }
        const { data: ex } = await c.db.from('preda_asistencia').select('fecha').eq('empresa_id', c.eid).eq('empleado_id', s.empleado_id).in('fecha', dias)
        const hay = new Set((ex || []).map((x: any) => x.fecha))
        const nuevas = dias.filter(f => !hay.has(f)).map(f => ({ empresa_id: c.eid, empleado_id: s.empleado_id, fecha: f, tipo: s.tipo === 'vacaciones' ? 'vacaciones' : 'permiso', observacion: 'Aprobada desde el portal' }))
        if (nuevas.length) await c.db.from('preda_asistencia').insert(nuevas)
      } catch {}
    }
    await auditar(c.db, c.s, 'portal_resolver', 'solicitud', s.id, { estado: b.estado })
    try { const { data: sol } = await c.db.from('preda_empleados').select('email,nombres,telefono').eq('id', s.empleado_id).maybeSingle(); await avisarWa(c.db, c.eid, { telefono: sol?.telefono }, 'Su solicitud de ' + s.tipo + ' (' + s.desde + ' al ' + s.hasta + ') fue ' + b.estado + '.' + (b.respuesta ? ' Comentario: ' + String(b.respuesta).slice(0, 200) : '')); await enviarCorreo(sol?.email, 'Su solicitud fue ' + b.estado, plantillaCorreo('Respuesta a su solicitud', `Su solicitud de <b>${s.tipo}</b> (${s.desde} al ${s.hasta}) fue <b>${b.estado}</b>.${b.respuesta ? '<br>Comentario: ' + String(b.respuesta).replace(/</g, '&lt;') : ''}`)) } catch {}
    return NextResponse.json({ ok: true })
  }
  return err('Recurso desconocido', 404)
}
