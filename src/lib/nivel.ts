// Nivel jerárquico de un empleado (para ordenar y filtrar reportes): gerente → jefe → supervisor → asesor → otros.
export type Nivel = 'gerente' | 'jefe' | 'supervisor' | 'asesor' | 'otro'
export const NIVELES: { k: Nivel; plural: string; singular: string }[] = [
  { k: 'gerente', plural: 'Gerentes', singular: 'Gerente' }, { k: 'jefe', plural: 'Jefaturas', singular: 'Jefe' }, { k: 'supervisor', plural: 'Supervisores', singular: 'Supervisor' },
  { k: 'asesor', plural: 'Asesores', singular: 'Asesor' }, { k: 'otro', plural: 'Otros cargos', singular: 'Otro' }]
export function nivelDe(e: any): Nivel {
  const pc = String(e?.puesto_comercial || ''), cg = String(e?.cargo || '').toLowerCase()
  if (pc === 'gerente' || /gerent|director/.test(cg)) return 'gerente'
  if (pc === 'jefe' || /jefe|coordinad|subgerent|administrador/.test(cg)) return 'jefe'
  if (pc === 'supervisor' || /supervis/.test(cg)) return 'supervisor'
  if (pc === 'asesor' || /asesor|vendedor|ejecutiv/.test(cg)) return 'asesor'
  return 'otro'
}
const ORDEN: Record<Nivel, number> = { gerente: 0, jefe: 1, supervisor: 2, asesor: 3, otro: 4 }
export const ordenarPorNivel = <T,>(l: T[]): T[] => [...l].sort((a: any, b: any) => ORDEN[nivelDe(a)] - ORDEN[nivelDe(b)] || String(a.apellidos || '').localeCompare(String(b.apellidos || '')) || String(a.nombres || '').localeCompare(String(b.nombres || '')))
