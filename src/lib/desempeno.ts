// Objetivos por periodo, cumplimiento ponderado y organigrama.
const r2 = (n: number) => Math.round(n * 100) / 100
export const pctObjetivo = (o: any) => Number(o.meta) > 0 ? r2(Number(o.logro) / Number(o.meta) * 100) : 0
// Promedio ponderado (por peso) del % de logro de los objetivos del empleado en los periodos dados; null si no hay objetivos.
export function cumplimientoObjetivos(objs: any[], empleadoId: string, meses: string[]): number | null {
  const l = (objs || []).filter(o => o.empleado_id === empleadoId && meses.includes(o.periodo)); if (!l.length) return null
  const P = l.reduce((s, o) => s + (Number(o.peso) > 0 ? Number(o.peso) : 1), 0)
  return r2(l.reduce((s, o) => s + pctObjetivo(o) * (Number(o.peso) > 0 ? Number(o.peso) : 1), 0) / P)
}
const norm = (s: string) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z ]/g, ' ').split(/\s+/).filter(Boolean).sort().join(' ')
export type Nodo = { emp: any; hijos: Nodo[] }
// Arma el árbol usando el texto «jefe inmediato» (coincide por nombres y apellidos en cualquier orden). Sin jefe o sin coincidencia → raíz.
export function organigrama(emps: any[]): Nodo[] {
  const act = emps.filter(e => e.estado === 'activo'); const porNombre = new Map(act.map(e => [norm(`${e.nombres} ${e.apellidos}`), e.id]))
  const nodos = new Map<string, Nodo>(act.map(e => [e.id, { emp: e, hijos: [] }])); const raiz: Nodo[] = []
  for (const e of act) { const j = porNombre.get(norm(e.jefe_inmediato)); const padre = j && j !== e.id ? nodos.get(j) : null; (padre ? padre.hijos : raiz).push(nodos.get(e.id)!) }
  // evita ciclos (A jefe de B y B jefe de A): quien no sea alcanzable desde la raíz pasa a raíz
  const vistos = new Set<string>(); const rec = (n: Nodo) => { vistos.add(n.emp.id); n.hijos.forEach(rec) }; raiz.forEach(rec)
  for (const n of nodos.values()) if (!vistos.has(n.emp.id)) { raiz.push(n); n.hijos = []; vistos.add(n.emp.id) }
  return raiz
}
