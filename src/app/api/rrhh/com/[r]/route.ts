import { NextRequest, NextResponse } from 'next/server'
import { getCtx, esCtx } from '@/lib/alcance'
import { acceso } from '@/lib/rrhh-acceso'
import { auditar } from '@/lib/auditoria'
import { enviarCorreoDetalle } from '@/lib/correo'
import { avisarWa } from '@/lib/whatsapp'
import { hojaReporte } from '@/lib/comisiones-xlsx'
import { subordinados } from '@/lib/rrhh-acceso'
import { filasReporte, htmlReporte } from '@/lib/comisiones-reporte'
import { mezclarEsquema, RUBROS, calcularVenta, bonosCuota, Tramo } from '@/lib/comisiones'
export const dynamic = 'force-dynamic'
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s })
async function contexto(c: any, a: any) {
  const [{ data: cf }, { data: emps }, { data: pr }] = await Promise.all([c.db.from('preda_com_config').select('*').eq('empresa_id', c.eid).maybeSingle(), c.db.from('preda_empleados').select('id,nombres,apellidos,puesto_comercial,supervisor_id,estado,email,telefono,alcance_comisiones,tipo_remuneracion').eq('empresa_id', c.eid), c.db.from('preda_com_proyectos').select('*').eq('empresa_id', c.eid)])
  let lista: any[] | null = emps
  if (!lista) { const r2 = await c.db.from('preda_empleados').select('id,nombres,apellidos,puesto_comercial,supervisor_id,estado,email,telefono,alcance_comisiones').eq('empresa_id', c.eid); lista = r2.data }
  const personas: any = {}; (lista || []).forEach((e: any) => personas[e.id] = e)
  return { rubro: cf?.rubro || 'inmobiliaria', esquema: mezclarEsquema(cf?.esquema), personas, proyectos: pr || [] }
}
const todas = async (c: any) => { const { data } = await c.db.from('preda_com_ventas').select('*').eq('empresa_id', c.eid).order('fecha_minuta', { ascending: false }).limit(5000); return data || [] }
// Visibilidad: admin/gerencia todo · asesor solo lo suyo · supervisor/jefe: su equipo, lo propio y las ventas de los proyectos que tiene a cargo
const visible = (a: any, v: any) => a.modo === 'todos' || (a.modo === 'propio' ? v.vendedor_id === a.yo?.id : (a.equipo.includes(v.vendedor_id) || v.vendedor_id === a.yo?.id || (!!v.proyecto_id && a.proyectos.includes(v.proyecto_id))))
const puedeRegistrar = (a: any, v: any) => a.modo === 'todos' || (a.modo === 'propio' && v.vendedor_id === a.yo?.id) || (a.modo === 'equipo' && (a.equipo.includes(v.vendedor_id) || v.vendedor_id === a.yo?.id || (!!v.proyecto_id && a.proyectos.includes(v.proyecto_id))))
const ventas = async (c: any, a: any) => (await todas(c)).filter((v: any) => visible(a, v))
async function tramosDe(c: any, a: any, ctx: any) {
  const all = await todas(c); const pmap: any = {}; ctx.proyectos.forEach((x: any) => pmap[x.id] = x); const vmap: any = {}; all.forEach((v: any) => vmap[v.id] = v)
  let t: Tramo[] = []; for (const v of all) t.push(...calcularVenta(v, ctx.personas, ctx.esquema, pmap))
  new Set<string>(all.map((v: any) => String(v.fecha_minuta).substring(0, 7))).forEach(m => t.push(...bonosCuota(all, ctx.proyectos, m, ctx.esquema)))
  if (a.modo !== 'todos') t = t.filter(x => { const v = vmap[x.venta_id]; if (!v || !visible(a, v)) return false; return x.beneficiario_id === a.yo?.id || (a.modo !== 'propio' && x.beneficiario_id === v.vendedor_id) })
  return t.map(x => ({ ...x, tramo: x.tramo || 'bono', proyecto_id: vmap[x.venta_id]?.proyecto_id || null }))
}

