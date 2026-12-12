// Alcance de datos: cada consulta queda limitada a la EMPRESA de la sesion y, para analistas,
// a los procesos que ellos mismos crearon. Admin / supervisor / gerencia ven todos los procesos de la empresa.
import { NextResponse } from 'next/server'
import { getSession } from '@/lib/auth'
import { usuarioActual } from '@/lib/usuario'
import { supabaseAdmin, supabaseTenant, modoEstricto } from '@/lib/supabase'
export type Ctx = { s: any; eid: string; jefe: boolean; todos: boolean; db: ReturnType<typeof supabaseAdmin>; admin: ReturnType<typeof supabaseAdmin> }
export const noAuth = () => NextResponse.json({ error: 'No autenticado' }, { status: 401 })
export const sinEmpresa = () => NextResponse.json({ error: 'Sesión sin empresa: cierra sesión y vuelve a ingresar eligiendo la empresa' }, { status: 401 })
export async function getCtx(): Promise<Ctx | NextResponse> {
  const s = await getSession(); if (!s) return noAuth()
  if (!s.empresa_id) return sinEmpresa()
  const db = supabaseAdmin()
  // Estado ACTUAL del usuario: rol, activo y empresas permitidas (los cambios del administrador rigen al instante)
  const u = await usuarioActual(db, s.id)
  if (!u) return noAuth()
  if (u.activo === false) return NextResponse.json({ error: 'Usuario desactivado' }, { status: 401 })
  const rol = u.rol || s.rol
  if (rol !== 'admin' && Array.isArray(u.empresas) && !u.empresas.includes(s.empresa_id)) return NextResponse.json({ error: 'Sin acceso a esta empresa' }, { status: 403 })
  return { s: { ...s, rol }, eid: s.empresa_id, jefe: rol !== 'analista' && rol !== 'planillero' && rol !== 'colaborador', todos: rol === 'admin', db: (modoEstricto() ? await supabaseTenant({ empresa_id: s.empresa_id, user_id: s.id, rol }) : db) as any, admin: db }
}
export const esCtx = (x: any): x is Ctx => !(x instanceof NextResponse)
// Procesos de Selección: son PRIVADOS del analista que los creó; solo los ve otro usuario si el creador lo agregó como colaborador.
// El administrador ve todos los de la empresa. (colaboradores = arreglo JSON de ids de usuario)
const esColab = (p: any, id: string) => Array.isArray(p?.colaboradores) && p.colaboradores.includes(id)
export async function filasProcesos(c: Ctx): Promise<any[]> {
  let r: any = await c.db.from('preda_procesos').select('id,usuario_id,colaboradores').eq('empresa_id', c.eid)
  if (r.error) r = await c.db.from('preda_procesos').select('id,usuario_id').eq('empresa_id', c.eid)
  return r.data || []
}
export async function procesosVisibles(c: Ctx): Promise<string[] | null> {
  if (c.todos) return null
  return (await filasProcesos(c)).filter((p: any) => p.usuario_id === c.s.id || esColab(p, c.s.id)).map((p: any) => p.id)
}
// ¿puede el usuario operar sobre este proceso?
export async function puedeProceso(c: Ctx, procesoId: string | null | undefined): Promise<boolean> {
  if (!procesoId) return c.todos
  let r: any = await c.db.from('preda_procesos').select('id,empresa_id,usuario_id,colaboradores').eq('id', procesoId).single()
  if (r.error) r = await c.db.from('preda_procesos').select('id,empresa_id,usuario_id').eq('id', procesoId).single()
  const data = r.data
  if (!data || data.empresa_id !== c.eid) return false
  return c.todos || data.usuario_id === c.s.id || esColab(data, c.s.id)
}
// Aplica el alcance a una consulta de una tabla con empresa_id y proceso_id
export async function acotar(c: Ctx, q: any, opts: { proceso_id?: string | null; propio?: boolean } = {}) {
  q = q.eq('empresa_id', c.eid)
  if (opts.proceso_id) {
    if (!(await puedeProceso(c, opts.proceso_id))) return null
    return q.eq('proceso_id', opts.proceso_id)
  }
  const ids = await procesosVisibles(c)
  if (ids) q = ids.length ? q.or('proceso_id.in.(' + ids.join(',') + '),usuario_id.eq.' + c.s.id) : q.eq('usuario_id', c.s.id)
  return q
}
