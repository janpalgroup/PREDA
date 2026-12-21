// Lógica pura del borrado manual de empresa/personal (testeable).
export type UsuarioB = { id: string; rol: string; empresas?: string[] | null }
// Devuelve qué usuarios se eliminan (exclusivos de la empresa) y de cuáles solo se quita la empresa (comparten otras).
export function clasificarUsuarios(us: UsuarioB[], eid: string, modo: 'datos' | 'empresa', vinculados: Set<string>) {
  const eliminar: string[] = [], quitarEmpresa: string[] = []
  for (const u of us) {
    if (u.rol === 'admin') continue
    const emp = Array.isArray(u.empresas) ? u.empresas : []
    if (!emp.includes(eid)) continue
    const esDePersonal = modo === 'empresa' || vinculados.has(u.id) || u.rol === 'colaborador'
    if (!esDePersonal) continue
    if (emp.length === 1) eliminar.push(u.id); else quitarEmpresa.push(u.id)
  }
  return { eliminar, quitarEmpresa }
}
// Borra primero las tablas dependientes (en paralelo) y al final las "finales" (empleados), para no chocar con dependencias.
export async function borrarPorFases(db: any, tablas: string[], eid: string, finales: string[], reg: (t: string, count: number | null, error: any) => void) {
  const hijas = tablas.filter(t => !finales.includes(t)), fin = tablas.filter(t => finales.includes(t))
  const una = async (t: string) => { const { count, error } = await db.from(t).delete({ count: 'exact' }).eq('empresa_id', eid); reg(t, count ?? null, error) }
  await Promise.all(hijas.map(una))
  for (const t of fin) await una(t)
}
// «Quitar» a un usuario de una empresa: no se borra el usuario ni sus datos; solo pierde el acceso a esa empresa.
// Si no le quedan empresas, queda desactivado (para que nadie ingrese sin empresa).
export function quitarDeEmpresa(empresas: string[] | null | undefined, eid: string) {
  const resto = (Array.isArray(empresas) ? empresas : []).filter(x => x !== eid)
  return { empresas: resto, ...(resto.length ? {} : { activo: false }) }
}

// Si al quitar a un usuario no le quedan empresas, se elimina del todo (su acceso desaparece; los datos de la empresa se conservan).
// Si la base lo impide por referencias, queda desactivado.
export async function eliminarSiSinEmpresa(db: any, id: string, empresasRestantes: string[]) {
  if (empresasRestantes.length) return 'quitado'
  const { error } = await db.from('preda_usuarios').delete().eq('id', id)
  if (!error) return 'eliminado'
  await db.from('preda_usuarios').update({ activo: false, empresas: [] }).eq('id', id)
  return 'desactivado'
}
