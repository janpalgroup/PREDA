import { cerrarJornadasAbiertas } from '@/lib/cierre-jornada'
import { NextRequest, NextResponse } from 'next/server'
import { getCtx, esCtx } from '@/lib/alcance'
import { usuarioActual } from '@/lib/usuario'
import { efectivos } from '@/lib/permisos'
import { auditar } from '@/lib/auditoria'
export const dynamic = 'force-dynamic'
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s })
async function permiso(c: any, k: string) { const u = await usuarioActual(c.admin, c.s.id); return efectivos(u?.rol || c.s.rol, u?.permisos).includes(k) }
// RR.HH.: ver marcaciones (con selfie y mapa) y administrar sedes/geocercas. Las sedes no se borran: se desactivan.
export async function GET(req: NextRequest) {
  const c = await getCtx(); if (!esCtx(c)) return c
  const q = req.nextUrl.searchParams
  if (q.get('sedes')) { if (!(await permiso(c, 'rrhh:marcaciones'))) return err('Sin permiso', 403); const { data } = await c.db.from('preda_sedes').select('*').eq('empresa_id', c.eid).order('nombre'); return NextResponse.json(data || []) }
  if (!(await permiso(c, 'rrhh:marcaciones'))) return err('Sin permiso', 403)
  try { await cerrarJornadasAbiertas(c.db, c.eid) } catch {}
  if (q.get('resumen')) {
    const fecha = q.get('resumen')!
    const [{ data: emps }, { data: ms }] = await Promise.all([c.db.from('preda_empleados').select('id,nombres,apellidos,usuario_id').eq('empresa_id', c.eid).eq('estado', 'activo'), c.db.from('preda_marcaciones').select('empleado_id,tipo,dentro').eq('empresa_id', c.eid).eq('fecha', fecha)])
    const con = new Set((ms || []).filter((m: any) => m.tipo === 'entrada').map((m: any) => m.empleado_id))
    const sin = (emps || []).filter((e: any) => !con.has(e.id))
    return NextResponse.json({ activos: (emps || []).length, presentes: con.size, fuera: (ms || []).filter((m: any) => m.dentro === false).length, sin_usuario: (emps || []).filter((e: any) => !e.usuario_id).length, sin_marcar: sin.map((e: any) => ({ nombre: e.apellidos + ', ' + e.nombres, sin_usuario: !e.usuario_id })).slice(0, 300) })
  }
  const desde = q.get('desde') || new Date().toISOString().substring(0, 10), hasta = q.get('hasta') || desde
  let qq = c.db.from('preda_marcaciones').select('id,empleado_id,fecha,hora,tipo,lat,lng,precision_m,sede_id,distancia_m,dentro,motivo_fuera,foto_path,created_at').eq('empresa_id', c.eid).gte('fecha', desde).lte('fecha', hasta).order('created_at', { ascending: false }).limit(1000)
  if (q.get('empleado_id')) qq = qq.eq('empleado_id', q.get('empleado_id'))
  const [{ data }, { data: emps }, { data: sedes }] = await Promise.all([qq, c.db.from('preda_empleados').select('id,nombres,apellidos,dni').eq('empresa_id', c.eid), c.db.from('preda_sedes').select('id,nombre').eq('empresa_id', c.eid)])
  const ne: any = {}, ns: any = {}; (emps || []).forEach((e: any) => ne[e.id] = { nombre: e.apellidos + ', ' + e.nombres, dni: e.dni }); (sedes || []).forEach((s: any) => ns[s.id] = s.nombre)
  await auditar(c.db, c.s, 'marcaciones_consulta', 'marcaciones', null, { desde, hasta })
  return NextResponse.json((data || []).map((m: any) => ({ ...m, foto_path: undefined, tiene_foto: !!m.foto_path, empleado: ne[m.empleado_id]?.nombre || '—', dni: ne[m.empleado_id]?.dni || '', sede: ns[m.sede_id] || '—' })))
}
export async function POST(req: NextRequest) {
  const c = await getCtx(); if (!esCtx(c)) return c; if (!(await permiso(c, 'rrhh:marcaciones'))) return err('Sin permiso', 403)
  const b = await req.json().catch(() => ({}))
  const lat = Number(b.lat), lng = Number(b.lng)
  if (!String(b.nombre || '').trim()) return err('Ponga un nombre a la sede')
  if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return err('Coordenadas inválidas')
  const fila: any = { nombre: String(b.nombre).trim(), direccion: b.direccion || null, lat, lng, radio_m: Math.min(2000, Math.max(30, Number(b.radio_m) || 150)), hora_ingreso: /^\d{2}:\d{2}$/.test(b.hora_ingreso) ? b.hora_ingreso : '09:00', tolerancia_min: Math.min(60, Math.max(0, Number(b.tolerancia_min) || 0)), bloquear_fuera: !!b.bloquear_fuera, activa: b.activa !== false }
  if (b.id) { const { error } = await c.db.from('preda_sedes').update(fila).eq('empresa_id', c.eid).eq('id', b.id); if (error) return err(error.message, 500) }
  else { const { error } = await c.db.from('preda_sedes').insert({ ...fila, empresa_id: c.eid }); if (error) return err(error.message, 500) }
  await auditar(c.db, c.s, b.id ? 'sede_editada' : 'sede_creada', 'sede', b.id || null, { nombre: fila.nombre }); return NextResponse.json({ ok: true })
}
