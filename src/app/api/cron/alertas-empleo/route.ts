import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { ejecutarBusqueda } from '@/lib/buscar-ofertas-core'
import { enviarCorreoDetalle, plantillaCorreo } from '@/lib/correo'
import { armarCorreoAlerta, seleccionarNuevas } from '@/lib/alertas-empleo'
export const dynamic = 'force-dynamic'
export const maxDuration = 60
// Cada día: por cada alerta activa busca convocatorias recientes con el CV mejorado y envía solo las nuevas que calzan.
export async function GET(req: NextRequest) {
  const sec = process.env.CRON_SECRET
  if (!sec || req.headers.get('authorization') !== 'Bearer ' + sec) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  const t0 = Date.now(); const db = supabaseAdmin()
  const { data: als } = await db.from('preda_alertas_empleo').select('*').eq('activa', true).order('ultima_envio', { ascending: true, nullsFirst: true }).limit(40)
  const base = process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL : '')
  let enviadas = 0, sinNovedad = 0, fallidas = 0, pendientes = 0
  for (const a of als || []) {
    if (Date.now() - t0 > 38000) { pendientes++; continue }
    const dias = a.frecuencia === 'semanal' ? 6.5 : a.frecuencia === 'diaria' ? 0.9 : 2.8
    if (a.ultima_envio && Date.now() - new Date(a.ultima_envio).getTime() < dias * 86400000) continue
    try {
      const { data: ex } = await db.from('preda_expedientes').select('nombre,cv_texto,cv_mejorado,rubros,modalidad,pretension_salarial,disponibilidad').eq('id', a.expediente_id).eq('empresa_id', a.empresa_id).maybeSingle()
      const cv = ex?.cv_mejorado || ex?.cv_texto; if (!cv) { fallidas++; continue }
      const r = await ejecutarBusqueda({ cargos: a.cargos, niveles: [1, 2], pais: 'Peru', departamento: a.departamento, provincia: a.provincia, distritos: a.distritos, empresas: a.empresas || [], dias: Math.max(3, a.dias), sector: a.sector, cvTexto: cv, perfil: { rubros: ex?.rubros, modalidad: ex?.modalidad, pretension: ex?.pretension_salarial, disponibilidad: ex?.disponibilidad } })
      const d: any = await r.json()
      const nuevas = seleccionarNuevas((d.ofertas || []).filter((o: any) => !a.modalidades?.length || a.modalidades.includes(o.modalidad)), a.enviados || [], a.min_compat, 10)
      if (!nuevas.length) { sinNovedad++; await db.from('preda_alertas_empleo').update({ ultima_envio: new Date().toISOString() }).eq('id', a.id); continue }
      const html = plantillaCorreo('Nuevas convocatorias para ' + (ex?.nombre || 'usted'), armarCorreoAlerta(nuevas, base ? base + '/api/publico/alerta-baja?t=' + a.token : ''))
      const env = await enviarCorreoDetalle(a.email, 'PREDA · ' + nuevas.length + ' convocatoria(s) nueva(s) que calzan con su CV', html)
      if (env.ok) { enviadas++; await db.from('preda_alertas_empleo').update({ ultima_envio: new Date().toISOString(), enviados: [...(a.enviados || []), ...nuevas.map((o: any) => o.link_postular)].slice(-600) }).eq('id', a.id) } else fallidas++
    } catch { fallidas++ }
  }
  return NextResponse.json({ alertas: (als || []).length, enviadas, sinNovedad, fallidas, pendientes })
}
