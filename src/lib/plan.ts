// Planes de cobro manuales. Un límite vacío = ilimitado. Si aún no se ejecutó el SQL v21, nada se bloquea.
export type Estado = 'gratis' | 'activo' | 'vencido' | 'suspendido'
export function estadoEfectivo(e: any): Estado {
  const st = (e?.plan_estado || 'gratis') as Estado
  if (st === 'activo' && e?.plan_vence && new Date(e.plan_vence + 'T23:59:59').getTime() < Date.now()) return 'vencido'
  return st
}
export async function uso(db: any, empresaId: string) {
  const [p, c, u] = await Promise.all([
    db.from('preda_procesos').select('id', { count: 'exact', head: true }).eq('empresa_id', empresaId),
    db.from('preda_candidatos').select('id', { count: 'exact', head: true }).eq('empresa_id', empresaId),
    db.from('preda_usuarios').select('id,rol,activo,empresas'),
  ])
  const usuarios = (u.data || []).filter((x: any) => x.activo && x.rol !== 'admin' && Array.isArray(x.empresas) && x.empresas.includes(empresaId)).length
  return { usuarios, procesos: p.count || 0, candidatos: c.count || 0 }
}
export async function planDeEmpresa(db: any, empresaId: string) {
  const { data: e, error } = await db.from('preda_empresas').select('*').eq('id', empresaId).single()
  if (error || !e || !('plan_estado' in e)) return null
  let plan: any = null
  if (e.plan_id) { const r = await db.from('preda_planes').select('*').eq('id', e.plan_id).single(); plan = r.data || null }
  return { empresa: e, plan, estado: estadoEfectivo(e) }
}
const ETQ: any = { usuarios: 'usuarios', procesos: 'procesos', candidatos: 'candidatos' }
// Devuelve un mensaje de error si la empresa no puede crear más de ese recurso; null si puede.
export async function validarCupo(db: any, empresaId: string, recurso: 'usuarios' | 'procesos' | 'candidatos', quitarUsuario?: string): Promise<string | null> {
  try {
    const pe = await planDeEmpresa(db, empresaId); if (!pe) return null
    if (pe.estado === 'vencido') return 'El plan de esta empresa está vencido. Contacta al administrador para renovarlo (tus datos siguen intactos).'
    if (pe.estado === 'suspendido') return 'El plan de esta empresa está suspendido. Contacta al administrador (tus datos siguen intactos).'
    const lim = pe.plan?.['max_' + recurso]; if (lim === null || lim === undefined) return null
    const u: any = await uso(db, empresaId)
    let n = u[recurso]; if (recurso === 'usuarios' && quitarUsuario) n = Math.max(0, n)
    if (n >= lim) return `Tu plan "${pe.plan.nombre}" permite hasta ${lim} ${ETQ[recurso]} y ya los alcanzaste. Pide al administrador cambiar de plan.`
    return null
  } catch { return null }
}