async function tramosConPagos(c: any, a: any, ctx: any) {
  const t = await tramosDe(c, a, ctx); const { data: pagos } = await c.db.from('preda_com_pagos').select('llave,periodo_planilla').eq('empresa_id', c.eid); const pg: any = {}; (pagos || []).forEach((p: any) => pg[p.llave] = p.periodo_planilla)
  return t.map(x => ({ ...x, pagado: pg[x.llave] !== undefined, periodo_planilla: pg[x.llave] || null, beneficiario: ctx.personas[x.beneficiario_id] ? ctx.personas[x.beneficiario_id].apellidos + ', ' + ctx.personas[x.beneficiario_id].nombres : '—' }))
}
// Cierre mensual: un mes cerrado no admite registrar, editar ni anular ventas (por fecha de minuta) hasta que administración lo reabra
const periodoCerrado = async (c: any, fecha: any) => { if (!fecha) return false; try { const { data } = await c.db.from('preda_com_cierres').select('id').eq('empresa_id', c.eid).eq('periodo', String(fecha).substring(0, 7)).maybeSingle(); return !!data } catch { return false } }
export async function GET(req: NextRequest, { params }: { params: { r: string } }) {
  const c = await getCtx(); if (!esCtx(c)) return c
  const a = await acceso(c, 'comisiones:panel'); if (!a.ok) return err(a.motivo || 'Sin acceso', 403)
  const r = params.r; const ctx = await contexto(c, a)
  if (r === 'config') return NextResponse.json({ rubro: ctx.rubro, esquema: ctx.esquema, rubros: Object.fromEntries(Object.entries(RUBROS).map(([k, v]) => [k, { nombre: v.nombre, esquema: v.esquema }])), puede_configurar: a.equipo === null, modo: a.modo, mi_id: a.yo?.id || null, nombres: Object.fromEntries(Object.values<any>(ctx.personas).map((x: any) => [x.id, x.apellidos + ', ' + x.nombres])), personas: Object.values<any>(ctx.personas).filter((x: any) => x.estado === 'activo' && (a.equipo === null || x.puesto_comercial) && (a.modo === 'todos' || a.proyectos.length || a.equipo.includes(x.id) || x.id === a.yo?.id)).map((x: any) => a.equipo === null ? x : { ...x, email: undefined, telefono: undefined }) })
  if (r === 'proyectos') return NextResponse.json(ctx.proyectos)
  if (r === 'cierres') { const { data } = await c.db.from('preda_com_cierres').select('periodo,cerrado_por,created_at').eq('empresa_id', c.eid); return NextResponse.json(data || []) }
  if (r === 'ventas') return NextResponse.json(await ventas(c, a))
  if (r === 'tramos') {
    const u = req.nextUrl.searchParams, desde = u.get('desde') || '', hasta = u.get('hasta') || '9999-12-31'
    const t = await tramosConPagos(c, a, ctx)
    return NextResponse.json(t.filter(x => !x.fecha_pago || (x.fecha_pago >= desde && x.fecha_pago <= hasta)))
  }
  return err('Recurso desconocido', 404)
}
export async function POST(req: NextRequest, { params }: { params: { r: string } }) {
  const c = await getCtx(); if (!esCtx(c)) return c
  const a = await acceso(c, 'comisiones:panel'); if (!a.ok) return err(a.motivo || 'Sin acceso', 403)
  const r = params.r, b = await req.json().catch(() => ({}))
  const admin = a.equipo === null
  if (r === 'config') { if (!admin) return err('Solo administración o gerencia configura el esquema', 403)
    const { error } = await c.db.from('preda_com_config').upsert({ empresa_id: c.eid, rubro: b.rubro, esquema: b.esquema, updated_at: new Date().toISOString() }); if (error) return err(error.message, 500)
    await auditar(c.db, c.s, 'comisiones_config', 'config', c.eid, { rubro: b.rubro }); return NextResponse.json({ ok: true }) }
  if (r === 'proyectos') { if (!admin) return err('Sin permiso', 403); const row = { ...b, empresa_id: c.eid }; delete row.created_at; if (row.tipo && !['proyecto', 'producto', 'servicio'].includes(row.tipo)) row.tipo = 'proyecto'
    const q = b.id ? c.db.from('preda_com_proyectos').update(row).eq('empresa_id', c.eid).eq('id', b.id) : c.db.from('preda_com_proyectos').insert(row); const { error } = await q; if (error) return err(error.message, 500); return NextResponse.json({ ok: true }) }
  if (r === 'cierre') { if (!admin) return err('Solo administración o gerencia cierra periodos', 403); if (!/^\d{4}-\d{2}$/.test(String(b.periodo))) return err('Periodo inválido')
    if (b.abrir) await c.db.from('preda_com_cierres').delete().eq('empresa_id', c.eid).eq('periodo', b.periodo)
    else { const { error } = await c.db.from('preda_com_cierres').upsert({ empresa_id: c.eid, periodo: b.periodo, cerrado_por: c.s.nombre || c.s.email }, { onConflict: 'empresa_id,periodo' }); if (error) return err(error.message + ' (¿ejecutó el SQL v27?)', 500) }
    await auditar(c.db, c.s, b.abrir ? 'comisiones_periodo_reabierto' : 'comisiones_periodo_cerrado', 'periodo', b.periodo, {}); return NextResponse.json({ ok: true }) }
  if (r === 'estructura') {   // puesto, supervisor directo y alcance de visión de cada persona comercial (solo administración/gerencia)
    if (!admin) return err('Solo administración o gerencia configura la estructura comercial', 403)
    const { data: todos } = await c.db.from('preda_empleados').select('id,supervisor_id').eq('empresa_id', c.eid); const per = (todos || []).find((x: any) => x.id === b.id); if (!per) return err('Persona no encontrada', 404)
    const upd: any = {}
    if (b.puesto_comercial !== undefined) { if (b.puesto_comercial && !['asesor', 'supervisor', 'jefe'].includes(b.puesto_comercial)) return err('Puesto inválido'); upd.puesto_comercial = b.puesto_comercial || null }
    if (b.tipo_remuneracion !== undefined) { if (b.tipo_remuneracion && !['fijo', 'comercial'].includes(b.tipo_remuneracion)) return err('Tipo de remuneración inválido'); upd.tipo_remuneracion = b.tipo_remuneracion || null }
    if (b.alcance_comisiones !== undefined) { if (b.alcance_comisiones && !['propio', 'equipo', 'todos'].includes(b.alcance_comisiones)) return err('Alcance inválido'); upd.alcance_comisiones = b.alcance_comisiones || null }
    if (b.supervisor_id !== undefined) { const sid = b.supervisor_id || null; if (sid) { if (sid === b.id || subordinados(b.id, todos || []).includes(sid)) return err('Esa asignación crearía un ciclo (nadie puede depender de su propio subordinado)'); if (!(todos || []).some((x: any) => x.id === sid)) return err('Supervisor no encontrado') } upd.supervisor_id = sid }
    if (!Object.keys(upd).length) return err('Nada que actualizar')
    const { error } = await c.db.from('preda_empleados').update(upd).eq('empresa_id', c.eid).eq('id', b.id); if (error) return err(error.message + ' (¿ejecutó el SQL v35?)', 500)
    await auditar(c.db, c.s, 'comisiones_estructura', 'empleado', b.id, upd); return NextResponse.json({ ok: true }) }
  if (r === 'enviar') {   // envía por correo el reporte de comisiones de UNA persona (solo administración/gerencia)
    if (!admin) return err('Solo administración o gerencia envía reportes', 403)
    if (!/^\d{4}-\d{2}$/.test(String(b.periodo))) return err('Periodo inválido')
    const ctx = await contexto(c, a), per = ctx.personas[String(b.persona_id)]; if (!per) return err('Persona no encontrada', 404)
    const para = String(b.email || per.email || '').trim(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(para)) return err('Esa persona no tiene un correo válido registrado. Indique uno.')
    const t = await tramosConPagos(c, a, ctx), vs = await todas(c), filas = filasReporte(t, vs, ctx.proyectos, b.periodo, per.id)
    if (!filas.length) return err('No hay comisiones de esa persona en ' + b.periodo)
    const m: any = await import('write-excel-file/node'); const w = m.default || m, h = hojaReporte(filas, b.periodo)
    const xlsx = Buffer.from(await w(h.data, h.opciones).toBuffer()).toString('base64')
    const nombre = 'comisiones_' + b.periodo + '_' + String(per.apellidos).replace(/\W+/g, '_') + '.xlsx'
    const res = await enviarCorreoDetalle(para, 'Reporte de comisiones ' + b.periodo, `<p style="font-family:Arial,sans-serif">Hola ${per.nombres}, adjuntamos en Excel el detalle de sus comisiones de ${b.periodo}.</p>` + htmlReporte(filas, b.periodo), [{ filename: nombre, content: xlsx }])
    await auditar(c.db, c.s, 'comisiones_reporte_enviado', 'empleado', per.id, { periodo: b.periodo, para, ok: res.ok })
    return res.ok ? NextResponse.json({ ok: true, para }) : err((res.error || 'No se pudo enviar') + ' Mientras tanto use la descarga en Excel.', 502) }
  if (r === 'ventas') {
    if (await periodoCerrado(c, b.fecha_minuta)) return err('El periodo ' + String(b.fecha_minuta).substring(0, 7) + ' está CERRADO. Pida a administración que lo reabra.', 423)
    if (b.id) { const { data: ant } = await c.db.from('preda_com_ventas').select('fecha_minuta').eq('empresa_id', c.eid).eq('id', b.id).maybeSingle(); if (await periodoCerrado(c, ant?.fecha_minuta)) return err('Esa venta pertenece a un periodo cerrado', 423) }
    if (!puedeRegistrar(a, b)) return err('Ese vendedor/proyecto no está a su cargo', 403)
    const row: any = { ...b, empresa_id: c.eid, created_by: c.s.nombre || c.s.email }; delete row.created_at; ['proyecto_id', 'fecha_regularizacion_inicial', 'fecha_desembolso'].forEach(k => { if (!row[k]) row[k] = null })
    row.bonos_extra = (Array.isArray(row.bonos_extra) ? row.bonos_extra : []).filter((x: any) => x && Number(x.monto) > 0).map((x: any) => ({ concepto: String(x.concepto || '').trim(), monto: Number(x.monto) })); delete row.movilidad
    if (!row.fecha_minuta || !row.vendedor_id || !(Number(row.precio_minuta) > 0)) return err('Complete fecha de minuta, vendedor y precio')
    let q; if (b.id) { const { data: ex } = await c.db.from('preda_com_ventas').select('vendedor_id,proyecto_id').eq('empresa_id', c.eid).eq('id', b.id).maybeSingle(); if (ex && !puedeRegistrar(a, ex)) return err('Sin permiso', 403); q = c.db.from('preda_com_ventas').update(row).eq('empresa_id', c.eid).eq('id', b.id) } else q = c.db.from('preda_com_ventas').insert(row)
    let { error } = await q; let aviso = ''
    if (error && /schema cache|column/i.test(error.message) && ('firmo_minuta' in row || 'comentarios' in row)) {   // columnas nuevas aún sin crear (SQL 009 pendiente): se guarda la venta sin ellas y se avisa
      const sinNuevas = { ...row }; delete sinNuevas.firmo_minuta; delete sinNuevas.comentarios
      const q2 = b.id ? c.db.from('preda_com_ventas').update(sinNuevas).eq('empresa_id', c.eid).eq('id', b.id) : c.db.from('preda_com_ventas').insert(sinNuevas)
      const r2 = await q2; error = r2.error; if (!error) aviso = 'La venta se guardó, pero «¿Firmó minuta?» y «Comentarios» NO se guardaron: falta aplicar el SQL 009 en Supabase (revise la acción de GitHub «Supabase SQL»).'
    }
    if (error) return err(error.message, 500)
    if (!b.id && row.vendedor_id) { try { const { data: v } = await c.db.from('preda_empleados').select('telefono').eq('empresa_id', c.eid).eq('id', row.vendedor_id).maybeSingle(); await avisarWa(c.db, c.eid, { telefono: v?.telefono }, 'Se registró una venta a su nombre' + (row.cliente ? ' (cliente ' + row.cliente + ')' : '') + (row.precio_minuta ? ' por S/ ' + Number(row.precio_minuta).toLocaleString('es-PE') : '') + '. Puede ver su comisión en Comisiones.') } catch {} }
    await auditar(c.db, c.s, 'comisiones_venta', 'venta', b.id || '', { precio: row.precio_minuta }); return NextResponse.json({ ok: true, aviso }) }
  if (r === 'planilla') { // lleva a la planilla del periodo las comisiones con fecha de pago dentro del mes y aún no pagadas
    if (!admin) return err('Solo administración o gerencia lleva comisiones a planilla', 403)
    const periodo = b.periodo; if (!/^\d{4}-\d{2}$/.test(periodo || '')) return err('Periodo inválido')
    const ctx = await contexto(c, a); const t = await tramosDe(c, a, ctx)
    const { data: pagos } = await c.db.from('preda_com_pagos').select('llave').eq('empresa_id', c.eid); const ya = new Set((pagos || []).map((p: any) => p.llave))
    const mes = t.filter(x => x.fecha_pago && x.fecha_pago.startsWith(periodo) && !ya.has(x.llave))
    const { data: pl } = await c.db.from('preda_planillas').select('*').eq('empresa_id', c.eid).eq('periodo', periodo).eq('tipo', 'mensual').maybeSingle(); if (!pl) return err('Primero cree la planilla mensual de ese periodo (Planilla → Calcular)')
    if (pl.estado === 'cerrada') return err('La planilla está cerrada')
    const porEmp: Record<string, number> = {}; mes.forEach(x => porEmp[x.beneficiario_id] = (porEmp[x.beneficiario_id] || 0) + x.monto)
    const { data: pend } = await c.db.from('preda_com_pagos').select('llave,beneficiario_id,monto').eq('empresa_id', c.eid).lt('monto', 0).is('periodo_planilla', null)   // devoluciones de ventas anuladas ya pagadas
    ;(pend || []).forEach((x: any) => porEmp[x.beneficiario_id] = (porEmp[x.beneficiario_id] || 0) + Number(x.monto))
    const omitidos: string[] = []
    for (const [emp, monto] of Object.entries(porEmp)) {
      const { data: li } = await c.db.from('preda_planilla_lineas').select('ajustes').eq('planilla_id', pl.id).eq('empleado_id', emp).maybeSingle(); if (!li) { omitidos.push(emp); delete porEmp[emp]; continue }
      const aj = (li.ajustes || []).filter((x: any) => x.concepto !== 'Comisiones comerciales'); aj.push(monto >= 0 ? { concepto: 'Comisiones comerciales', monto: Math.round(monto * 100) / 100, tipo: 'ingreso', afecto: true } : { concepto: 'Comisiones comerciales', monto: Math.round(-monto * 100) / 100, tipo: 'descuento' })
      await c.db.from('preda_planilla_lineas').update({ ajustes: aj }).eq('planilla_id', pl.id).eq('empleado_id', emp)
    }
    const filas = mes.filter(x => porEmp[x.beneficiario_id] !== undefined).map(x => ({ empresa_id: c.eid, llave: x.llave, beneficiario_id: x.beneficiario_id, monto: x.monto, fecha_pago: x.fecha_pago, periodo_planilla: periodo }))
    if (filas.length) await c.db.from('preda_com_pagos').upsert(filas, { onConflict: 'empresa_id,llave' })
    for (const x of (pend || [])) if (porEmp[x.beneficiario_id] !== undefined) await c.db.from('preda_com_pagos').update({ periodo_planilla: periodo, fecha_pago: new Date().toISOString().substring(0, 10) }).eq('empresa_id', c.eid).eq('llave', x.llave)
    await auditar(c.db, c.s, 'comisiones_a_planilla', 'planilla', pl.id, { periodo, empleados: Object.keys(porEmp).length }); return NextResponse.json({ ok: true, empleados: Object.keys(porEmp).length, total: Math.round(Object.values(porEmp).reduce((s, x) => s + x, 0) * 100) / 100, omitidos: omitidos.map(id => { const p = ctx.personas[id]; return p ? p.apellidos + ', ' + p.nombres : id }), nota: 'Se aplicaron como ajuste «Comisiones comerciales» en la planilla.' })
  }
  return err('Recurso desconocido', 404)
}
export async function DELETE(req: NextRequest, { params }: { params: { r: string } }) {
  const c = await getCtx(); if (!esCtx(c)) return c
  const a = await acceso(c, 'comisiones:panel'); if (!a.ok) return err(a.motivo || 'Sin acceso', 403); if (a.equipo) return err('Sin permiso', 403)
  const id = req.nextUrl.searchParams.get('id'); if (!id) return err('Falta id')
  // las ventas se ANULAN (no se borran) para conservar historial
  if (params.r === 'ventas') { const { data: ant } = await c.db.from('preda_com_ventas').select('fecha_minuta').eq('empresa_id', c.eid).eq('id', id).maybeSingle(); if (await periodoCerrado(c, ant?.fecha_minuta)) return err('Esa venta pertenece a un periodo cerrado', 423)
    // si ya se pagaron comisiones de esta venta, queda una devolución pendiente que se descuenta en la próxima planilla
    const { data: pg } = await c.db.from('preda_com_pagos').select('llave,beneficiario_id,monto').eq('empresa_id', c.eid).like('llave', id + '|%').gt('monto', 0)
    const dev: Record<string, number> = {}; (pg || []).forEach((x: any) => dev[x.beneficiario_id] = (dev[x.beneficiario_id] || 0) + Number(x.monto))
    const devs = Object.entries(dev).map(([ben, m]) => ({ empresa_id: c.eid, llave: id + '|dev|' + ben, beneficiario_id: ben, monto: -Math.round(m * 100) / 100, fecha_pago: null, periodo_planilla: null }))
    if (devs.length) await c.db.from('preda_com_pagos').upsert(devs, { onConflict: 'empresa_id,llave' })
    await c.db.from('preda_com_ventas').update({ anulada: true }).eq('empresa_id', c.eid).eq('id', id); await auditar(c.db, c.s, 'comisiones_venta_anulada', 'venta', id, {}); return NextResponse.json({ ok: true }) }
  return err('No permitido', 405)
}
