// Matriz 9-box (desempeño × potencial) y plan de sucesión.
export const CAJAS: Record<string, string> = { '3-3': 'Estrella', '3-2': 'Alto desempeño', '3-1': 'Experto confiable', '2-3': 'Alto potencial', '2-2': 'Pilar del equipo', '2-1': 'Contribuidor sólido', '1-3': 'Diamante en bruto', '1-2': 'Dilema', '1-1': 'Bajo rendimiento' }
export const PREPARACION: Record<string, string> = { listo: 'Listo ahora', '1-2': 'En 1–2 años', '3+': 'En 3+ años' }
export const caja = (t: any) => CAJAS[`${t.desempeno}-${t.potencial}`] || ''
// Sugerencia de desempeño (1-3) según el cumplimiento de objetivos
export const sugerirDesempeno = (cump: number | null): number | null => cump === null ? null : cump >= 100 ? 3 : cump >= 80 ? 2 : 1
export const valido = (t: any) => [t.desempeno, t.potencial].every(x => Number.isInteger(Number(x)) && Number(x) >= 1 && Number(x) <= 3) && /^\d{4}(-S[12]|-Q[1-4])?$/.test(String(t.periodo || ''))
