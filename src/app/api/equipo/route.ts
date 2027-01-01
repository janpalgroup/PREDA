import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { actorAdmin, esActor, ROLES_GESTIONABLES } from '@/lib/equipo'
import { TODAS, porDefectoRol } from '@/lib/permisos'
import { validarClave } from '@/lib/clave'
import { validarCupo } from '@/lib/plan'
import { invalidarUsuarios } from '@/lib/usuario'
import { quitarDeEmpresa, eliminarSiSinEmpresa } from '@/lib/borrado'
import { auditar } from '@/lib/auditoria'
export const dynamic = 'force-dynamic'
// Gestión del equipo de UNA empresa por su administrador de empresa
export async function GET() {
  const a = await actorAdmin(); if (!esActor(a)) return a
  if (a.rol !== 'admin_empresa') return NextResponse.json({ error: 'Use el panel de empresas y usuarios' }, { status: 400 })
  const { data, error } = await a.db.from('preda_usuarios').select('id,nombre,email,rol,activo,permisos,empresas,created_at').order('created_at', { ascending: false })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  const equipo = (data || []).filter((u: any) => ROLES_GESTIONABLES.includes(u.rol) && Array.isArray(u.empresas) && u.empresas.includes(a.empresa)).map((u: any) => ({ ...u, empresas: undefined }))
  return NextResponse.json({ equipo, permitidos: a.ef })
}
export async function POST(req: NextRequest) {
  const a = await actorAdmin(); if (!esActor(a)) return a
  if (a.rol !== 'admin_empresa') return NextResponse.json({ error: 'Use el panel de empresas y usuarios' }, { status: 400 })
  const b = await req.json(); const db = a.db
  const limitar = (rol: string, p: any): string[] => (Array.isArray(p) ? p : porDefectoRol(rol)).filter((k: any) => TODAS.includes(k) && a.ef.includes(k))   // nunca más de lo que él mismo tiene
  if (b.rol !== undefined && !ROLES_GESTIONABLES.includes(b.rol)) return NextResponse.json({ error: 'Rol no permitido' }, { status: 400 })
  if (b.password && validarClave(String(b.password))) return NextResponse.json({ error: validarClave(String(b.password)) }, { status: 400 })
  if (b.id) {
    const { data: t } = await db.from('preda_usuarios').select('id,rol,activo,empresas,permisos').eq('id', b.id).single()
    if (!t || !ROLES_GESTIONABLES.includes(t.rol) || !Array.isArray(t.empresas) || !t.empresas.includes(a.empresa)) return NextResponse.json({ error: 'Usuario no encontrado en su empresa' }, { status: 404 })
    if (b.quitar === true) {
      if (b.id === a.s.id) return NextResponse.json({ error: 'No puede quitarse a sí mismo' }, { status: 400 })
      const { error } = await db.from('preda_usuarios').update({ ...quitarDeEmpresa(t.empresas, a.empresa!), updated_at: new Date().toISOString() }).eq('id', b.id)
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      const est = await eliminarSiSinEmpresa(db, b.id, quitarDeEmpresa(t.empresas, a.empresa!).empresas)
      invalidarUsuarios(); await auditar(db, a.s, 'usuario_quitado_de_empresa', 'usuario', b.id, { estado: est })
      return NextResponse.json({ ok: true })
    }
    const up: any = { updated_at: new Date().toISOString() }
    if (b.nombre) up.nombre = String(b.nombre).trim()
    if (b.rol) up.rol = b.rol
    if (b.activo !== undefined) up.activo = !!b.activo
    if (b.permisos !== undefined) up.permisos = limitar(b.rol || t.rol, b.permisos)
    if (b.password) up.password = await bcrypt.hash(String(b.password), 10)
    if (up.activo === true && t.activo === false) { const m = await validarCupo(db, a.empresa!, 'usuarios'); if (m) return NextResponse.json({ error: m }, { status: 402 }) }
    const { error } = await db.from('preda_usuarios').update(up).eq('id', b.id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    invalidarUsuarios(); await auditar(db, a.s, 'usuario_editado', 'usuario', b.id, { campos: Object.keys(up).filter(k => k !== 'updated_at' && k !== 'password'), clave_cambiada: !!b.password })
    return NextResponse.json({ ok: true })
  }
  const correo = String(b.email || '').toLowerCase().trim()
  if (!b.nombre || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return NextResponse.json({ error: 'Nombre y correo válido son obligatorios' }, { status: 400 })
  if (!b.password) return NextResponse.json({ error: 'Ingrese una contraseña' }, { status: 400 })
  const { data: dup } = await db.from('preda_usuarios').select('id').eq('email', correo).limit(1)
  if (dup && dup.length) return NextResponse.json({ error: 'Ya existe un usuario con el correo ' + correo }, { status: 409 })
  const m = await validarCupo(db, a.empresa!, 'usuarios'); if (m) return NextResponse.json({ error: m }, { status: 402 })
  const rol = b.rol || 'analista'
  const { data, error } = await db.from('preda_usuarios').insert({ nombre: String(b.nombre).trim(), email: correo, activo: true, rol, password: await bcrypt.hash(String(b.password), 10), empresas: [a.empresa], permisos: limitar(rol, b.permisos) }).select('id').single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  invalidarUsuarios(); await auditar(db, a.s, 'usuario_creado', 'usuario', data.id, { rol })
  return NextResponse.json({ ok: true, id: data.id })
}
