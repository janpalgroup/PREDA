// Respaldo de la información de UNA empresa (todas las tablas con empresa_id). Nunca incluye usuarios ni contraseñas.
export const TABLAS_RESPALDO = [
  'preda_procesos', 'preda_candidatos', 'preda_entrevistas', 'preda_entrev_remotas', 'preda_informes', 'preda_evaluaciones', 'preda_expedientes', 'preda_postulaciones', 'preda_seguimiento', 'preda_agenda',
  'preda_empleados', 'preda_asistencia', 'preda_planillas', 'preda_planilla_lineas', 'preda_vacaciones', 'preda_documentos', 'preda_plantillas_doc', 'preda_rrhh_config', 'preda_solicitudes',
  'preda_talento', 'preda_encuestas', 'preda_encuesta_resp', 'preda_objetivos', 'preda_capacitaciones', 'preda_presupuesto', 'preda_tareas_ciclo', 'preda_movimientos', 'preda_prestamos', 'preda_bonos_programados', 'preda_bonos_resultados', 'preda_com_config', 'preda_com_proyectos', 'preda_com_ventas', 'preda_com_pagos', 'preda_com_cierres', 'preda_auditoria',
]
export async function reunirRespaldo(db: any, eid: string, solo?: string | null) {
  const out: Record<string, any[]> = {}
  for (const t of TABLAS_RESPALDO) {
    if (solo && solo !== t) continue
    const todas: any[] = []
    for (let desde = 0; desde < 200000; desde += 1000) {   // paginado: Supabase devuelve máx. 1000 filas por consulta
      const { data, error } = await db.from(t).select('*').eq('empresa_id', eid).range(desde, desde + 999)
      if (error) break
      todas.push(...(data || [])); if (!data || data.length < 1000) break
    }
    out[t] = todas
  }
  return out
}
const txt = (v: any) => { const t = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); return t.length > 32000 ? t.slice(0, 32000) : t }
// Libro de Excel con una hoja por tabla
export async function respaldoXlsx(datos: Record<string, any[]>): Promise<Buffer> {
  const m: any = await import('write-excel-file/node'); const w = m.default || m
  const hojas = Object.entries(datos).filter(([, f]) => f.length).map(([t, filas]) => {
    const cols = Array.from(filas.reduce((a: Set<string>, r: any) => { Object.keys(r).forEach(k => a.add(k)); return a }, new Set<string>())) as string[]
    const cab = cols.map(c => ({ type: String, value: c, fontWeight: 'bold', backgroundColor: '#DCE6F7' }))
    const data = [cab, ...filas.map(r => cols.map(c => ({ type: String, value: txt(r[c]) })))]
    return { data, sheet: t.replace('preda_', '').slice(0, 31), columns: cols.map(() => ({ width: 20 })) }
  })
  if (!hojas.length) hojas.push({ data: [[{ type: String, value: 'Sin datos' }]], sheet: 'vacio', columns: [{ width: 20 }] } as any)
  return Buffer.from(await w(hojas).toBuffer())
}
