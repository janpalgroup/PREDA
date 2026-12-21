import { ahoraLima, resolverHorario, horasTrabajadas, minutos } from '@/lib/marcacion'
const GRACIA_MIN = 120   // minutos después de la hora de salida antes de cerrar la jornada del día en curso
// Marca automáticamente la salida (a la hora de fin de su jornada) de quien olvidó marcarla → no genera horas extra.
export async function cerrarJornadasAbiertas(db: any, empresaId: string, empleadoId?: string) {
  const { fecha: hoy, hora } = ahoraLima(), desde = new Date(Date.now() - 5 * 3600e3 - 7 * 864e5).toISOString().substring(0, 10)
  let q = db.from('preda_marcaciones').select('empleado_id,fecha,tipo,hora').eq('empresa_id', empresaId).gte('fecha', desde).lte('fecha', hoy)
  if (empleadoId) q = q.eq('empleado_id', empleadoId)
  const { data: ms } = await q; if (!ms?.length) return 0
  const porDia: Record<string, any[]> = {}; for (const m of ms) (porDia[m.empleado_id + '|' + m.fecha] ||= []).push(m)
  const abiertos = Object.entries(porDia).filter(([, l]) => l.some(m => m.tipo === 'entrada') && !l.some(m => m.tipo === 'salida'))
  if (!abiertos.length) return 0
  const ids = [...new Set(abiertos.map(([k]) => k.split('|')[0]))]
  const [{ data: emps }, { data: sedes }] = await Promise.all([db.from('preda_empleados').select('id,horario_ingreso,horario_salida,tolerancia_min,refrigerio_min').in('id', ids), db.from('preda_sedes').select('hora_ingreso,tolerancia_min').eq('empresa_id', empresaId).eq('activa', true).limit(1)])
  const mapa: Record<string, any> = {}; for (const e of emps || []) mapa[e.id] = e
  let n = 0
  for (const [k, l] of abiertos) {
    const [eid, fecha] = k.split('|'), h = resolverHorario(mapa[eid], sedes?.[0])
    if (fecha === hoy && minutos(hora) < minutos(h.salida) + GRACIA_MIN) continue
    const ent = l.find(m => m.tipo === 'entrada')
    const { error } = await db.from('preda_marcaciones').insert({ empresa_id: empresaId, empleado_id: eid, fecha, hora: h.salida + ':00', tipo: 'salida', origen: 'auto', observacion: 'Salida automática al término de la jornada (no marcó salida)', dentro: null })
    if (error) continue
    const { data: ya } = await db.from('preda_asistencia').select('id,tipo').eq('empresa_id', empresaId).eq('empleado_id', eid).eq('fecha', fecha).maybeSingle()
    if (ya && ['asistio', 'tardanza'].includes(ya.tipo)) await db.from('preda_asistencia').update({ hora_salida: h.salida, salida_auto: true, horas_trabajadas: horasTrabajadas(ent.hora.substring(0, 5), h.salida, h.refrigerio, l) }).eq('id', ya.id)
    n++
  }
  return n
}
