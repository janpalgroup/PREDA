import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/auth'
import { supabaseAdmin } from '@/lib/supabase'
import { uso, estadoEfectivo } from '@/lib/plan'
export const dynamic = 'force-dynamic'
const no = () => NextResponse.json({ error: 'Solo administrador' }, { status: 403 })
const num = (v: any) => (v === '' || v === null || v === undefined || isNaN(Number(v)) ? null : Number(v))
export async function GET() {
  const s = await getSession(); if (!s || s.rol !== 'admin') return no()
  const db = supabaseAdmin()
  const { data: planes, error } = await db.from('preda_planes').select('*').order('orden').order('created_at')
  if (error) return NextResponse.json({ error: /does not exist|schema cache/.test(error.message) ? 'Falta ejecutar ejecutar_en_supabase_v21.sql en Supabase.' : error.message }, { status: 500 })
  const { data: emps } = await db.from('preda_empresas').select('*').order('created_at')
  const empresas = await Promise.all((emps || []).map(async (e: any) => ({ ...e, estado_efectivo: estadoEfectivo(e), uso: await uso(db, e.id) })))
  return NextResponse.json({ planes: planes || [], empresas })
}
export async function POST(req: NextRequest) {
  const s = await getSession(); if (!s || s.rol !== 'admin') return no()
  const b = await req.json(); const db = supabaseAdmin()
  if (b.accion === 'plan') {
    const row: any = { nombre: String(b.nombre || '').trim(), descripcion: String(b.descripcion || '').trim(), precio_mensual: num(b.precio_mensual) ?? 0, moneda: b.moneda === 'USD' ? 'USD' : 'PEN', max_usuarios: num(b.max_usuarios), max_procesos: num(b.max_procesos), max_candidatos: num(b.max_candidatos), activo: b.activo !== false }
    if (!row.nombre) return NextResponse.json({ error: 'El plan necesita un nombre' }, { status: 400 })
    const r = b.id ? await db.from('preda_planes').update(row).eq('id', b.id).select().single() : await db.from('preda_planes').insert(row).select().single()
    if (r.error) return NextResponse.json({ error: r.error.message }, { status: 500 })
    return NextResponse.json({ plan: r.data })
  }
  if (b.accion === 'empresa') {
    if (!b.id) return NextResponse.json({ error: 'Falta la empresa' }, { status: 400 })
    if (!['gratis', 'activo', 'vencido', 'suspendido'].includes(b.plan_estado)) return NextResponse.json({ error: 'Estado no válido' }, { status: 400 })
    const upd: any = { plan_id: b.plan_id || null, plan_estado: b.plan_estado, plan_vence: b.plan_vence || null, plan_ultimo_pago: b.plan_ultimo_pago || null, plan_monto: num(b.plan_monto), plan_nota: String(b.plan_nota || '').substring(0, 500) }
    const r = await db.from('preda_empresas').update(upd).eq('id', b.id).select().single()
    if (r.error) return NextResponse.json({ error: r.error.message }, { status: 500 })
    return NextResponse.json({ empresa: r.data })
  }
  return NextResponse.json({ error: 'Acción no válida' }, { status: 400 })
}
