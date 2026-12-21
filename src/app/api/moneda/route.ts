import { NextResponse } from 'next/server'
import { getCtx, esCtx } from '@/lib/alcance'
export const dynamic = 'force-dynamic'
export async function GET() {
  const c = await getCtx(); if (!esCtx(c)) return c
  const { data } = await c.admin.from('preda_empresas').select('moneda').eq('id', c.eid).maybeSingle()   // si la columna no existe: soles
  return NextResponse.json({ moneda: (data as any)?.moneda || 'PEN' })
}
