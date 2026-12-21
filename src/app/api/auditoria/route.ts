import { NextRequest, NextResponse } from 'next/server'
import { getCtx, esCtx } from '@/lib/alcance'
export const dynamic = 'force-dynamic'
export async function GET(req: NextRequest) {
  const c = await getCtx(); if (!esCtx(c)) return c
  if (!c.jefe) return NextResponse.json({ error: 'Solo jefatura o administrador' }, { status: 403 })
  const q = req.nextUrl.searchParams
  let qb = c.db.from('preda_auditoria').select('*').eq('empresa_id', c.eid).order('created_at', { ascending: false }).limit(Math.min(Number(q.get('limite')) || 200, 500))
  if (q.get('accion')) qb = qb.eq('accion', q.get('accion')!)
  if (q.get('entidad')) qb = qb.eq('entidad', q.get('entidad')!)
  const { data, error } = await qb
  if (error) return NextResponse.json({ error: /does not exist|schema cache/.test(error.message) ? 'Falta ejecutar el SQL v22 en Supabase.' : error.message }, { status: 500 })
  return NextResponse.json({ registros: data || [] })
}
