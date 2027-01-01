// Bonos programados del personal (sueldo fijo + bonos): mensual, trimestral, semestral, anual o unico.
import { cumplimientoObjetivos } from '@/lib/desempeno'
export const PERIODICIDADES: Record<string, string> = { mensual: 'Mensual', trimestral: 'Trimestral', semestral: 'Semestral', anual: 'Anual', unico: 'Único (una sola vez)' }
const PASO: Record<string, number> = { mensual: 1, trimestral: 3, semestral: 6, anual: 12, unico: 0 }
const idx = (ym: string) => { const [a, m] = ym.split('-').map(Number); return a * 12 + (m - 1) }
// ¿Corresponde pagar este bono en el periodo (AAAA-MM)?
export function bonoCorresponde(b: any, periodo: string): boolean {
  if (!b || b.activo === false || !/^\d{4}-\d{2}$/.test(periodo)) return false
  const d = String(b.desde || '').substring(0, 7); if (!/^\d{4}-\d{2}$/.test(d)) return false
  if (periodo < d) return false
  const h = String(b.hasta || '').substring(0, 7); if (h && /^\d{4}-\d{2}$/.test(h) && periodo > h) return false
  const paso = PASO[b.periodicidad]; if (paso === undefined || !(Number(b.monto) > 0)) return false
  const n = idx(periodo) - idx(d)
  return paso === 0 ? n === 0 : n % paso === 0
}
export const META_TIPOS: Record<string, string> = { ninguna: 'Sin condición (se paga siempre)', ventas_cant: 'Meta de n.º de ventas', ventas_monto: 'Meta de monto vendido (S/)', manual: 'Meta manual (% que registra RR.HH.)', objetivos: 'Objetivos del colaborador (promedio ponderado)' }
const ESCALA_BASE = [{ desde: 100, pct: 100 }]
// Meses (AAAA-MM) que mide la meta: desde (periodicidad) meses hacia atrás hasta el mes de pago
export function ventanaMeses(periodo: string, periodicidad: string): string[] {
  const n = Math.max(1, PASO[periodicidad] || 1); const [a, m] = periodo.split('-').map(Number); const out: string[] = []
  for (let k = n - 1; k >= 0; k--) { const t = a * 12 + (m - 1) - k; out.push(`${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`) }
  return out
}
// % de cumplimiento (null = aún no se puede medir, p. ej. falta registrar el resultado manual)
export function cumplimiento(b: any, periodo: string, ctx: { ventas?: any[]; resultados?: any[]; objetivos?: any[] } = {}): number | null {
  const t = b.meta_tipo || 'ninguna'; if (t === 'ninguna') return 100
  if (t === 'objetivos') return cumplimientoObjetivos(ctx.objetivos || [], b.empleado_id, ventanaMeses(periodo, b.periodicidad))
  if (t === 'manual') { const r = (ctx.resultados || []).find(x => x.bono_id === b.id && x.periodo === periodo); return r ? Number(r.logro) : null }
  const meta = Number(b.meta_valor); if (!(meta > 0)) return null
  const meses = ventanaMeses(periodo, b.periodicidad)
  const vs = (ctx.ventas || []).filter(v => !v.anulada && v.vendedor_id === b.empleado_id && meses.includes(String(v.fecha_minuta).substring(0, 7)))
  const real = t === 'ventas_cant' ? vs.length : vs.reduce((s, v) => s + Number(v.precio_minuta || 0), 0)
  return Math.round(real / meta * 10000) / 100
}
// % del bono que se paga según la escala (por defecto: 100 % de la meta = 100 % del bono)
export function pctPago(escalas: any, cump: number): number {
  const esc = (Array.isArray(escalas) && escalas.length ? escalas : ESCALA_BASE).map((e: any) => ({ desde: Number(e.desde), pct: Number(e.pct) })).filter(e => isFinite(e.desde) && isFinite(e.pct)).sort((x, y) => y.desde - x.desde)
  const t = esc.find(e => cump >= e.desde); return t ? Math.max(0, t.pct) : 0
}
// Ajustes de planilla que genera un bono programado (conserva los ya existentes para no pisar cambios manuales)
export function ajustesDeBonos(bonos: any[], empleadoId: string, periodo: string, existentes: any[], ctx: { ventas?: any[]; resultados?: any[]; objetivos?: any[] } = {}): any[] {
  const ya = new Set((existentes || []).map((x: any) => x.bono_id).filter(Boolean)); const out: any[] = []
  for (const b of bonos || []) {
    if (b.empleado_id !== empleadoId || ya.has(b.id) || !bonoCorresponde(b, periodo)) continue
    const c = cumplimiento(b, periodo, ctx); if (c === null) continue
    const pct = pctPago(b.escalas, c); if (!(pct > 0)) continue
    const monto = Math.round(Number(b.monto) * pct) / 100; const meta = (b.meta_tipo || 'ninguna') !== 'ninguna'
    out.push({ concepto: 'Bono ' + String(b.concepto).trim() + (meta ? ` (meta ${c}%${pct < 100 ? ', paga ' + pct + '%' : ''})` : ''), monto, tipo: 'ingreso', afecto: b.afecto !== false, bono_id: b.id, origen: 'bono_programado' })
  }
  return out
}
// Tipo de remuneración: el definido o, si no, comercial para quien tiene puesto comercial
export const tipoRemuneracion = (e: any): 'fijo' | 'comercial' => e?.tipo_remuneracion === 'fijo' || e?.tipo_remuneracion === 'comercial' ? e.tipo_remuneracion : (e?.puesto_comercial ? 'comercial' : 'fijo')
