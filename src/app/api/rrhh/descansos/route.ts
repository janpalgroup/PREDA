import { NextRequest, NextResponse } from 'next/server'
import { getCtx, esCtx } from '@/lib/alcance'
import { acceso } from '@/lib/rrhh-acceso'
import { auditar } from '@/lib/auditoria'
export const dynamic = 'force-dynamic'
const sumar = (f: string, n: number) => { const d = new Date(f + 'T00:00:00'); d.setDate(d.getDate() + n); return d.toISOString().substring(0, 10) }
// GET ?semana=YYYY-MM-DD (lunes) -> equipo + descansos de esa semana
export async function GET(req: NextRequest) {
  const c = await getCtx(); if (!esCtx(c)) return c
  const a = await acceso(c, 'rrhh:descansos'); if (!a.ok) return NextResponse.json({ error: a.motivo }, { status: 403 })
  const lunes = req.nextUrl.searchParams.get('semana') || ''; if (!/^\d{4}-\d{2}-\d{2}$/.test(lunes)) return NextResponse.json({ error: 'Semana inválida' }, { status: 400 })
  let q = c.db.from('preda_empleados').select('id,nombres,apellidos,cargo,puesto_comercial').eq('empresa_id', c.eid).eq('estado', 'activo').order('apellidos')
  if (a.equipo) { if (!a.equipo.length) return NextResponse.json({ equipo: [], descansos: [] }); q = q.in('id', a.equipo) }
  const { data: eq } = await q
  const ids = (eq || []).map((e: any) => e.id); if (!ids.length) return NextResponse.json({ equipo: [], descansos: [] })
  const { data: as } = await c.db.from('preda_asistencia').select('empleado_id,fecha,tipo').eq('empresa_id', c.eid).in('empleado_id', ids).gte('fecha', lunes).lte('fecha', sumar(lunes, 6))
  return NextResponse.json({ equipo: eq, descansos: (as || []).filter((x: any) => x.tipo === 'descanso'), otros: (as || []).filter((x: any) => x.tipo !== 'descanso') })
}
// POST {empleado_id, fecha, descanso:boolean}
export async function POST(req: NextRequest) {
  const c = await getCtx(); if (!esCtx(c)) return c
  const a = await acceso(c, 'rrhh:descansos'); if (!a.ok) return NextResponse.json({ error: a.motivo }, { status: 403 })
  const b = await req.json().catch(() => ({}))
  if (a.equipo && !a.equipo.includes(b.empleado_id)) return NextResponse.json({ error: 'Ese empleado no pertenece a su equipo' }, { status: 403 })
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.fecha || '')) return NextResponse.json({ error: 'Fecha inválida' }, { status: 400 })
  const { data: ex } = await c.db.from('preda_asistencia').select('id,tipo').eq('empresa_id', c.eid).eq('empleado_id', b.empleado_id).eq('fecha', b.fecha).maybeSingle()
  if (ex && ex.tipo !== 'descanso') return NextResponse.json({ error: 'Ese día ya tiene un registro de asistencia (' + ex.tipo + ')' }, { status: 409 })
  if (b.descanso) await c.db.from('preda_asistencia').upsert({ empresa_id: c.eid, empleado_id: b.empleado_id, fecha: b.fecha, tipo: 'descanso', observacion: 'Descanso programado por ' + (c.s.nombre || 'supervisor') }, { onConflict: 'empleado_id,fecha' })
  else if (ex) await c.db.from('preda_asistencia').delete().eq('id', ex.id)
  await auditar(c.db, c.s, 'rrhh_descanso', 'asistencia', b.empleado_id, { fecha: b.fecha, descanso: !!b.descanso })
  return NextResponse.json({ ok: true })
}
