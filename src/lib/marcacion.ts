// Marcación de asistencia: geocerca, hora de Lima y reglas de secuencia. Funciones puras (con pruebas).
export const TIPOS_MARCA = ['entrada', 'salida', 'refrigerio_inicio', 'refrigerio_fin'] as const
export type TipoMarca = typeof TIPOS_MARCA[number]
export const ETQ_MARCA: Record<string, string> = { entrada: 'Entrada', salida: 'Salida', refrigerio_inicio: 'Inicio de refrigerio', refrigerio_fin: 'Fin de refrigerio' }
// Distancia en metros entre dos coordenadas (fórmula de haversine)
export function distanciaM(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000, rad = (x: number) => x * Math.PI / 180
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}
// Fecha y hora de Perú (UTC-5, sin horario de verano) a partir del reloj del SERVIDOR (no se confía en el del teléfono)
export function ahoraLima(d = new Date()): { fecha: string; hora: string } {
  const l = new Date(d.getTime() - 5 * 3600e3).toISOString()
  return { fecha: l.substring(0, 10), hora: l.substring(11, 19) }
}
export const minutos = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return (h || 0) * 60 + (m || 0) }
// Sede más cercana y si el punto está dentro de su radio
export function evaluarUbicacion(lat: number, lng: number, sedes: { id: string; nombre: string; lat: number; lng: number; radio_m: number }[]) {
  if (!sedes.length) return { sede: null as any, distancia: null as number | null, dentro: null as boolean | null }
  let mejor = sedes[0], dm = distanciaM(lat, lng, mejor.lat, mejor.lng)
  for (const s of sedes.slice(1)) { const d = distanciaM(lat, lng, s.lat, s.lng); if (d < dm) { dm = d; mejor = s } }
  return { sede: mejor, distancia: Math.round(dm), dentro: dm <= mejor.radio_m }
}
// ¿Qué marcación sigue? (según lo ya marcado hoy)
export function siguienteMarca(hechas: string[]): TipoMarca[] {
  if (!hechas.includes('entrada')) return ['entrada']
  if (hechas.includes('salida')) return []
  const op: TipoMarca[] = []
  const ini = hechas.filter(h => h === 'refrigerio_inicio').length, fin = hechas.filter(h => h === 'refrigerio_fin').length
  if (ini === fin) op.push('refrigerio_inicio'); else op.push('refrigerio_fin')
  if (ini === fin) op.push('salida')
  return op
}
export const tardanzaMin = (hora: string, horaIngreso: string, tolerancia: number) => { const t = minutos(hora) - minutos(horaIngreso); return t > tolerancia ? t : 0 }

// ───────── Horario por empleado, salida anticipada, horas extra ─────────
export type Horario = { ingreso: string; salida: string; tolerancia: number; refrigerio: number }
// Horario del empleado; si no tiene, el de la sede; si no, 09:00–18:00 (tolerancia 5, refrigerio 60)
export function resolverHorario(emp: any, sede?: any): Horario {
  const ok = (v: any) => typeof v === 'string' && /^\d{1,2}:\d{2}/.test(v)
  const n = (a: any, b: any, d: number) => { const x = a ?? b; return x === null || x === undefined || x === '' || !isFinite(Number(x)) ? d : Number(x) }
  return {
    ingreso: ok(emp?.horario_ingreso) ? String(emp.horario_ingreso).substring(0, 5) : ok(sede?.hora_ingreso) ? String(sede.hora_ingreso).substring(0, 5) : '09:00',
    salida: ok(emp?.horario_salida) ? String(emp.horario_salida).substring(0, 5) : '18:00',
    tolerancia: n(emp?.tolerancia_min, sede?.tolerancia_min, 5),
    refrigerio: n(emp?.refrigerio_min, null, 60),
  }
}
export const HE_MIN_REGISTRABLE = 15   // minutos mínimos después de la salida para solicitar horas extra
// Evalúa una marcación de salida: normal / anticipada (minutos que faltaron) / extra (minutos de más)
export function evaluarSalida(hora: string, h: Horario) {
  const t = minutos(hora), fin = minutos(h.salida)
  if (t < fin - h.tolerancia) return { tipo: 'anticipada' as const, minutos: fin - t }
  if (t - fin >= HE_MIN_REGISTRABLE) return { tipo: 'extra' as const, minutos: t - fin }
  return { tipo: 'normal' as const, minutos: 0 }
}
// Horas trabajadas = (salida − entrada) − refrigerio (real si marcó inicio/fin; si no, el del horario), con 2 decimales
export function horasTrabajadas(entrada: string, salida: string, refrigerioMin: number, marcas: { tipo: string; hora: string }[] = []) {
  const ini = marcas.find(m => m.tipo === 'refrigerio_inicio'), fin = marcas.find(m => m.tipo === 'refrigerio_fin')
  const ref = ini && fin ? Math.max(0, minutos(fin.hora) - minutos(ini.hora)) : refrigerioMin
  const total = Math.max(0, minutos(salida) - minutos(entrada) - ref)
  return Math.round(total / 60 * 100) / 100
}
// ¿Quién puede aprobar a este empleado? Cadena de supervisores (hasta 4 niveles) o aprobadores de RR.HH. (permiso/rol).
export function puedeAprobar(aprobador: { empleadoId?: string | null; global: boolean }, empleadoId: string, supervisores: Record<string, string | null | undefined>) {
  if (aprobador.empleadoId && aprobador.empleadoId === empleadoId) return false   // nadie se aprueba a sí mismo
  if (aprobador.global) return true
  if (!aprobador.empleadoId) return false
  let cur = supervisores[empleadoId]; for (let i = 0; i < 4 && cur; i++) { if (cur === aprobador.empleadoId) return true; cur = supervisores[cur] }
  return false
}
