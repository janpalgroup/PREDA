import { createHash, randomBytes } from 'crypto'
import bcrypt from 'bcryptjs'
import { validarCupo } from '@/lib/plan'
import { invalidarUsuarios } from '@/lib/usuario'
import { enviarCorreo, plantillaCorreo } from '@/lib/correo'
// Vincula cada empleado con su usuario del portal (por correo) y, si se pide, CREA el usuario «colaborador» con acceso al portal.
// El usuario nuevo recibe una clave aleatoria que nadie conoce y un enlace de activación (72 h, un solo uso) para crear la suya.
export type OptVinculo = { crear: boolean; origin: string; ids?: string[] | null; dnis?: string[] | null }
export async function vincularEmpleados(c: any, o: OptVinculo) {
  const eid = c.eid, db = c.admin
  const puedeCrear = o.crear && ['admin', 'admin_empresa'].includes(c.s.rol)
  let q = c.db.from('preda_empleados').select('id,nombres,apellidos,email,dni').eq('empresa_id', eid).eq('estado', 'activo').is('usuario_id', null)
  if (o.ids?.length) q = q.in('id', o.ids); if (o.dnis?.length) q = q.in('dni', o.dnis)
  const { data: emps } = await q
  const { data: us } = await db.from('preda_usuarios').select('id,nombre,email,rol,empresas,activo')
  const { data: ya } = await c.db.from('preda_empleados').select('usuario_id').eq('empresa_id', eid).not('usuario_id', 'is', null)
  const usados = new Set((ya || []).map((x: any) => x.usuario_id)); const porCorreo = new Map<string, any>((us || []).map((u: any) => [String(u.email).toLowerCase(), u]))
  const r = { revisados: (emps || []).length, vinculados: 0, creados: 0, sin_correo: 0, omitidos: [] as { empleado: string; motivo: string }[], enlaces: [] as { empleado: string; email: string; link: string; correo: boolean }[] }
  const nombre = (e: any) => (e.apellidos + ', ' + e.nombres).trim()
  for (const e of emps || []) {
    const mail = String(e.email || '').toLowerCase().trim()
    if (!/^\S+@\S+\.\S+$/.test(mail)) { r.sin_correo++; r.omitidos.push({ empleado: nombre(e), motivo: 'No tiene correo válido en su ficha' }); continue }
    let u = porCorreo.get(mail)
    if (u) {
      if (u.rol === 'admin' || u.rol === 'admin_empresa') { r.omitidos.push({ empleado: nombre(e), motivo: 'Su correo pertenece a un administrador' }); continue }
      if (!(Array.isArray(u.empresas) && u.empresas.includes(eid))) { r.omitidos.push({ empleado: nombre(e), motivo: 'Su correo ya está registrado en otra empresa' }); continue }
      if (usados.has(u.id)) { r.omitidos.push({ empleado: nombre(e), motivo: 'Ese usuario ya está vinculado a otro empleado' }); continue }
      await c.db.from('preda_empleados').update({ usuario_id: u.id }).eq('empresa_id', eid).eq('id', e.id); usados.add(u.id); r.vinculados++; continue
    }
    if (!puedeCrear) { r.omitidos.push({ empleado: nombre(e), motivo: o.crear ? 'Solo el administrador puede crear usuarios' : 'No existe usuario con ese correo' }); continue }
    const cupo = await validarCupo(db, eid, 'usuarios'); if (cupo) { r.omitidos.push({ empleado: nombre(e), motivo: cupo }); continue }
    const { data: nu, error } = await db.from('preda_usuarios').insert({ nombre: nombre(e).replace(', ', ' '), email: mail, activo: true, rol: 'colaborador', password: await bcrypt.hash(randomBytes(24).toString('hex'), 10), empresas: [eid], permisos: ['portal:mi'] }).select('id,email,empresas,rol').single()
    if (error || !nu) { r.omitidos.push({ empleado: nombre(e), motivo: error?.message || 'No se pudo crear el usuario' }); continue }
    porCorreo.set(mail, nu); usados.add(nu.id)
    await c.db.from('preda_empleados').update({ usuario_id: nu.id }).eq('empresa_id', eid).eq('id', e.id)
    const token = randomBytes(32).toString('hex')
    await db.from('preda_reset_solicitudes').insert({ usuario_id: nu.id, empresa_id: eid, estado: 'aprobada', token_hash: createHash('sha256').update(token).digest('hex'), expira: new Date(Date.now() + 72 * 3600e3).toISOString(), aprobado_por: c.s.id, resuelto_at: new Date().toISOString() })
    const link = o.origin + '/restablecer?token=' + token
    r.creados++; r.enlaces.push({ empleado: nombre(e), email: mail, link, correo: false })
  }
  // correos de activación (en grupos de 5)
  for (let i = 0; i < r.enlaces.length; i += 5) await Promise.all(r.enlaces.slice(i, i + 5).map(async x => { x.correo = await enviarCorreo(x.email, 'PREDA · Active su acceso', plantillaCorreo('Bienvenido a PREDA', `Su empresa le creó un acceso a <b>Mi portal</b> (boletas, vacaciones, solicitudes y marcación de asistencia).<br><br>Cree su contraseña aquí (el enlace vence en 72 horas y sirve una sola vez):<br><br><a href="${x.link}">${x.link}</a>`)) }))
  invalidarUsuarios()
  return r
}
