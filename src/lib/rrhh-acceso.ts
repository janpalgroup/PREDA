import { usuarioActual } from '@/lib/usuario'
// Acceso a descansos/comisiones: el administrador y gerencia ven todo; un supervisor o jefe de ventas ve solo su equipo
// (empleados cuyo "supervisor" es él). Requiere que su usuario esté vinculado a un empleado (preda_empleados.usuario_id).
import { efectivos } from '@/lib/permisos'
// Alcance de visión de un jefe/supervisor: configurable por persona (propio | equipo | todos). Por defecto: asesor → propio; supervisor, jefe de sala o de ventas → equipo.
export const ALCANCES: Record<string, string> = { propio: 'Solo lo propio', equipo: 'Su equipo (directo e indirecto, de cualquier proyecto)', todos: 'Todas las ventas de la empresa' }
export function alcanceDe(yo: any): 'propio' | 'equipo' | 'todos' { const a = yo?.alcance_comisiones; if (a === 'propio' || a === 'equipo' || a === 'todos') return a; return yo?.puesto_comercial === 'asesor' ? 'propio' : 'equipo' }
// Todos los que dependen de una persona en la cadena de supervisión (directos e indirectos)
export function subordinados(id: string, todos: { id: string; supervisor_id?: string | null }[]): string[] {
  const vistos = new Set<string>([id]), out: string[] = []; let fila = [id]
  while (fila.length) { const sig: string[] = []; for (const e of todos) if (e.supervisor_id && fila.includes(e.supervisor_id) && !vistos.has(e.id)) { vistos.add(e.id); out.push(e.id); sig.push(e.id) } fila = sig }
  return out
}
export async function acceso(c: any, clave: string): Promise<{ ok: boolean; equipo: string[] | null; yo?: any; motivo?: string; modo?: 'todos' | 'equipo' | 'propio'; proyectos: string[] }> {
  const u = await usuarioActual(c.admin, c.s.id)
  const rol = u?.rol || c.s.rol
  if (!efectivos(rol, u?.permisos).includes(clave)) return { ok: false, equipo: [], proyectos: [], motivo: 'Sin permiso para esta sección' }
  if (rol === 'admin' || rol === 'admin_empresa' || rol === 'gerencia' || rol === 'planillero') return { ok: true, equipo: null, modo: 'todos', proyectos: [] }
  const { data: yo } = await c.db.from('preda_empleados').select('*').eq('empresa_id', c.eid).eq('usuario_id', c.s.id).maybeSingle()
  if (!yo) return { ok: false, equipo: [], proyectos: [], motivo: 'Su usuario no está vinculado a un empleado de esta empresa (pida al administrador vincularlo en la ficha del empleado)' }
  const { data: pr } = await c.db.from('preda_com_proyectos').select('id').eq('empresa_id', c.eid).eq('responsable_id', yo.id); const mis = (pr || []).map((x: any) => x.id)
  const alc = alcanceDe(yo)
  if (alc === 'propio') return { ok: true, equipo: [], yo, modo: 'propio', proyectos: [] }
  const { data: todos } = await c.db.from('preda_empleados').select('id,supervisor_id,puesto_comercial').eq('empresa_id', c.eid)
  if (alc === 'todos') return { ok: true, equipo: (todos || []).filter((x: any) => x.id !== yo.id).map((x: any) => x.id), yo, modo: 'equipo', proyectos: mis }
  return { ok: true, equipo: subordinados(yo.id, todos || []), yo, modo: 'equipo', proyectos: mis }
}
