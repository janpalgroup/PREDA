import { NextRequest, NextResponse } from 'next/server'
import { getSession, createToken } from '@/lib/auth'
import { supabaseAdmin } from '@/lib/supabase'
// Solo el administrador general puede entrar/salir de una empresa con la sesion abierta (los demas usuarios: cerrar sesion).
export async function POST(req: NextRequest) {
  const s = await getSession()
  if (!s || s.rol !== 'admin') return NextResponse.json({ error: 'Para cambiar de empresa cierre sesión e ingrese de nuevo.' }, { status: 403 })
  const { empresa_id } = await req.json().catch(() => ({}))
  let emp: any = { id: '', nombre: '' }
  if (empresa_id && empresa_id !== '__admin') {
    const { data } = await supabaseAdmin().from('preda_empresas').select('id,nombre,activa').eq('id', String(empresa_id)).maybeSingle()
    if (!data || data.activa === false) return NextResponse.json({ error: 'Empresa no disponible' }, { status: 403 })
    emp = data
  }
  const token = await createToken({ id: s.id, email: s.email, nombre: s.nombre, rol: 'admin', empresa_id: emp.id, empresa_nombre: emp.nombre })
  const res = NextResponse.json({ ok: true })
  res.cookies.set('preda_token', token, { httpOnly: true, maxAge: 28800, path: '/', sameSite: 'lax' })
  return res
}
