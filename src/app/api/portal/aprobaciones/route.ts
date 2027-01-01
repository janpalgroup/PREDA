import { NextRequest, NextResponse } from 'next/server'
import { getCtx, esCtx } from '@/lib/alcance'
import { usuarioActual } from '@/lib/usuario'
import { efectivos } from '@/lib/permisos'
import { auditar } from '@/lib/auditoria'
import { puedeAprobar } from '@/lib/marcacion'
export const dynamic = 'force-dynamic'
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s })
// Aprobaciones de salida anticipada y horas extra: las resuelve el supervisor/jefe directo (cadena) o RR.HH./gerencia.
async function quien(c: any) {
  const u = await usuarioActual(c.admin, c.s.id), rol = u?.rol || c.s.rol, ef = efectivos(rol, u?.permisos)
  if (!ef.includes('portal:mi') && !ef.includes('rrhh:marcaciones')) return null
  const { data: yo } = await c.db.from('preda_empleados').select('id').eq('empresa_id', c.eid).eq('usuario_id', c.s.id).maybeSingle()
  return { empleadoId: yo?.id || null, global: ef.includes('rrhh:marcaciones') || ['admin', 'admin_empresa', 'gerencia'].includes(rol) }
}
export async function GET(req: NextRequest) {
  const c = await getCtx(); if (!esCtx(c)) return c; const q = await quien(c); if (!q) return err('Sin permiso', 403)
  const estado = req.nextUrl.searchParams.get('estado') === 'resueltas' ? ['aprobada', 'rechazada'] : ['pendiente']
  const [{ data: ap }, { data: emps }] = await Promise.all([
    c.db.from('preda_aprobaciones').select('*').eq('empresa_id', c.eid).in('estado', estado).order('fecha', { ascending: false }).limit(200),
    c.db.from('preda_empleados').select('id,nombres,apellidos,cargo,supervisor_id').eq('empresa_id', c.eid)])
  const sup: Record<string, any> = {}, nom: Record<string, string> = {}
  for (const e of emps || []) { sup[e.id] = e.supervisor_id; nom[e.id] = e.nombres + ' ' + e.apellidos }
  const lista = (ap || []).filter((a: any) => puedeAprobar(q, a.empleado_id, sup)).map((a: any) => ({ ...a, empleado: nom[a.empleado_id] || '—' }))
  return NextResponse.json({ lista })
}
export async function POST(req: NextRequest) {
  const c = await getCtx(); if (!esCtx(c)) return c; const q = await quien(c); if (!q) return err('Sin permiso', 403)
  const b = await req.json().catch(() => ({})), accion = b.accion
  if (!['aprobar', 'rechazar'].includes(accion)) return err('Acción inválida')
  const { data: a } = await c.db.from('preda_aprobaciones').select('*').eq('id', String(b.id || '')).eq('empresa_id', c.eid).maybeSingle()
  if (!a) return err('Solicitud no encontrada', 404); if (a.estado !== 'pendiente') return err('Esta solicitud ya fue resuelta')
  const { data: emps } = await c.db.from('preda_empleados').select('id,supervisor_id').eq('empresa_id', c.eid)
  const sup: Record<string, any> = {}; for (const e of emps || []) sup[e.id] = e.supervisor_id
  if (!puedeAprobar(q, a.empleado_id, sup)) return err('No le corresponde resolver esta solicitud', 403)
  const ok = accion === 'aprobar'; let min = a.minutos
  if (ok && a.tipo === 'horas_extra' && b.minutos !== undefined) { min = Math.round(Number(b.minutos)); if (!isFinite(min) || min < 0 || min > a.minutos) return err('Los minutos aprobados no pueden exceder lo solicitado (' + a.minutos + ')') }
  const comentario = String(b.comentario || '').trim().substring(0, 300)
  const { error } = await c.db.from('preda_aprobaciones').update({ estado: ok ? 'aprobada' : 'rechazada', minutos: min, resuelto_por: c.s.id, resuelto_at: new Date().toISOString(), comentario }).eq('id', a.id)
  if (error) return err(error.message, 500)
  const upd: any = a.tipo === 'horas_extra' ? { horas_extra: ok ? Math.round(min / 60 * 100) / 100 : 0 } : { salida_anticipada_estado: ok ? 'aprobada' : 'rechazada' }
  await c.db.from('preda_asistencia').update(upd).eq('empresa_id', c.eid).eq('empleado_id', a.empleado_id).eq('fecha', a.fecha)
  await auditar(c.db, c.s, ok ? 'aprobar_' + a.tipo : 'rechazar_' + a.tipo, 'empleado', a.empleado_id, { fecha: a.fecha, minutos: min })
  return NextResponse.json({ ok: true })
}
