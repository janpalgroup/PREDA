import { usuarioActual } from '@/lib/usuario'
import { NextResponse } from 'next/server'
import { getCtx, esCtx } from '@/lib/alcance'
import { efectivos } from '@/lib/permisos'
import { mezclarParametros } from '@/lib/rrhh-parametros'
import { generarAlertas } from '@/lib/rrhh-alertas'
import { mezclarEsquema, calcularVenta } from '@/lib/comisiones'
export const dynamic = 'force-dynamic'
export async function GET() {
  const c = await getCtx(); if (!esCtx(c)) return c
  const u = await usuarioActual(c.admin, c.s.id)
  const rol = u?.rol || c.s.rol; const ef = efectivos(rol, u?.permisos)
  if (!ef.includes('rrhh:alertas')) return NextResponse.json({ error: 'Sin permiso' }, { status: 403 })
  const hoy = new Date(Date.now() - 5 * 3600e3).toISOString().substring(0, 10) // hora de Lima
  const desde = new Date(Date.now() - 40 * 864e5).toISOString().substring(0, 10)
  const [cf, emp, pl, vac, doc, asi] = await Promise.all([
    c.db.from('preda_rrhh_config').select('parametros').eq('empresa_id', c.eid).maybeSingle(),
    c.db.from('preda_empleados').select('*').eq('empresa_id', c.eid),
    c.db.from('preda_planillas').select('tipo,periodo,estado').eq('empresa_id', c.eid),
    c.db.from('preda_vacaciones').select('empleado_id,dias,estado').eq('empresa_id', c.eid),
    c.db.from('preda_documentos').select('empleado_id,categoria').eq('empresa_id', c.eid),
    c.db.from('preda_asistencia').select('empleado_id,fecha,tipo').eq('empresa_id', c.eid).eq('tipo', 'descanso_medico').gte('fecha', desde)])
  const p = mezclarParametros(cf.data?.parametros)
  let comisiones: any = null
  if (ef.includes('comisiones:panel') && (rol === 'admin' || rol === 'admin_empresa' || rol === 'gerencia' || rol === 'planillero')) {
    const [cc, vs, pr, pg] = await Promise.all([c.db.from('preda_com_config').select('esquema').eq('empresa_id', c.eid).maybeSingle(), c.db.from('preda_com_ventas').select('*').eq('empresa_id', c.eid).eq('anulada', false), c.db.from('preda_com_proyectos').select('*').eq('empresa_id', c.eid), c.db.from('preda_com_pagos').select('llave').eq('empresa_id', c.eid)])
    const personas: any = {}; (emp.data || []).forEach((e: any) => personas[e.id] = e); const pmap: any = {}; (pr.data || []).forEach((x: any) => pmap[x.id] = x)
    const ya = new Set((pg.data || []).map((x: any) => x.llave)); const esq = mezclarEsquema(cc.data?.esquema)
    const lim1 = new Date(Date.now() - 5 * 3600e3 - 5 * 864e5).toISOString().substring(0, 10), lim2 = new Date(Date.now() - 5 * 3600e3 + 10 * 864e5).toISOString().substring(0, 10)
    const porFecha: Record<string, { total: number; ids: Set<string> }> = {}
    for (const v of vs.data || []) for (const t of calcularVenta(v, personas, esq, pmap, (vs.data || []) as any)) if (t.fecha_pago && t.fecha_pago >= lim1 && t.fecha_pago <= lim2 && !ya.has(t.llave)) { const o = porFecha[t.fecha_pago] ||= { total: 0, ids: new Set() }; o.total += t.monto; o.ids.add(t.beneficiario_id) }
    const hace30 = new Date(Date.now() - 35 * 864e5).toISOString().substring(0, 10)
    comisiones = { pagosProximos: Object.entries(porFecha).map(([fecha, o]) => ({ fecha, total: o.total, personas: o.ids.size })), inicialIncompleta: (vs.data || []).filter((v: any) => !v.inicial_completa && !v.fecha_regularizacion_inicial && v.fecha_minuta < hace30).length }
  }
  const todas = generarAlertas({ hoy, p, empleados: emp.data || [], planillas: pl.data || [], vacaciones: vac.data || [], documentos: doc.data || [], asistencia: asi.data || [], comisiones })
  const lista = todas.filter(a => ef.includes('rrhh:' + a.clave))
  return NextResponse.json({ hoy, total: lista.length, criticas: lista.filter(a => a.nivel === 'vencido' || a.nivel === 'urgente').length, alertas: lista })
}
