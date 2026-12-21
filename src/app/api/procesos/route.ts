import { validarCupo } from '@/lib/plan'
import { NextRequest, NextResponse } from 'next/server'
import { getCtx, esCtx, puedeProceso, procesosVisibles } from '@/lib/alcance'
const CAMPOS = ['nombre', 'empresa', 'cargo', 'deadline', 'estado', 'modalidad', 'ciudad', 'descripcion', 'requisitos', 'perfil']
const pick = (b: any) => { const o: any = {}; for (const k of CAMPOS) if (b[k] !== undefined) o[k] = b[k]; return o }
export async function GET(req: NextRequest) {
  const c = await getCtx(); if (!esCtx(c)) return c
  const id = req.nextUrl.searchParams.get('id')
  if (id) {
    if (!(await puedeProceso(c, id))) return NextResponse.json({ error: 'Proceso no disponible' }, { status: 404 })
    const { data, error } = await c.db.from('preda_procesos').select('*').eq('id', id).single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ proceso: data })
  }
  if (req.nextUrl.searchParams.get('usuarios')) { // usuarios de esta empresa con los que se puede compartir un proceso
    const { data } = await c.admin.from('preda_usuarios').select('id,nombre,email,rol,empresas,activo')
    return NextResponse.json({ usuarios: (data || []).filter((u: any) => u.activo !== false && u.id !== c.s.id && (u.rol === 'admin' || (Array.isArray(u.empresas) && u.empresas.includes(c.eid)))).map((u: any) => ({ id: u.id, nombre: u.nombre, email: u.email, rol: u.rol })) })
  }
  let q = c.db.from('preda_procesos').select('*').eq('empresa_id', c.eid).order('created_at', { ascending: false })
  const { data, error } = await q
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  const vis = await procesosVisibles(c)   // privados del analista creador (y sus colaboradores)
  return NextResponse.json({ procesos: (data || []).filter((x: any) => !vis || vis.includes(x.id)).map((x: any) => ({ ...x, es_mio: x.usuario_id === c.s.id })), puede_recomendar: c.jefe })
}
export async function POST(req: NextRequest) {
  const c = await getCtx(); if (!esCtx(c)) return c
  const body = await req.json()
  if (body.id) {
    if (!(await puedeProceso(c, body.id))) return NextResponse.json({ error: 'Proceso no disponible' }, { status: 403 })
    const upd: any = { ...pick(body), updated_at: new Date().toISOString() }
    if (Array.isArray(body.colaboradores)) { // solo el creador (o el administrador) decide quién participa
      const { data: o } = await c.db.from('preda_procesos').select('usuario_id').eq('id', body.id).single()
      if (!c.todos && o?.usuario_id !== c.s.id) return NextResponse.json({ error: 'Solo quien creó el proceso puede dar acceso a otros analistas' }, { status: 403 })
      upd.colaboradores = body.colaboradores.map(String)
    }
    const { data, error } = await c.db.from('preda_procesos').update(upd).eq('id', body.id).eq('empresa_id', c.eid).select().single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ proceso: data })
  }
  if (!String(body.nombre || '').trim()) return NextResponse.json({ error: 'El nombre del proceso es obligatorio' }, { status: 400 })
  { const m = await validarCupo(c.db, c.eid, 'procesos'); if (m) return NextResponse.json({ error: m }, { status: 402 }) }
  const { data, error } = await c.db.from('preda_procesos').insert({ ...pick(body), empresa_id: c.eid, usuario_id: c.s.id }).select().single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ proceso: data })
}
export async function DELETE(req: NextRequest) {
  const c = await getCtx(); if (!esCtx(c)) return c
  const { id } = await req.json()
  if (!(await puedeProceso(c, id))) return NextResponse.json({ error: 'Proceso no disponible' }, { status: 403 })
  const { error } = await c.db.from('preda_procesos').delete().eq('id', id).eq('empresa_id', c.eid)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
