import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { enviarCorreo, plantillaCorreo } from '@/lib/correo'
export const dynamic = 'force-dynamic'
// El usuario pide restablecer su clave. La respuesta es SIEMPRE la misma (no revela si el correo existe).
const OK = () => NextResponse.json({ ok: true })
export async function POST(req: NextRequest) {
  try {
    const { email, empresa_id } = await req.json(); const correo = String(email || '').toLowerCase().trim()
    if (!/^\S+@\S+\.\S+$/.test(correo)) return OK()
    const db = supabaseAdmin(); const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'ip'
    const hora = new Date(Date.now() - 3600e3).toISOString()
    const { count: porIp } = await db.from('preda_reset_solicitudes').select('id', { count: 'exact', head: true }).eq('ip', ip).gte('created_at', hora)
    if ((porIp || 0) >= 10) return OK()
    const { data: u } = await db.from('preda_usuarios').select('id,nombre,email,rol,activo,empresas').eq('email', correo).maybeSingle()
    if (!u || u.activo === false || u.rol === 'admin') return OK()   // el administrador general se restablece por otra vía
    const emp = Array.isArray(u.empresas) ? (u.empresas.includes(empresa_id) ? empresa_id : u.empresas[0]) : null
    const { count: previas } = await db.from('preda_reset_solicitudes').select('id', { count: 'exact', head: true }).eq('usuario_id', u.id).eq('estado', 'pendiente').gte('created_at', new Date(Date.now() - 600e3).toISOString())
    if ((previas || 0) > 0) return OK()
    await db.from('preda_reset_solicitudes').insert({ usuario_id: u.id, empresa_id: emp, estado: 'pendiente', ip })
    // avisa por correo a quien debe aprobar (administrador de su empresa; si no hay, administradores generales)
    const { data: todos } = await db.from('preda_usuarios').select('email,rol,empresas,activo').in('rol', ['admin_empresa', 'admin'])
    const act = (todos || []).filter((x: any) => x.activo !== false)
    let aprob = u.rol === 'admin_empresa' ? [] : act.filter((x: any) => x.rol === 'admin_empresa' && Array.isArray(x.empresas) && x.empresas.includes(emp))
    if (!aprob.length) aprob = act.filter((x: any) => x.rol === 'admin')
    for (const x of aprob) await enviarCorreo(x.email, 'PREDA · Solicitud de restablecer contraseña', plantillaCorreo('Solicitud pendiente', `<b>${u.nombre}</b> (${u.email}) pidió restablecer su contraseña. Ingrese a PREDA y apruébela o recházela en su panel.`))
  } catch {}
  return OK()
}
