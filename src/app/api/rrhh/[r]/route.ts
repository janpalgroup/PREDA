import { usuarioActual } from '@/lib/usuario'
import { NextRequest, NextResponse } from 'next/server'
import { getCtx, esCtx } from '@/lib/alcance'
import { auditar } from '@/lib/auditoria'
import { mezclarParametros } from '@/lib/rrhh-parametros'
import { calcularMensual, calcularGratificacion, calcularCts, calcularLiquidacion, montoEnLetras, r2 } from '@/lib/planilla'
import { PLANTILLAS, rellenar, fechaLarga } from '@/lib/rrhh-plantillas'
import { canonico } from '@/lib/catalogo-texto'
import { resolverHorario } from '@/lib/marcacion'
import { pdfDocumento } from '@/lib/pdf-documento'
import { enviarCorreoDetalle, plantillaCorreo } from '@/lib/correo'
export const dynamic = 'force-dynamic'
const TABLAS: Record<string, string> = { empleados: 'preda_empleados', asistencia: 'preda_asistencia', vacaciones: 'preda_vacaciones', documentos: 'preda_documentos', eval360: 'preda_eval360' }
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s })
import { efectivos } from '@/lib/permisos'
const CLAVE: Record<string, string[]> = { empleados: ['empleados'], cesar: ['empleados'], 'importar-candidato': ['empleados'], aptos: ['empleados'], eval360: ['empleados'], asistencia: ['asistencia'], vacaciones: ['vacaciones'], solicitudes: ['vacaciones'], 'solicitud-resolver': ['vacaciones'], planilla: ['planilla'], planillas: ['planilla'], 'planilla-estado': ['planilla'], ajuste: ['planilla'], liquidacion: ['planilla'], documentos: ['documentos', 'memos'], plantillas: ['documentos', 'memos'], generar: ['documentos', 'memos'], 'documento-pdf': ['documentos', 'memos'], 'documento-enviar': ['documentos', 'memos'], dashboard: ['dashboard'], config: ['config'] }
async function permitido(c: any, r: string, metodo: string): Promise<boolean> {
  const u = await usuarioActual(c.admin, c.s.id)
  const ef = efectivos(u?.rol || c.s.rol, u?.permisos); const ks = CLAVE[r] || []
  if (metodo === 'GET' && (r === 'config' || r === 'empleados')) return ef.some(k => k.startsWith('rrhh:'))
  return ks.some(k => ef.includes('rrhh:' + k))
}
const limpiar = (o: any) => { const x = { ...o }; delete x.empresa_id; delete x.created_at; return x }

async function cfg(c: any) {
  const { data } = await c.db.from('preda_rrhh_config').select('*').eq('empresa_id', c.eid).maybeSingle()
  return { parametros: mezclarParametros(data?.parametros), datos_empresa: data?.datos_empresa || {} }
}
async function empleado(c: any, id: string) { const { data } = await c.db.from('preda_empleados').select('*').eq('empresa_id', c.eid).eq('id', id).maybeSingle(); return data }
function vars(e: any, cf: any, extra: any = {}) {
  const d = cf.datos_empresa || {}
  return { nombres: e.nombres, apellidos: e.apellidos, dni: e.dni, direccion: e.direccion, distrito: e.distrito, cargo: e.cargo, area: e.area,
    sueldo: Number(e.sueldo_basico || 0).toFixed(2), sueldo_letras: montoEnLetras(Number(e.sueldo_basico || 0)), regimen: e.regimen === 'general' ? 'laboral general' : e.regimen === 'pequena' ? 'de la pequeña empresa' : 'de la microempresa',
    jornada: e.jornada_horas, horario_ingreso: resolverHorario(e).ingreso, horario_salida: resolverHorario(e).salida, refrigerio: resolverHorario(e).refrigerio + ' minutos',
    movilidad_texto: e.movilidad_aplica && Number(e.movilidad_monto) > 0 ? `Adicionalmente, EL EMPLEADOR otorgará a EL TRABAJADOR una asignación mensual por movilidad de S/ ${Number(e.movilidad_monto).toFixed(2)}, como condición de trabajo y sin carácter remunerativo, sujeta a la asistencia efectiva.` : 'No corresponde asignación por movilidad.', fecha_ingreso_larga: fechaLarga(e.fecha_ingreso), fecha_fin_larga: fechaLarga(e.fecha_fin_contrato), fecha_cese_larga: fechaLarga(e.fecha_cese),
    fecha_larga: fechaLarga(new Date().toISOString()), ciudad: d.ciudad || e.ciudad || 'Lima', empresa_nombre: d.razon_social, empresa_ruc: d.ruc, empresa_domicilio: d.domicilio,
    rep_nombre: d.rep_nombre, rep_dni: d.rep_dni, quinta_otros_ingresos: e.quinta_otros_ingresos, quinta_otros_retenido: e.quinta_otros_retenido, ...extra }
}
async function ytd(c: any, empId: string, anio: number, mes: number, p: any) {
  const { data: pls } = await c.db.from('preda_planillas').select('id,periodo,tipo').eq('empresa_id', c.eid).eq('tipo', 'mensual').like('periodo', anio + '-%')
  const o = { ingresos_afectos_previos: 0, retenciones: {} as Record<number, number> }
  const prev = (pls || []).filter((x: any) => Number(x.periodo.split('-')[1]) < mes); if (!prev.length) return o
  const { data } = await c.db.from('preda_planilla_lineas').select('detalle,planilla_id').eq('empresa_id', c.eid).eq('empleado_id', empId).in('planilla_id', prev.map((x: any) => x.id))
  for (const l of data || []) { const per = prev.find((x: any) => x.id === l.planilla_id); const m = Number(per.periodo.split('-')[1])
    o.ingresos_afectos_previos += Number(l.detalle?.ingreso_afecto_mes || 0); o.retenciones[m] = Number(l.detalle?.quinta?.retencion_total || 0) }
  return o
}

