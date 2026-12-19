import { NextRequest, NextResponse } from 'next/server'
import { getCtx, esCtx, puedeProceso, procesosVisibles } from '@/lib/alcance'
import { auditar } from '@/lib/auditoria'
export const dynamic = 'force-dynamic'
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s })
// Banco de talento: busca entre los candidatos de SUS procesos (propios o compartidos) para reutilizarlos en una nueva vacante
export async function GET(req: NextRequest) {
  const c = await getCtx(); if (!esCtx(c)) return c; const sp = req.nextUrl.searchParams
  const vis = await procesosVisibles(c); if (vis && !vis.length) return NextResponse.json([])
  const { data: ps } = await c.db.from('preda_procesos').select('id,nombre').eq('empresa_id', c.eid); const pn: any = {}; (ps || []).forEach((p: any) => pn[p.id] = p.nombre)
  let q = c.db.from('preda_candidatos').select('id,nombre,email,telefono,cargo,score,etapa,proceso_id,created_at').in('proceso_id', vis || Object.keys(pn)).order('score', { ascending: false, nullsFirst: false }).limit(300)
  const { data, error } = await q; if (error) return err(error.message, 500)
  const t = (sp.get('q') || '').toLowerCase().trim(), min = Number(sp.get('min') || 0), etapa = sp.get('etapa') || ''
  return NextResponse.json((data || []).filter((x: any) => (!t || [x.nombre, x.cargo, x.email].some((v: any) => String(v || '').toLowerCase().includes(t))) && (x.score || 0) >= min && (!etapa || x.etapa === etapa)).map((x: any) => ({ ...x, proceso: pn[x.proceso_id] || '' })))
}
export async function POST(req: NextRequest) { // reutilizar: copia al candidato (con su CV) a otro proceso propio
  const c = await getCtx(); if (!esCtx(c)) return c; const b = await req.json().catch(() => ({}))
  if (!(await puedeProceso(c, b.proceso_destino))) return err('Proceso de destino no disponible', 403)
  const { data: o } = await c.db.from('preda_candidatos').select('*').eq('id', b.candidato_id).maybeSingle(); if (!o || !(await puedeProceso(c, o.proceso_id))) return err('Candidato no disponible', 403)
  const { id, created_at, updated_at, ...rest } = o
  const { data, error } = await c.db.from('preda_candidatos').insert({ ...rest, proceso_id: b.proceso_destino, etapa: 'cv', aprobado: false, usuario_id: c.s.id, ultima_interaccion: new Date().toISOString() }).select().single()
  if (error) return err(error.message, 500); await auditar(c.db, c.s, 'banco_reutilizar', 'candidato', data.id, { origen: id }); return NextResponse.json(data)
}
