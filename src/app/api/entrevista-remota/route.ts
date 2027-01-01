import { NextRequest, NextResponse } from 'next/server'
import { randomBytes } from 'crypto'
import { getCtx, esCtx } from '@/lib/alcance'
// Entrevista remota: el reclutador/candidato crea un enlace; el postulante responde sin iniciar sesion.
export const dynamic = 'force-dynamic'
export async function GET(req: NextRequest) {
  const c = await getCtx(); if (!esCtx(c)) return c
  const exp = req.nextUrl.searchParams.get('expediente_id')
  let q = c.db.from('preda_entrev_remotas').select('id,token,expediente_id,candidato_nombre,cargo,estado,expira,completado_at,entrevista_id,created_at,preguntas').eq('empresa_id', c.eid).order('created_at', { ascending: false }).limit(100)
  if (exp) q = q.eq('expediente_id', exp)
  if (!c.todos) q = q.eq('usuario_id', c.s.id)
  const { data, error } = await q
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ remotas: data || [] })
}
export async function POST(req: NextRequest) {
  const c = await getCtx(); if (!esCtx(c)) return c
  const b = await req.json().catch(() => ({}))
  const pregs = (Array.isArray(b.preguntas) ? b.preguntas : []).map((x: any) => ({ comp: String(x.comp || 'General').substring(0, 80), q: String(x.q || '').substring(0, 400) })).filter((x: any) => x.q).slice(0, 12)
  if (!b.expediente_id || !String(b.cargo || '').trim() || !pregs.length) return NextResponse.json({ error: 'Faltan expediente, cargo o preguntas' }, { status: 400 })
  const { data: ex } = await c.db.from('preda_expedientes').select('id,nombre,empresa_id').eq('id', b.expediente_id).single()
  if (!ex || ex.empresa_id !== c.eid) return NextResponse.json({ error: 'Expediente no disponible' }, { status: 403 })
  const dias = Math.min(Math.max(Number(b.dias) || 7, 1), 30)
  const row = {
    token: randomBytes(24).toString('base64url'), empresa_id: c.eid, expediente_id: ex.id, usuario_id: c.s.id,
    candidato_nombre: ex.nombre, cargo: String(b.cargo).substring(0, 160), empresa_plaza: String(b.empresa || '').substring(0, 160) || null,
    requisitos: String(b.requisitos || '').substring(0, 2500) || null, tipo: String(b.tipo || '').substring(0, 60) || null,
    preguntas: pregs, expira: new Date(Date.now() + dias * 86400000).toISOString(),
  }
  const { data, error } = await c.db.from('preda_entrev_remotas').insert(row).select('id,token').single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true, id: data.id, token: data.token })
}
// Anula un enlace (no borra el registro)
export async function PATCH(req: NextRequest) {
  const c = await getCtx(); if (!esCtx(c)) return c
  const { id } = await req.json().catch(() => ({}))
  const { data: cur } = await c.db.from('preda_entrev_remotas').select('id,empresa_id,usuario_id,estado').eq('id', id).single()
  if (!cur || cur.empresa_id !== c.eid || !(c.todos || cur.usuario_id === c.s.id)) return NextResponse.json({ error: 'No disponible' }, { status: 403 })
  if (cur.estado === 'completada') return NextResponse.json({ error: 'Ya fue completada' }, { status: 409 })
  await c.db.from('preda_entrev_remotas').update({ estado: 'anulada' }).eq('id', id).eq('empresa_id', c.eid)
  return NextResponse.json({ ok: true })
}
