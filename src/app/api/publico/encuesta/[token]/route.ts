import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { limpiarRespuestas } from '@/lib/encuestas'
// Ruta PÚBLICA: el acceso lo da el token del enlace. Las respuestas son anónimas (no se guarda quién responde).
export const dynamic = 'force-dynamic'
const bad = (m: string, st = 400) => NextResponse.json({ error: m }, { status: st })
async function cargar(token: string) {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return null
  const { data } = await supabaseAdmin().from('preda_encuestas').select('*').eq('token', token).maybeSingle(); return data
}
async function estado(e: any) {
  if (!e.activa) return 'Esta encuesta ya está cerrada.'
  if (e.expira && new Date(e.expira).getTime() < Date.now()) return 'Esta encuesta venció.'
  const { count } = await supabaseAdmin().from('preda_encuesta_resp').select('id', { count: 'exact', head: true }).eq('encuesta_id', e.id)
  if (e.max_respuestas && (count || 0) >= e.max_respuestas) return 'Esta encuesta ya fue respondida.'
  if ((count || 0) >= 5000) return 'Esta encuesta alcanzó el máximo de respuestas.'
  return ''
}
export async function GET(_: NextRequest, { params }: { params: { token: string } }) {
  const e = await cargar(params.token); if (!e) return bad('Enlace no válido', 404)
  const m = await estado(e); if (m) return bad(m, 410)
  const { data: emp } = await supabaseAdmin().from('preda_empresas').select('nombre').eq('id', e.empresa_id).maybeSingle()
  return NextResponse.json({ titulo: e.titulo, tipo: e.tipo, empresa: emp?.nombre || '', preguntas: e.preguntas })
}
export async function POST(req: NextRequest, { params }: { params: { token: string } }) {
  const e = await cargar(params.token); if (!e) return bad('Enlace no válido', 404)
  const m = await estado(e); if (m) return bad(m, 410)
  const b = await req.json().catch(() => ({})); const r = limpiarRespuestas(e.preguntas, b.respuestas); if (!r) return bad('Responde al menos una pregunta', 422)
  const { error } = await supabaseAdmin().from('preda_encuesta_resp').insert({ empresa_id: e.empresa_id, encuesta_id: e.id, respuestas: r }); if (error) return bad('No se pudo guardar', 500)
  return NextResponse.json({ ok: true })
}
