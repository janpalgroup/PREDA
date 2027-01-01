import { invalidarUsuarios } from '@/lib/usuario'
import { quitarDeEmpresa, eliminarSiSinEmpresa } from '@/lib/borrado'
import { validarClave } from '@/lib/clave'
import { validarCupo } from '@/lib/plan'
import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/auth'
import { supabaseAdmin } from '@/lib/supabase'
import { TODAS } from '@/lib/permisos'
import bcrypt from 'bcryptjs'
const ROLES = ['admin', 'admin_empresa', 'supervisor', 'gerencia', 'analista', 'planillero', 'colaborador']
// Un administrador de empresa: exactamente 1 empresa y solo 1 administrador por empresa
async function validarAdminEmpresa(db: any, id: string | null, empresas: any): Promise<string | null> {
  if (!Array.isArray(empresas) || empresas.length !== 1) return 'El administrador de empresa debe tener exactamente UNA empresa asignada'
  const { data } = await db.from('preda_usuarios').select('id,nombre,empresas').eq('rol', 'admin_empresa')
  const otro = (data || []).find((u: any) => u.id !== id && Array.isArray(u.empresas) && u.empresas.includes(empresas[0]))
  return otro ? 'Esa empresa ya tiene su administrador (' + otro.nombre + '). Solo se permite uno por empresa.' : null
}
export async function GET() {
  const s = await getSession(); if (!s || s.rol !== 'admin') return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
  const db = supabaseAdmin()
  let r: any = await db.from('preda_usuarios').select('id,nombre,email,rol,activo,permisos,empresas,created_at').order('created_at', { ascending: false })
  if (r.error) r = await db.from('preda_usuarios').select('id,nombre,email,rol,activo,created_at').order('created_at', { ascending: false })
  if (r.error) return NextResponse.json({ error: r.error.message }, { status: 500 })
  return NextResponse.json({ usuarios: r.data || [] })
}
export async function POST(req: NextRequest) {
  invalidarUsuarios()
  const s = await getSession(); if (!s || s.rol !== 'admin') return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
  const body = await req.json()
  const db = supabaseAdmin()
  if (body.password !== undefined && body.password !== '' && validarClave(String(body.password))) return NextResponse.json({ error: validarClave(String(body.password)) }, { status: 400 })
  if (body.rol !== undefined && !ROLES.includes(body.rol)) return NextResponse.json({ error: 'Rol invalido' }, { status: 400 })
  if (body.permisos !== undefined && body.permisos !== null) {
    if (!Array.isArray(body.permisos)) return NextResponse.json({ error: 'permisos debe ser una lista' }, { status: 400 })
    body.permisos = body.permisos.filter((k: any) => TODAS.includes(k))
  }
  if (body.empresas !== undefined && body.empresas !== null) {
    if (!Array.isArray(body.empresas)) return NextResponse.json({ error: 'empresas debe ser una lista' }, { status: 400 })
    const { data: ex } = await db.from('preda_empresas').select('id'); const ok = (ex || []).map((e: any) => e.id)
    body.empresas = body.empresas.filter((x: any) => ok.includes(x))
  }
  if (body.id && body.quitar_de) {
    const { data: t } = await db.from('preda_usuarios').select('rol,empresas').eq('id', body.id).single()
    if (!t || t.rol === 'admin') return NextResponse.json({ error: 'Usuario no válido para quitar' }, { status: 400 })
    if (body.id === s.id) return NextResponse.json({ error: 'No puede quitarse a sí mismo' }, { status: 400 })
    const { error } = await db.from('preda_usuarios').update({ ...quitarDeEmpresa(t.empresas, String(body.quitar_de)), updated_at: new Date().toISOString() }).eq('id', body.id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    const est = await eliminarSiSinEmpresa(db, body.id, quitarDeEmpresa(t.empresas, String(body.quitar_de)).empresas)
    invalidarUsuarios(); return NextResponse.json({ ok: true, estado: est })
  }
  if (body.id && body.eliminar_sin_empresa) {
    const { data: t } = await db.from('preda_usuarios').select('rol,empresas').eq('id', body.id).single()
    if (!t || t.rol === 'admin' || (Array.isArray(t.empresas) && t.empresas.length)) return NextResponse.json({ error: 'Solo se eliminan usuarios sin empresa' }, { status: 400 })
    const est = await eliminarSiSinEmpresa(db, body.id, [])
    invalidarUsuarios(); return NextResponse.json({ ok: true, estado: est })
  }
  if (body.id) {
    const { id, password, ...u } = body
    { const { data: t0 } = await db.from('preda_usuarios').select('rol,empresas').eq('id', id).single()
      const rolF = u.rol ?? t0?.rol, empF = u.empresas ?? t0?.empresas
      if (rolF === 'admin_empresa' && (u.rol !== undefined || u.empresas !== undefined)) { const m = await validarAdminEmpresa(db, id, empF); if (m) return NextResponse.json({ error: m }, { status: 400 }) } }
    if (id === s.id && (u.activo === false || (u.rol && u.rol !== 'admin'))) return NextResponse.json({ error: 'No puedes desactivarte ni quitarte el rol de administrador a ti mismo' }, { status: 400 })
    const updates: any = { ...u, updated_at: new Date().toISOString() }
    if (password) updates.password = await bcrypt.hash(password, 10)
    let r: any = await db.from('preda_usuarios').update(updates).eq('id', id).select('id,nombre,email,rol,activo,permisos,empresas').single()
    if (r.error && /permisos|empresas/.test(r.error.message)) {
      return NextResponse.json({ error: 'Falta una columna: ejecuta ejecutar_en_supabase_v20.sql en Supabase.' }, { status: 500 })
    }
    if (r.error) return NextResponse.json({ error: r.error.message }, { status: 500 })
    invalidarUsuarios()
    return NextResponse.json({ usuario: r.data })
  }
  if (!body.nombre || !body.email) return NextResponse.json({ error: 'Nombre y email requeridos' }, { status: 400 })
  const correo = String(body.email).toLowerCase().trim()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return NextResponse.json({ error: 'El correo no tiene un formato válido' }, { status: 400 })
  if (!body.password || validarClave(String(body.password))) return NextResponse.json({ error: validarClave(String(body.password || '')) || 'Ingrese una contraseña' }, { status: 400 })
  if ((body.rol || 'analista') !== 'admin' && !(Array.isArray(body.empresas) && body.empresas.length)) return NextResponse.json({ error: 'Asigne al menos una empresa al usuario: sin empresa no podría ingresar' }, { status: 400 })
  if (body.rol === 'admin_empresa') { const m = await validarAdminEmpresa(db, null, body.empresas); if (m) return NextResponse.json({ error: m }, { status: 400 }) }
  const { data: dup } = await db.from('preda_usuarios').select('id').eq('email', correo).limit(1)
  if (dup && dup.length) return NextResponse.json({ error: 'Ya existe un usuario con el correo ' + correo }, { status: 409 })
  if (body.rol !== 'admin') for (const eid of (body.empresas || [])) { const m = await validarCupo(db, eid, 'usuarios'); if (m) return NextResponse.json({ error: m }, { status: 402 }) }
  const hash = await bcrypt.hash(String(body.password), 10)
  const row: any = { nombre: body.nombre, email: correo, activo: true, rol: body.rol || 'analista', password: hash }
  if (body.permisos !== undefined) row.permisos = body.permisos
  if (body.empresas !== undefined) row.empresas = body.empresas
  const { data, error } = await db.from('preda_usuarios').insert(row).select('id,nombre,email,rol,activo').single()
  if (error) return NextResponse.json({ error: /duplicate|unique/i.test(error.message) ? 'Ya existe un usuario con ese correo' : error.message }, { status: 500 })
  // verificación: el usuario recién creado debe poder autenticarse (existe, activo, contraseña correcta y empresa asignada)
  const { data: chk } = await db.from('preda_usuarios').select('password,activo,empresas,rol').eq('id', data.id).single()
  const verificado = !!chk && chk.activo !== false && await bcrypt.compare(String(body.password), chk.password) && (chk.rol === 'admin' || (Array.isArray(chk.empresas) && chk.empresas.length > 0))
  return NextResponse.json({ usuario: data, verificado })
}
