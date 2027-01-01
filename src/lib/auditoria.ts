// Registro de auditoría: quién hizo qué y cuándo. Nunca interrumpe la operación si falla (p. ej. si aún no se ejecutó el SQL).
export async function auditar(db: any, s: { id?: string; nombre?: string; email?: string; empresa_id?: string } | null | undefined, accion: string, entidad: string, entidad_id?: string | null, detalle?: any) {
  try {
    await db.from('preda_auditoria').insert({ empresa_id: s?.empresa_id || null, usuario_id: s?.id || null, usuario_nombre: s?.nombre || s?.email || null, accion, entidad, entidad_id: entidad_id || null, detalle: detalle || null })
  } catch {}
}
