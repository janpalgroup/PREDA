import { NextRequest, NextResponse } from 'next/server'
import { getCtx, esCtx } from '@/lib/alcance'
import { enviarCorreoDetalle } from '@/lib/correo'
import { auditar } from '@/lib/auditoria'
export const dynamic = 'force-dynamic'
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s })
// Alertas por correo de un candidato (todo filtrado por la empresa activa)
export async function GET(req: NextRequest) {
  const c = await getCtx(); if (!esCtx(c)) return c
  const exp = req.nextUrl.searchParams.get('expediente_id'); if (!exp) return err('Falta el candidato')
  const { data, error } = await c.db.from('preda_alertas_empleo').select('id,email,cargos,departamento,provincia,distritos,modalidades,empresas,sector,dias,min_compat,frecuencia,activa,ultima_envio').eq('empresa_id', c.eid).eq('expediente_id', exp).order('created_at', { ascending: false })
  if (error) return err(error.message, 500)
  return NextResponse.json({ alertas: data || [] })
}
export async function POST(req: NextRequest) {
  const c = await getCtx(); if (!esCtx(c)) return c
  const b = await req.json()
  if (b.id && b.accion === 'probar') {
    const { data: a } = await c.db.from('preda_alertas_empleo').select('email').eq('empresa_id', c.eid).eq('id', b.id).maybeSingle(); if (!a) return err('Alerta no encontrada', 404)
    const r = await enviarCorreoDetalle(a.email, 'PREDA · Alerta de empleo activada', '<p>Su alerta de empleo está activa. Recibirá aquí las convocatorias recientes que calcen con su CV mejorado.</p>')
    return r.ok ? NextResponse.json({ ok: true }) : err(r.error || 'No se pudo enviar', 500)
  }
  if (b.id) {   // activar / pausar / editar
    const up: any = {}; if (b.activa !== undefined) up.activa = !!b.activa
    if (b.frecuencia && ['diaria', 'cada3', 'semanal'].includes(b.frecuencia)) up.frecuencia = b.frecuencia
    if (b.min_compat !== undefined) up.min_compat = Math.max(40, Math.min(95, Number(b.min_compat) || 70))
    if (b.dias !== undefined && [3, 7, 15, 30].includes(Number(b.dias))) up.dias = Number(b.dias)
    const { error } = await c.db.from('preda_alertas_empleo').update(up).eq('empresa_id', c.eid).eq('id', b.id); if (error) return err(error.message, 500)
    return NextResponse.json({ ok: true })
  }
  const { data: ex } = await c.db.from('preda_expedientes').select('id,email,cargos_objetivo').eq('empresa_id', c.eid).eq('id', b.expediente_id).maybeSingle()
  if (!ex) return err('Candidato no encontrado', 404)
  const email = String(b.email || ex.email || '').trim(); if (!/^\S+@\S+\.\S+$/.test(email)) return err('Indique un correo válido para recibir las alertas')
  const cargos = (Array.isArray(b.cargos) && b.cargos.length ? b.cargos : ex.cargos_objetivo || []).map((x: any) => String(x).trim()).filter(Boolean).slice(0, 4)
  if (!cargos.length) return err('Elija al menos un cargo')
  const row = { empresa_id: c.eid, expediente_id: ex.id, email, cargos, departamento: b.departamento || null, provincia: b.provincia || null, distritos: (Array.isArray(b.distritos) ? b.distritos : []).slice(0, 6), empresas: (Array.isArray(b.empresas) ? b.empresas : []).map((x: any) => String(x).trim()).filter((x: string) => x.length >= 2).slice(0, 5), modalidades: (Array.isArray(b.modalidades) ? b.modalidades : []).filter((x: any) => ['Presencial', 'Hibrido', 'Remoto'].includes(x)), sector: ['privado', 'estatal', 'ambos'].includes(b.sector) ? b.sector : 'privado', dias: [3, 7, 15, 30].includes(Number(b.dias)) ? Number(b.dias) : 7, min_compat: Math.max(40, Math.min(95, Number(b.min_compat) || 70)), frecuencia: b.frecuencia === 'semanal' ? 'semanal' : b.frecuencia === 'diaria' ? 'diaria' : 'cada3' }
  const { data, error } = await c.db.from('preda_alertas_empleo').insert(row).select('id').single(); if (error) return err(error.message, 500)
  await auditar(c.db, c.s, 'alerta_empleo_creada', 'alerta_empleo', data.id, { cargos }); return NextResponse.json({ ok: true, id: data.id })
}
export async function DELETE(req: NextRequest) {
  const c = await getCtx(); if (!esCtx(c)) return c
  const id = req.nextUrl.searchParams.get('id'); if (!id) return err('Falta id')
  const { error } = await c.db.from('preda_alertas_empleo').delete().eq('empresa_id', c.eid).eq('id', id); if (error) return err(error.message, 500)
  return NextResponse.json({ ok: true })
}
