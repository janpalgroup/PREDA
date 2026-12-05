import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { cerrarJornadasAbiertas } from '@/lib/cierre-jornada'
import { limpiarSelfies } from '@/lib/limpieza-selfies'
export const dynamic = 'force-dynamic'
export const maxDuration = 60
// Tareas diarias: borra selfies > 60 días y cierre automático diario (00:30 hora Lima): marca la salida de quienes olvidaron marcarla. Vercel Cron (vercel.json).
export async function GET(req: NextRequest) {
  const sec = process.env.CRON_SECRET
  if (!sec || req.headers.get('authorization') !== 'Bearer ' + sec) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  const db = supabaseAdmin(); const { data: emps } = await db.from('preda_empresas').select('id')
  let cerradas = 0; for (const e of emps || []) cerradas += await cerrarJornadasAbiertas(db, e.id)
  let selfies = { borradas: 0, errores: 0 }; try { selfies = await limpiarSelfies(db) } catch {}   // selfies de más de 60 días (conserva ubicación y datos)
  return NextResponse.json({ cerradas, selfies })
}