export async function GET(req: NextRequest, { params }: { params: { r: string } }) {
  const c = await getCtx(); if (!esCtx(c)) return c; if (!(await permitido(c, params.r, 'GET'))) return err('Sin permiso', 403)
  if (['planilla', 'planillas', 'documentos', 'liquidacion', 'generar'].includes(params.r) || (params.r === 'empleados' && req.nextUrl.searchParams.get('id'))) { try { await auditar(c.db, c.s, 'rrhh_consulta_' + params.r, params.r, req.nextUrl.searchParams.get('id') || req.nextUrl.searchParams.get('periodo') || '', {}) } catch {} } // quién consulta datos sensibles
  const u = req.nextUrl.searchParams, r = params.r
  if (r === 'config') return NextResponse.json(await cfg(c))
  if (r === 'plantillas') {
    const { data } = await c.db.from('preda_plantillas_doc').select('*').eq('empresa_id', c.eid)
    const mapa: Record<string, any> = {}; for (const x of data || []) mapa[x.clave] = x
    const baseClaves = new Set(PLANTILLAS.map(b => b.clave))
    const propias = (data || []).filter((x: any) => !baseClaves.has(x.clave)).map((x: any) => ({ ...x, personalizada: true, propia: true }))
    return NextResponse.json([...PLANTILLAS.map(b => mapa[b.clave] ? { ...b, ...mapa[b.clave], personalizada: true } : { ...b, personalizada: false }), ...propias])
  }
  if (r === 'documento-pdf') {
    const { data: d } = await c.db.from('preda_documentos').select('titulo,contenido').eq('empresa_id', c.eid).eq('id', u.get('id') || '').maybeSingle(); if (!d) return err('Documento no encontrado', 404)
    const pdf = await pdfDocumento(d.titulo, d.contenido)
    return new NextResponse(new Uint8Array(pdf), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="' + d.titulo.replace(/[^\w\- ]+/g, '').trim().replace(/ +/g, '_') + '.pdf"' } })
  }
  if (r === 'solicitudes') { // solicitudes de vacaciones/permisos de todos los empleados (RR.HH.)
    const { data } = await c.db.from('preda_solicitudes').select('*').eq('empresa_id', c.eid).order('created_at', { ascending: false }).limit(300); return NextResponse.json(data || [])
  }
  if (r === 'planilla') {
    const periodo = u.get('periodo') || '', tipo = u.get('tipo') || 'mensual'
    const { data: pl } = await c.db.from('preda_planillas').select('*').eq('empresa_id', c.eid).eq('periodo', periodo).eq('tipo', tipo).maybeSingle()
    if (!pl) return NextResponse.json({ planilla: null, lineas: [] })
    const { data: li } = await c.db.from('preda_planilla_lineas').select('*').eq('planilla_id', pl.id)
    return NextResponse.json({ planilla: pl, lineas: li || [] })
  }
  if (r === 'planillas') { const { data } = await c.db.from('preda_planillas').select('*').eq('empresa_id', c.eid).order('periodo', { ascending: false }); return NextResponse.json(data || []) }
  if (r === 'aptos') { // candidatos de Selección de ESTA empresa en oferta o contratados, con el estado de sus fases
    const { data: cands } = await c.db.from('preda_candidatos').select('id,nombre,email,telefono,dni,cargo,etapa,score,proceso_id').eq('empresa_id', c.eid).in('etapa', ['oferta', 'contratado'])
    const ids = (cands || []).map((x: any) => x.id); if (!ids.length) return NextResponse.json([])
    const [ent, inf, ev, em, pr] = await Promise.all([
      c.db.from('preda_entrevistas').select('candidato_id').in('candidato_id', ids), c.db.from('preda_informes').select('candidato_id').eq('tipo', 'verificacion').in('candidato_id', ids),
      c.db.from('preda_evaluaciones').select('candidato_id,estado,respuestas').in('candidato_id', ids), c.db.from('preda_empleados').select('candidato_id').eq('empresa_id', c.eid).not('candidato_id', 'is', null),
      c.db.from('preda_procesos').select('id,nombre,cargo').eq('empresa_id', c.eid)])
    const yaE = new Set((em.data || []).map((x: any) => x.candidato_id)); const pmap: any = {}; (pr.data || []).forEach((x: any) => pmap[x.id] = x)
    const tiene = (arr: any[] | null, id: string) => (arr || []).some((x: any) => x.candidato_id === id)
    return NextResponse.json((cands || []).filter((x: any) => !yaE.has(x.id)).map((x: any) => {
      const evs = (ev.data || []).filter((e: any) => e.candidato_id === x.id)
      const entrevista = tiene(ent.data, x.id), verificacion = tiene(inf.data, x.id), ficha = evs.some((e: any) => e.respuestas?.ficha_ingreso)
      return { ...x, proceso: pmap[x.proceso_id]?.nombre || '', cargo: x.cargo || pmap[x.proceso_id]?.cargo || '', entrevista, verificacion, ficha, evaluacion: evs.some((e: any) => e.estado === 'completado'), apto: entrevista && verificacion }
    }))
  }
  if (r === 'dashboard') {
    const { data: emp } = await c.db.from('preda_empleados').select('*').eq('empresa_id', c.eid)
    const L = emp || [], act = L.filter((e: any) => e.estado === 'activo'), baja = L.filter((e: any) => e.estado !== 'activo')
    const hoy = new Date(), y = hoy.getFullYear(), pref = y + '-'
    const porArea: Record<string, number> = {}; act.forEach((e: any) => { const a = e.area || 'Sin área'; porArea[a] = (porArea[a] || 0) + 1 })
    const ceses = baja.filter((e: any) => (e.fecha_cese || '').startsWith(pref)).length, ingresos = L.filter((e: any) => (e.fecha_ingreso || '').startsWith(pref)).length
    const rot = act.length + ceses ? r2(ceses / ((act.length + act.length + ceses) / 2) * 100) : 0
    const porVencer = act.filter((e: any) => e.fecha_fin_contrato && (new Date(e.fecha_fin_contrato).getTime() - hoy.getTime()) / 864e5 <= 45).map((e: any) => ({ id: e.id, nombre: e.apellidos + ' ' + e.nombres, fin: e.fecha_fin_contrato }))
    const cumple = act.filter((e: any) => e.fecha_nacimiento && Number(e.fecha_nacimiento.substring(5, 7)) === hoy.getMonth() + 1).map((e: any) => ({ nombre: e.nombres + ' ' + e.apellidos, dia: Number(e.fecha_nacimiento.substring(8, 10)) })).sort((a: any, b: any) => a.dia - b.dia)
    const masa = r2(act.reduce((s: number, e: any) => s + Number(e.sueldo_basico || 0), 0))
    // indicadores gerenciales
    const d30 = new Date(Date.now() - 30 * 864e5).toISOString().substring(0, 10)
    const { data: asi } = await c.db.from('preda_asistencia').select('tipo').eq('empresa_id', c.eid).gte('fecha', d30)
    const aus = (asi || []).filter((x: any) => ['falta', 'descanso_medico', 'licencia_sg', 'permiso'].includes(x.tipo)).length
    const ausentismo = act.length ? r2(aus / (act.length * 22) * 100) : 0
    const costoMensual = r2(masa * 1.4522)   // régimen general: + EsSalud 9 %, gratificaciones, CTS y vacaciones provisionadas
    const conCand = L.filter((e: any) => e.candidato_id && e.fecha_ingreso)
    let diasCobertura: number | null = null
    if (conCand.length) { const { data: cs } = await c.db.from('preda_candidatos').select('id,proceso_id').in('id', conCand.map((e: any) => e.candidato_id)); const pids = Array.from(new Set((cs || []).map((x: any) => x.proceso_id).filter(Boolean)))
      const { data: ps } = pids.length ? await c.db.from('preda_procesos').select('id,created_at').in('id', pids) : { data: [] as any[] }
      const ds = conCand.map((e: any) => { const cd = (cs || []).find((x: any) => x.id === e.candidato_id); const pr = (ps || []).find((x: any) => x.id === cd?.proceso_id); return pr ? Math.max(0, Math.round((new Date(e.fecha_ingreso).getTime() - new Date(pr.created_at).getTime()) / 864e5)) : null }).filter((x: any) => x !== null) as number[]
      diasCobertura = ds.length ? Math.round(ds.reduce((s, x) => s + x, 0) / ds.length) : null }
    const antig = act.length ? r2(act.reduce((s: number, e: any) => s + (hoy.getTime() - new Date(e.fecha_ingreso).getTime()) / (864e5 * 365), 0) / act.length) : 0
    let solicitudes_pendientes = 0; try { const { count } = await c.db.from('preda_solicitudes').select('id', { count: 'exact', head: true }).eq('empresa_id', c.eid).eq('estado', 'pendiente'); solicitudes_pendientes = count || 0 } catch {}
    const indicadores = { ausentismo_pct: ausentismo, costo_laboral_mensual: costoMensual, costo_por_empleado: act.length ? r2(costoMensual / act.length) : 0, dias_cobertura: diasCobertura, antiguedad_prom_anios: antig, contratados_desde_seleccion: conCand.length, solicitudes_pendientes }
    const { data: mem } = await c.db.from('preda_documentos').select('id').eq('empresa_id', c.eid).eq('categoria', 'memo')
    return NextResponse.json({ indicadores, activos: act.length, bajas: baja.length, ingresos_anio: ingresos, ceses_anio: ceses, rotacion_pct: rot, masa_salarial: masa, sueldo_promedio: act.length ? r2(masa / act.length) : 0, por_area: porArea, por_vencer: porVencer, cumpleanos: cumple, memos: (mem || []).length, sin_dni: act.filter((e: any) => !e.dni).length })
  }
  const t = TABLAS[r]; if (!t) return err('Recurso desconocido', 404)
  let q = c.db.from(t).select('*').eq('empresa_id', c.eid)
  const emp = u.get('empleado_id'); if (emp) q = q.eq('empleado_id', emp)
  if (r === 'empleados') { const est = u.get('estado'); if (est === 'activo') q = q.eq('estado', 'activo'); else if (est === 'baja') q = q.neq('estado', 'activo'); q = q.order('apellidos') }
  if (r === 'asistencia') { const d = u.get('desde'), h = u.get('hasta'); if (d) q = q.gte('fecha', d); if (h) q = q.lte('fecha', h) }
  if (r === 'documentos') q = q.order('created_at', { ascending: false })
  const { data, error } = await q.limit(5000); if (error) return err(error.message, 500)
  return NextResponse.json(data || [])
}

export async function POST(req: NextRequest, { params }: { params: { r: string } }) {
  const c = await getCtx(); if (!esCtx(c)) return c; if (!(await permitido(c, params.r, 'POST'))) return err('Sin permiso', 403)
  const r = params.r; const b = await req.json().catch(() => ({}))
  if (r === 'config') {
    const row = { empresa_id: c.eid, parametros: b.parametros || {}, datos_empresa: b.datos_empresa || {}, updated_at: new Date().toISOString() }
    const { error } = await c.db.from('preda_rrhh_config').upsert(row); if (error) return err(error.message, 500)
    await auditar(c.db, c.s, 'rrhh_config', 'config', c.eid, {}); return NextResponse.json({ ok: true })
  }
  if (r === 'plantillas') {
    if (!b.clave || !b.contenido) return err('Faltan datos')
    const base = PLANTILLAS.find(x => x.clave === b.clave)
    const { error } = await c.db.from('preda_plantillas_doc').upsert({ empresa_id: c.eid, categoria: base?.categoria || b.categoria || 'otro', clave: String(b.clave).replace(/[^\w\-]/g, '').substring(0, 60), nombre: b.nombre || base?.nombre || b.clave, contenido: b.contenido, updated_at: new Date().toISOString() }, { onConflict: 'empresa_id,clave' })
    if (error) return err(error.message, 500); return NextResponse.json({ ok: true })
  }
  if (r === 'documento-enviar') {
    const { data: d } = await c.db.from('preda_documentos').select('*').eq('empresa_id', c.eid).eq('id', b.id || '').maybeSingle(); if (!d) return err('Documento no encontrado', 404)
    const e = await empleado(c, d.empleado_id); const para = String(b.para || e?.email || '').trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(para)) return err('Correo de destino inválido o el empleado no tiene correo registrado')
    const cf = await cfg(c); const emp = cf.datos_empresa?.razon_social || 'su empleador'
    const pdf = await pdfDocumento(d.titulo, d.contenido)
    const rs = await enviarCorreoDetalle(para, d.titulo + ' — ' + emp, plantillaCorreo(d.titulo, `Estimado(a) ${e ? e.nombres : ''}:<br><br>Adjuntamos en PDF el documento <b>${d.titulo}</b> emitido por ${emp}.${b.mensaje ? '<br><br>' + String(b.mensaje).replace(/[<>]/g, '') : ''}`), [{ filename: d.titulo.replace(/[^\w\- ]+/g, '').trim().replace(/ +/g, '_') + '.pdf', content: pdf.toString('base64') }])
    await auditar(c.db, c.s, 'rrhh_documento_enviar', 'documento', d.id, { para, ok: rs.ok })
    if (!rs.ok) return err('No se pudo enviar: ' + (rs.error || 'error del servicio de correo'), 502); return NextResponse.json({ ok: true, para })
  }
  if (r === 'solicitud-resolver') {
    if (!['aprobada', 'rechazada'].includes(b.estado)) return err('Estado inválido')
    const { data: sl } = await c.db.from('preda_solicitudes').select('*').eq('empresa_id', c.eid).eq('id', b.id || '').maybeSingle(); if (!sl) return err('Solicitud no encontrada', 404)
    if (sl.estado !== 'pendiente') return err('Esta solicitud ya fue resuelta')
    await c.db.from('preda_solicitudes').update({ estado: b.estado, respuesta: String(b.respuesta || '').slice(0, 300), aprobador: c.s.nombre || c.s.email, resuelto_at: new Date().toISOString() }).eq('id', sl.id)
    if (b.estado === 'aprobada' && sl.tipo === 'vacaciones') await c.db.from('preda_vacaciones').insert({ empresa_id: c.eid, empleado_id: sl.empleado_id, desde: sl.desde, hasta: sl.hasta, dias: sl.dias, estado: 'programada', observacion: 'Aprobada por RR.HH.' })
    await auditar(c.db, c.s, 'rrhh_solicitud_resolver', 'solicitud', sl.id, { estado: b.estado }); return NextResponse.json({ ok: true })
  }
  if (r === 'generar') { // genera documento desde plantilla para un empleado
    const e = await empleado(c, b.empleado_id); if (!e) return err('Empleado no encontrado', 404)
    const cf = await cfg(c); const { data: pers } = await c.db.from('preda_plantillas_doc').select('*').eq('empresa_id', c.eid).eq('clave', b.clave).maybeSingle()
    const base = PLANTILLAS.find(x => x.clave === b.clave); const pl = pers || base; if (!pl) return err('Plantilla no existe', 404)
    const { data: prev } = await c.db.from('preda_documentos').select('id').eq('empresa_id', c.eid).eq('categoria', base?.categoria || '')
    const contenido0 = rellenar(pl.contenido, vars(e, cf, { detalle: b.detalle, dias: b.dias, detalle_obra: b.detalle, numero: String((prev || []).length + 1).padStart(3, '0') + '-' + new Date().getFullYear() }))
    if (b.preview) return NextResponse.json({ titulo: pl.nombre, contenido: contenido0 })
    const contenido = typeof b.contenido_final === 'string' && b.contenido_final.trim() ? b.contenido_final : contenido0
    const { data, error } = await c.db.from('preda_documentos').insert({ empresa_id: c.eid, empleado_id: e.id, categoria: base?.categoria || 'otro', clave: b.clave, titulo: pl.nombre, contenido, created_by: c.s.nombre || c.s.email }).select().single()
    if (error) return err(error.message, 500); await auditar(c.db, c.s, 'rrhh_documento', 'documento', data.id, { clave: b.clave, empleado: e.id })
    return NextResponse.json(data)
  }
  if (r === 'planilla') { // calcula (o recalcula) una planilla; conserva ajustes manuales existentes
    const { periodo, tipo = 'mensual' } = b; if (!/^\d{4}-\d{2}$/.test(periodo || '')) return err('Periodo inválido')
    const cf = await cfg(c), p = cf.parametros; const [anio, mes] = periodo.split('-').map(Number)
    const { data: emps } = await c.db.from('preda_empleados').select('*').eq('empresa_id', c.eid)
    const fin = `${periodo}-31`, ini = `${periodo}-01`
    const act = (emps || []).filter((e: any) => e.fecha_ingreso <= fin && (!e.fecha_cese || e.fecha_cese >= ini))
    let { data: pl } = await c.db.from('preda_planillas').select('*').eq('empresa_id', c.eid).eq('periodo', periodo).eq('tipo', tipo).maybeSingle()
    if (pl?.estado === 'cerrada') return err('La planilla está cerrada; reábrala para recalcular')
    if (!pl) { const ins = await c.db.from('preda_planillas').insert({ empresa_id: c.eid, periodo, tipo }).select().single(); pl = ins.data }
    const { data: prevL } = await c.db.from('preda_planilla_lineas').select('empleado_id,ajustes').eq('planilla_id', pl.id)
    const ajMap: Record<string, any[]> = {}; (prevL || []).forEach((l: any) => ajMap[l.empleado_id] = l.ajustes || [])
    const { data: asAll } = await c.db.from('preda_asistencia').select('*').eq('empresa_id', c.eid).gte('fecha', ini).lte('fecha', fin)
    const lineas: any[] = []; let tI = 0, tD = 0, tN = 0, tA = 0
    for (const e of act) {
      const asis = (asAll || []).filter((a: any) => a.empleado_id === e.id)
      let det: any
      if (tipo === 'mensual') det = calcularMensual({ emp: e, periodo, asis, ajustes: ajMap[e.id] || [], p, ytd: await ytd(c, e.id, anio, mes, p) })
      else if (tipo === 'gratificacion') det = calcularGratificacion({ emp: e, anio, semestre: mes <= 7 ? 1 : 2, faltasInjust: 0, p })
      else if (tipo === 'cts') det = { ...calcularCts({ emp: e, anio, deposito: mes <= 6 ? 'mayo' : 'noviembre', faltasInjust: 0, ultimaGratificacion: Number(e.sueldo_basico || 0), p }), ingresos: [], descuentos: [], total_ingresos: 0, total_descuentos: 0 }
      else return err('Tipo inválido')
      const neto = tipo === 'cts' ? det.cts : det.neto
      lineas.push({ empresa_id: c.eid, planilla_id: pl.id, empleado_id: e.id, ajustes: ajMap[e.id] || [], detalle: det, neto })
      tI += det.total_ingresos || neto; tD += det.total_descuentos || 0; tN += neto; tA += (det.aportes_empleador || []).reduce((s: number, x: any) => s + x.monto, 0)
    }
    if (lineas.length) { const { error } = await c.db.from('preda_planilla_lineas').upsert(lineas, { onConflict: 'planilla_id,empleado_id' }); if (error) return err(error.message, 500) }
    const totales = { empleados: lineas.length, ingresos: r2(tI), descuentos: r2(tD), neto: r2(tN), aportes_empleador: r2(tA) }
    await c.db.from('preda_planillas').update({ totales }).eq('id', pl.id)
    await auditar(c.db, c.s, 'rrhh_planilla_calculo', 'planilla', pl.id, { periodo, tipo, ...totales })
    return NextResponse.json({ ok: true, totales })
  }
  if (r === 'planilla-estado') { await c.db.from('preda_planillas').update({ estado: b.estado === 'cerrada' ? 'cerrada' : 'borrador' }).eq('empresa_id', c.eid).eq('id', b.id); await auditar(c.db, c.s, 'rrhh_planilla_estado', 'planilla', b.id, { estado: b.estado }); return NextResponse.json({ ok: true }) }
  if (r === 'ajuste') { // ajustes manuales (bonos, descuentos) de un empleado en una planilla
    const { data: pl } = await c.db.from('preda_planillas').select('estado').eq('empresa_id', c.eid).eq('id', b.planilla_id).maybeSingle(); if (!pl || pl.estado === 'cerrada') return err('Planilla cerrada o inexistente')
    await c.db.from('preda_planilla_lineas').update({ ajustes: b.ajustes || [] }).eq('empresa_id', c.eid).eq('planilla_id', b.planilla_id).eq('empleado_id', b.empleado_id); return NextResponse.json({ ok: true })
  }
  if (r === 'liquidacion') {
    const e = await empleado(c, b.empleado_id); if (!e) return err('Empleado no encontrado', 404); const cf = await cfg(c)
    const fc = b.fecha_cese || e.fecha_cese; if (!fc) return err('Indique la fecha de cese')
    const ini = new Date(fc).getMonth() < 4 ? `${new Date(fc).getFullYear() - 1}-11-01` : new Date(fc).getMonth() < 10 ? `${new Date(fc).getFullYear()}-05-01` : `${new Date(fc).getFullYear()}-11-01`
    const cts = e.fecha_ingreso > ini ? e.fecha_ingreso : ini
    const dias = Number(String(fc).substring(8, 10)) > 30 ? 30 : Number(String(fc).substring(8, 10))
    const out = calcularLiquidacion({ emp: e, fechaCese: fc, ultimaGratificacion: Number(e.sueldo_basico || 0), vacacionesPendientesDias: Number(b.vacaciones_pendientes || 0), ctsPeriodoIni: cts, diasRemPendiente: Number(b.dias_pendientes ?? dias), p: cf.parametros, despidoArbitrario: !!b.despido_arbitrario, fechaFinContrato: e.fecha_fin_contrato, indeterminado: e.tipo_contrato === 'indeterminado' })
    return NextResponse.json(out)
  }
  if (r === 'cesar') {
    const { data } = await c.db.from('preda_empleados').update({ estado: 'baja', fecha_cese: b.fecha_cese, motivo_cese: b.motivo_cese }).eq('empresa_id', c.eid).eq('id', b.id).select().single()
    await auditar(c.db, c.s, 'rrhh_cese', 'empleado', b.id, { fecha: b.fecha_cese, motivo: b.motivo_cese }); return NextResponse.json(data)
  }
  if (r === 'importar-candidato') { // convierte un candidato de Selección (misma empresa) en empleado, precargando su ficha de ingreso
    const { data: cand } = await c.db.from('preda_candidatos').select('*').eq('id', b.candidato_id).eq('empresa_id', c.eid).maybeSingle(); if (!cand) return err('Candidato no encontrado en esta empresa', 404)
    const { data: ya } = await c.db.from('preda_empleados').select('id').eq('empresa_id', c.eid).eq('candidato_id', cand.id).maybeSingle(); if (ya) return err('Este candidato ya fue registrado como empleado')
    const { data: evs } = await c.db.from('preda_evaluaciones').select('respuestas,completado_at').eq('candidato_id', cand.id).order('completado_at', { ascending: false })
    const f: any = ((evs || []).find((e: any) => e.respuestas?.ficha_ingreso)?.respuestas?.ficha_ingreso) || {}
    const dni = String(f.dni || cand.dni || '').trim()
    if (dni) { const { data: dup } = await c.db.from('preda_empleados').select('id').eq('empresa_id', c.eid).eq('dni', dni).maybeSingle(); if (dup) return err('Ya existe un empleado con el DNI ' + dni) }
    const partes = String(cand.nombre || '').trim().split(/\s+/); const mitad = Math.ceil(partes.length / 2)
    const fecha = (x: any) => (/^\d{4}-\d{2}-\d{2}/.test(String(x || '')) ? String(x).substring(0, 10) : null)
    const afp = f.afp && f.afp !== 'No aplica' ? f.afp : null
    const pension = f.pension === 'AFP' ? 'AFP' : f.pension && String(f.pension).startsWith('ONP') ? 'ONP' : 'NINGUNO'
    const sens = ['condicion_relevante', 'discapacidad', 'acepta_dato_sensible']; const extra: any = {}; Object.keys(f).forEach(k => { if (!sens.includes(k)) extra[k] = f[k] })
    const row: any = { empresa_id: c.eid, candidato_id: cand.id, dni: dni || null,
      nombres: f.nombres || partes.slice(0, mitad).join(' ') || 'Sin nombre', apellidos: [f.ap_paterno, f.ap_materno].filter(Boolean).join(' ') || partes.slice(mitad).join(' ') || '-',
      fecha_nacimiento: fecha(f.fecha_nac), sexo: f.sexo || null, estado_civil: f.estado_civil || null, nacionalidad: f.nacionalidad || 'Peruana',
      email: f.email || cand.email || null, telefono: f.telefono || cand.telefono || null, direccion: f.direccion || null, distrito: f.distrito || null, ciudad: f.departamento || 'Lima',
      cargo: b.cargo || cand.cargo || null, area: b.area || null, fecha_ingreso: b.fecha_ingreso || new Date().toISOString().substring(0, 10), tipo_contrato: b.tipo_contrato || 'plazo_fijo', fecha_fin_contrato: b.fecha_fin_contrato || null,
      regimen: b.regimen || 'general', sueldo_basico: Number(b.sueldo || 0), pension, afp, afp_comision: /mixta/i.test(f.afp_tipo || '') ? 'mixta' : 'flujo', cuspp: f.cuspp || null,
      banco: f.banco || null, cuenta: f.cuenta || null, num_hijos: Number(f.num_hijos || 0), asignacion_familiar: f.pide_asig_fam === 'Sí', eps: f.essalud_previo === 'Sí, EPS',
      contacto_emergencia: [f.emerg_nombre, f.emerg_parentesco && '(' + f.emerg_parentesco + ')'].filter(Boolean).join(' ') || null, telefono_emergencia: f.emerg_tel || null, datos_extra: extra }
    const { data, error } = await c.db.from('preda_empleados').insert(row).select().single(); if (error) return err(error.message, 500)
    await c.db.from('preda_candidatos').update({ etapa: 'contratado' }).eq('id', cand.id).eq('empresa_id', c.eid)
    await auditar(c.db, c.s, 'rrhh_empleado_importado', 'empleado', data.id, { candidato: cand.id, con_ficha: !!Object.keys(f).length }); return NextResponse.json({ ...data, con_ficha: !!Object.keys(f).length })
  }
  const t = TABLAS[r]; if (!t) return err('Recurso desconocido', 404)
  const fila = { ...limpiar(b), empresa_id: c.eid }
  if (r === 'empleados') await canonizar(c, fila)
  if (r === 'asistencia') { const { error } = await c.db.from(t).upsert(fila, { onConflict: 'empleado_id,fecha' }); if (error) return err(error.message, 500); return NextResponse.json({ ok: true }) }
  const { data, error } = await c.db.from(t).insert(fila).select().single(); if (error) return err(error.message, 500)
  await auditar(c.db, c.s, 'rrhh_' + r + '_crear', r, data.id, {}); return NextResponse.json(data)
}

