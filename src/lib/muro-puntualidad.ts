// Gráfico de puntualidad del muro: se calcula en vivo (no se guarda). Públicamente solo muestra quién marcó temprano y porcentajes por área;
// quién NO marcó lo ve únicamente el jefe / RR.HH. en «Mi equipo».
export type PEmp = { id: string; nombres: string; apellidos: string; area?: string | null; horario_ingreso?: string | null; horario_salida?: string | null; tolerancia_min?: number | null }
const min = (h: string) => { const [a, b] = String(h).split(':'); return Number(a) * 60 + Number(b || 0) }
const moda = (xs: string[], d: string) => { const c: Record<string, number> = {}; xs.forEach(x => { c[x] = (c[x] || 0) + 1 }); return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] || d }
export function resumenPuntualidad(emps: PEmp[], entradas: { empleado_id: string; hora: string }[], salidas: { empleado_id: string; hora: string }[], exentos: Set<string>, hora: string, aviso = 20) {
  const prog = emps.filter(e => !exentos.has(e.id)); if (!prog.length) return null
  const ing = moda(prog.map(e => (e.horario_ingreso || '09:00').substring(0, 5)), '09:00'), sal = moda(prog.map(e => (e.horario_salida || '18:00').substring(0, 5)), '18:00')
  const tol = Number(prog.find(e => (e.horario_ingreso || '09:00').substring(0, 5) === ing)?.tolerancia_min ?? 5); const ahora = min(hora)
  const fase = ahora >= min(sal) ? 'cierre' : ahora >= min(ing) + tol + aviso ? 'manana' : null; if (!fase) return null
  const ent = new Map(entradas.map(m => [m.empleado_id, String(m.hora).substring(0, 5)])); const sa = new Set(salidas.map(m => m.empleado_id))
  const marcaron = prog.filter(e => ent.has(e.id)); const nombre = (e: PEmp) => `${String(e.nombres).trim().split(/\s+/)[0]} ${String(e.apellidos).trim().split(/\s+/)[0]}`
  const temprano = marcaron.map(e => ({ nombre: nombre(e), area: e.area || '', hora: ent.get(e.id)!, adelanto: min((e.horario_ingreso || ing).substring(0, 5)) - min(ent.get(e.id)!) })).sort((a, b) => b.adelanto - a.adelanto || a.hora.localeCompare(b.hora)).slice(0, 10)
  const por: Record<string, { area: string; marcaron: number; total: number }> = {}
  prog.forEach(e => { const a = e.area || 'Sin área'; por[a] = por[a] || { area: a, marcaron: 0, total: 0 }; por[a].total++; if (ent.has(e.id)) por[a].marcaron++ })
  return { fase, ingreso: ing, salida: sal, total: prog.length, marcaron: marcaron.length, pct: Math.round(100 * marcaron.length / prog.length), salieron: prog.filter(e => sa.has(e.id)).length, temprano, areas: Object.values(por).sort((a, b) => b.marcaron / b.total - a.marcaron / a.total || a.area.localeCompare(b.area)) }
}
/** Refrigerio de un colaborador a partir de sus marcas del día. permitido = minutos de su horario. */
export function estadoRefrigerio(marcas: { tipo: string; hora: string }[], permitido: number, ahora: string): { estado: '' | 'en' | 'excedido' | 'ok' | 'exceso'; usados: number } {
  const ini = marcas.find(m => m.tipo === 'refrigerio_inicio'), fin = marcas.find(m => m.tipo === 'refrigerio_fin'); if (!ini) return { estado: '', usados: 0 }
  const usados = (fin ? min(String(fin.hora).substring(0, 5)) : min(ahora)) - min(String(ini.hora).substring(0, 5))
  return { estado: fin ? (usados > permitido ? 'exceso' : 'ok') : (usados > permitido ? 'excedido' : 'en'), usados: Math.max(0, usados) }
}
