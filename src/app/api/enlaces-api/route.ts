import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/auth'
import { supabaseAdmin } from '@/lib/supabase'
import { ENLACES, verificar, Res } from '@/lib/enlaces'
export const dynamic = 'force-dynamic'
async function cargar() {
  const { data } = await supabaseAdmin().from('preda_config').select('valor').eq('clave', 'enlaces_api').maybeSingle()
  try { return JSON.parse(data?.valor || '{}') } catch { return {} }
}
function lista(g: any) { return ENLACES.map(e => ({ id: e.id, url: g.urls?.[e.id] || e.url, estado: g.estados?.[e.id] || 'sin_verificar', nota: g.notas?.[e.id] || '' })) }
export async function GET() {
  const s = await getSession(); if (!s) return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
  const g = await cargar(); return NextResponse.json({ enlaces: lista(g), ultima: g.ultima || null })
}
export async function POST() {
  const s = await getSession(); if (!s || s.rol !== 'admin') return NextResponse.json({ error: 'Solo administrador' }, { status: 403 })
  const g = await cargar(); g.urls = g.urls || {}; g.estados = {}; g.notas = {}
  const res: Res[] = await Promise.all(ENLACES.map(e => verificar(e, g.urls[e.id] || e.url)))
  for (const r of res) { g.urls[r.id] = r.url; g.estados[r.id] = r.estado; g.notas[r.id] = r.nota }
  g.ultima = new Date().toISOString()
  await supabaseAdmin().from('preda_config').upsert({ clave: 'enlaces_api', valor: JSON.stringify(g), updated_at: g.ultima }, { onConflict: 'clave' })
  return NextResponse.json({ enlaces: lista(g), ultima: g.ultima })
}