async function canonizar(c: any, d: any) { // cargo / área / sede con la misma grafía que ya usa la empresa
  const cs = ['cargo', 'area', 'sede'].filter(k => typeof d[k] === 'string' && d[k].trim()); if (!cs.length) return
  const { data } = await c.db.from('preda_empleados').select('cargo,area,sede').eq('empresa_id', c.eid).limit(5000)
  for (const k of cs) d[k] = canonico(d[k], (data || []).map((x: any) => x[k]))
}
export async function PUT(req: NextRequest, { params }: { params: { r: string } }) {
  const c = await getCtx(); if (!esCtx(c)) return c; if (!(await permitido(c, params.r, 'PUT'))) return err('Sin permiso', 403)
  const t = TABLAS[params.r]; if (!t) return err('Recurso desconocido', 404)
  const b = await req.json().catch(() => ({})); if (!b.id) return err('Falta id')
  const { id, ...resto } = limpiar(b)
  if (params.r === 'empleados') await canonizar(c, resto)
  const { data, error } = await c.db.from(t).update(resto).eq('empresa_id', c.eid).eq('id', id).select().single(); if (error) return err(error.message, 500)
  await auditar(c.db, c.s, 'rrhh_' + params.r + '_editar', params.r, id, {}); return NextResponse.json(data)
}
export async function DELETE(req: NextRequest, { params }: { params: { r: string } }) {
  const c = await getCtx(); if (!esCtx(c)) return c; if (!(await permitido(c, params.r, 'PUT'))) return err('Sin permiso', 403)
  if (params.r === 'plantillas') { // restaura el modelo base (quita la versión de la empresa) o elimina una plantilla propia; solo por acción manual
    const clave = req.nextUrl.searchParams.get('clave'); if (!clave) return err('Falta clave')
    await c.db.from('preda_plantillas_doc').delete().eq('empresa_id', c.eid).eq('clave', clave); await auditar(c.db, c.s, 'rrhh_plantilla_restaurar', 'plantilla', clave, {}); return NextResponse.json({ ok: true })
  }
  const t = TABLAS[params.r]; if (!t) return err('Recurso desconocido', 404)
  if (params.r === 'empleados') return err('Los empleados no se eliminan: use "Registrar cese" para conservar el historial')
  const id = req.nextUrl.searchParams.get('id'); if (!id) return err('Falta id')
  await c.db.from(t).delete().eq('empresa_id', c.eid).eq('id', id); await auditar(c.db, c.s, 'rrhh_' + params.r + '_eliminar', params.r, id, {}); return NextResponse.json({ ok: true })
}
