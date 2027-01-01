import { NextResponse } from 'next/server'
import { getSession } from '@/lib/auth'
import { supabaseAdmin } from '@/lib/supabase'
export const dynamic = 'force-dynamic'
// Estado de seguridad de la instalación (solo administrador; el middleware ya lo exige)
export async function GET() {
  const s = await getSession(); if (!s || s.rol !== 'admin') return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
  const db = supabaseAdmin()
  const { data: us } = await db.from('preda_usuarios').select('id,activo,rol')
  const t = await db.from('preda_login_intentos').select('id', { count: 'exact', head: true })
  const { count: fallos } = await db.from('preda_login_intentos').select('id', { count: 'exact', head: true }).gte('creado', new Date(Date.now() - 86400000).toISOString())
  return NextResponse.json({
    jwt_propio: !!process.env.JWT_SECRET, datakey: !!process.env.DATA_KEY, jwt_largo: (process.env.JWT_SECRET || '').length >= 32,
    bloqueo_login: !t.error, fallos_24h: fallos || 0,
    admins_activos: (us || []).filter((u: any) => u.rol === 'admin' && u.activo !== false).length,
    groq: !!process.env.GROQ_API_KEY })
}
