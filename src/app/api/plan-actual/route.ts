import { NextResponse } from 'next/server'
import { getSession } from '@/lib/auth'
import { supabaseAdmin } from '@/lib/supabase'
import { planDeEmpresa } from '@/lib/plan'
export const dynamic = 'force-dynamic'
export async function GET() {
  const s: any = await getSession(); if (!s) return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
  if (!s.empresa_id) return NextResponse.json({ estado: 'gratis' })
  const p = await planDeEmpresa(supabaseAdmin(), s.empresa_id)
  if (!p) return NextResponse.json({ estado: 'gratis' })
  return NextResponse.json({ estado: p.estado, plan: p.plan?.nombre || '', vence: p.empresa.plan_vence || null })
}
