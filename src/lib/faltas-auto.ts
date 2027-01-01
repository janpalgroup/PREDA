import { ahoraLima } from '@/lib/marcacion'
// Faltas PENDIENTES DE CONFIRMAR: quien debia marcar y no marco queda registrado en Asistencia como 'falta_pendiente'.
// No afecta la planilla hasta que RR.HH. la confirme (ver 'falta-resolver'). Es idempotente: nunca pisa un registro existente.
export const MOTIVOS_FALTA: Record<string, { l: string; tipo: string; justificado: boolean; pideHora: boolean }> = {
  injustificada: { l: 'Falta injustificada (se descuenta)', tipo: 'falta', justificado: false, pideHora: false },
  error_marcacion: { l: 'Error o falla de marcación (sí trabajó)', tipo: 'asistio', justificado: true, pideHora: true },
  internet: { l: 'Caída de internet / sin señal (sí trabajó)', tipo: 'asistio', justificado: true, pideHora: true },
  olvido: { l: 'Olvidó marcar (sí trabajó)', tipo: 'asistio', justificado: true, pideHora: true },
  comision: { l: 'Comisión de servicio / trabajo de campo', tipo: 'asistio', justificado: true, pideHora: false },
  permiso: { l: 'Permiso o licencia no registrada', tipo: 'permiso', justificado: true, pideHora: false },
  descanso_medico: { l: 'Descanso médico', tipo: 'descanso_medico', justificado: true, pideHora: false },
  otro: { l: 'Otro (con comentario)', tipo: 'falta', justificado: true, pideHora: false },
}
export const diaAnterior = (f: string, n = 1) => { const d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().substring(0, 10) }
export async function registrarFaltasPendientes(db: any, empresaId: string, fecha: string): Promise<number> {
  if (new Date(fecha + 'T12:00:00Z').getUTCDay() === 0) return 0                       // domingo
  if (fecha >= ahoraLima().fecha) return 0                                              // el dia en curso aun no termino
  const { data: emps } = await db.from('preda_empleados').select('id,fecha_ingreso,estado,usuario_id').eq('empresa_id', empresaId).eq('estado', 'activo').not('usuario_id', 'is', null)
  const lista = (emps || []).filter((e: any) => !e.fecha_ingreso || String(e.fecha_ingreso).substring(0, 10) <= fecha)   // solo quien puede marcar desde el portal
  if (!lista.length) return 0
  const ids = lista.map((e: any) => e.id)
  const [ms, as, vs, ss] = await Promise.all([
    db.from('preda_marcaciones').select('empleado_id').eq('empresa_id', empresaId).eq('fecha', fecha).in('empleado_id', ids),
    db.from('preda_asistencia').select('empleado_id,tipo').eq('empresa_id', empresaId).eq('fecha', fecha),
    db.from('preda_vacaciones').select('empleado_id,estado').eq('empresa_id', empresaId).lte('desde', fecha).gte('hasta', fecha),
    db.from('preda_solicitudes').select('empleado_id').eq('empresa_id', empresaId).eq('estado', 'aprobada').lte('desde', fecha).gte('hasta', fecha),
  ])
  if ((as.data || []).some((x: any) => x.tipo === 'feriado')) return 0                  // feriado registrado: nadie debia marcar
  const exentos = new Set<string>([...(ms.data || []).map((x: any) => x.empleado_id), ...(as.data || []).map((x: any) => x.empleado_id), ...(vs.data || []).filter((x: any) => !['rechazada', 'cancelada'].includes(x.estado)).map((x: any) => x.empleado_id), ...(ss.data || []).map((x: any) => x.empleado_id)])
  const filas = lista.filter((e: any) => !exentos.has(e.id)).map((e: any) => ({ empresa_id: empresaId, empleado_id: e.id, fecha, tipo: 'falta_pendiente', justificado: false, observacion: 'No marcó asistencia: pendiente de confirmar por RR.HH.' }))
  if (!filas.length) return 0
  const { error } = await db.from('preda_asistencia').upsert(filas, { onConflict: 'empleado_id,fecha', ignoreDuplicates: true })
  return error ? 0 : filas.length
}
