// Estado actual del usuario (rol, activo, empresas, permisos) con caché corta en memoria para no repetir la misma consulta
// 3-4 veces en cada petición. Los cambios del administrador rigen en un máximo de TTL segundos.
const TTL = 15000
const cache = new Map<string, { t: number; v: any }>()
export async function usuarioActual(db: any, id: string): Promise<any | null> {
  const k = String(id), hit = cache.get(k); if (hit && Date.now() - hit.t < TTL) return hit.v
  let r: any = await db.from('preda_usuarios').select('rol,nombre,activo,empresas,permisos').eq('id', id).single()
  if (r.error) r = await db.from('preda_usuarios').select('rol,nombre,activo,empresas').eq('id', id).single()
  if (r.error) r = await db.from('preda_usuarios').select('rol,nombre,activo').eq('id', id).single()
  const v = r.data || null; if (v) { cache.set(k, { t: Date.now(), v }); if (cache.size > 500) cache.clear() }
  return v
}
export const invalidarUsuarios = () => cache.clear()
