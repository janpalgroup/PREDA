import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { createToken } from '@/lib/auth'
import bcrypt from 'bcryptjs'
export async function POST(req: NextRequest) {
  let { email, password, empresa_id, codigo } = await req.json()
  try {
    const db = supabaseAdmin()
    const correo = String(email || '').toLowerCase().trim()
    if (!correo || !password) return NextResponse.json({ error: 'Ingrese su correo y su contraseña' }, { status: 400 })
    // Límite de intentos: 5 fallos por correo (o 20 por IP) en 15 minutos → bloqueo temporal
    const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'ip'
    const desde = new Date(Date.now() - 15 * 60000).toISOString()
    const fallos = async () => { try { const [a, b] = await Promise.all([db.from('preda_login_intentos').select('id', { count: 'exact', head: true }).eq('clave', 'u:' + correo).gte('creado', desde), db.from('preda_login_intentos').select('id', { count: 'exact', head: true }).eq('clave', 'i:' + ip).gte('creado', desde)]); return { u: a.count || 0, i: b.count || 0 } } catch { return { u: 0, i: 0 } } }
    const f0 = await fallos(); if (f0.u >= 5 || f0.i >= 20) return NextResponse.json({ error: 'Demasiados intentos fallidos. Espere 15 minutos o pida al administrador que verifique su acceso.' }, { status: 429 })
    const fallo = async (m: string, st: number) => { try { await db.from('preda_login_intentos').insert([{ clave: 'u:' + correo }, { clave: 'i:' + ip }]) } catch {} return NextResponse.json({ error: m }, { status: st }) }
    let { data: lista, error } = await db.from('preda_usuarios').select('*').eq('email', correo).limit(1)
    if (error) throw new Error(error.message)
    if (!lista || !lista.length) { const r2 = await db.from('preda_usuarios').select('*').ilike('email', correo.replace(/[\\%_]/g, m => '\\' + m)).limit(5); lista = r2.data || [] } // correos antiguos guardados con mayúsculas
    const data = (lista || []).find((u: any) => String(u.email).toLowerCase().trim() === correo)
    if (!data) return fallo('No existe un usuario con el correo "' + correo + '". Revise que esté bien escrito (el correo de ingreso es el que se registró al crear el usuario).', 401)
    if (data.activo === false) return NextResponse.json({ error: 'Este usuario está desactivado. Pida al administrador que lo active.' }, { status: 403 })
    const ok = await bcrypt.compare(String(password), data.password || '')
    if (!ok) return fallo('Contraseña incorrecta' + (f0.u >= 2 ? ' (' + (4 - f0.u) + ' intento(s) antes del bloqueo temporal)' : ''), 401)
    if (data.totp_activo && data.totp_secret) { // segundo factor
      const cod = String(codigo || '').replace(/\s/g, '')
      if (!cod) return NextResponse.json({ requiere_2fa: true, error: 'Ingrese el código de 6 dígitos de su aplicación autenticadora' }, { status: 401 })
      const { verify } = await import('otplib'); const v = await verify({ secret: data.totp_secret, token: cod }).catch(() => ({ valid: false }))
      if (!v.valid) return fallo('Código de verificación incorrecto', 401)
    }
    try { await db.from('preda_login_intentos').delete().eq('clave', 'u:' + correo) } catch {}
    // El administrador general es independiente de las empresas: puede ingresar sin elegir ninguna
    if (data.rol === 'admin' && (!empresa_id || empresa_id === '__admin')) {   // el administrador general ingresa solo con usuario y contraseña
      const tokenA = await createToken({ id: data.id, email: data.email, nombre: data.nombre, rol: 'admin', empresa_id: '', empresa_nombre: '' })
      try { const { auditar } = await import('@/lib/auditoria'); await auditar(db, { id: data.id, nombre: data.nombre, empresa_id: null }, 'login', 'sesion', data.id) } catch {}
      const resA = NextResponse.json({ ok: true, user: { id: data.id, email: data.email, nombre: data.nombre, rol: 'admin', empresa: '' } })
      resA.cookies.set('preda_token', tokenA, { httpOnly: true, maxAge: 28800, path: '/', sameSite: 'lax' })
      return resA
    }
    if (!empresa_id || empresa_id === '__admin') {
      // Usuario de empresa: si tiene una sola empresa entra directo; si tiene varias, se le pide elegir
      const { data: todas } = await db.from('preda_empresas').select('id,nombre,activa').order('nombre')
      const permitidas = (todas || []).filter((e: any) => e.activa !== false && Array.isArray(data.empresas) && data.empresas.includes(e.id))
      if (!permitidas.length) return NextResponse.json({ error: 'Tu usuario no tiene ninguna empresa asignada. Pide al administrador que te la asigne.' }, { status: 403 })
      if (permitidas.length > 1) return NextResponse.json({ requiere_empresa: true, empresas: permitidas.map((e: any) => ({ id: e.id, nombre: e.nombre })) }, { status: 200 })
      empresa_id = permitidas[0].id
    }
    let er: any = await db.from('preda_empresas').select('id,nombre,activa').eq('id', empresa_id).single()
    if (er.error) er = await db.from('preda_empresas').select('id,nombre').eq('id', empresa_id).single()
    const emp = er.data
    if (!emp || emp.activa === false) return NextResponse.json({ error: 'Empresa no disponible' }, { status: 403 })
    if (data.rol !== 'admin' && !(Array.isArray(data.empresas) && data.empresas.includes(emp.id)))
      return NextResponse.json({ error: 'No tienes acceso a la empresa "' + emp.nombre + '". Pide al administrador que te la asigne.' }, { status: 403 })
    const token = await createToken({ id: data.id, email: data.email, nombre: data.nombre, rol: data.rol, empresa_id: emp.id, empresa_nombre: emp.nombre })
    try { const { auditar } = await import('@/lib/auditoria'); await auditar(db, { id: data.id, nombre: data.nombre, empresa_id: emp.id }, 'login', 'sesion', data.id) } catch {}
    const res = NextResponse.json({ ok: true, user: { id: data.id, email: data.email, nombre: data.nombre, rol: data.rol, empresa: emp.nombre } })
    res.cookies.set('preda_token', token, { httpOnly: true, maxAge: 28800, path: '/', sameSite: 'lax' })
    return res
  } catch (e: any) { return NextResponse.json({ error: 'Error BD: ' + e.message + '. Ejecuta ejecutar_en_supabase_v20.sql' }, { status: 500 }) }
}
