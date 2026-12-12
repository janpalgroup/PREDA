// Parámetros legales vigentes (editables por empresa en RR.HH. → Configuración). Fuentes verificadas en noviembre de 2026:
// UIT 2026 = S/ 5,500 (D.S. 301-2025-EF) · RMV S/ 1,230 desde 01/10/2026 (D.S. 015-2026-TR; sube a S/ 1,300 en el 1.er semestre de 2027)
// AFP: SBS, devengue octubre 2026 · IR 5.ª categoría: escala y divisores SUNAT · ONP 13% · EsSalud 9% · Asig. familiar 10% de la RMV
export type ParamAfp = { flujo: number; mixta: number }
export type Parametros = {
  anio: number; uit: number; rmv: number; asig_fam_pct: number; onp_pct: number; essalud_pct: number; essalud_eps_pct: number
  afp_aporte_pct: number; afp_prima_pct: number; mra: number; afp: Record<string, ParamAfp>
  he_pct_1: number; he_pct_2: number; bonif_extra_pct: number; bonif_extra_afecta_ir: boolean
  deduccion_uit: number; tramos: [number, number][] // [hasta N UIT (0 = sin tope), tasa %]
  divisores: Record<string, number>
  jornada_horas_dia: number; dias_mes: number; dias_vac_anual: number
  alertas: { contrato: number; prueba: number; pagos: number; vacaciones: number }
}
export const PARAM_DEF: Parametros = {
  anio: 2026, uit: 5500, rmv: 1230, asig_fam_pct: 10, onp_pct: 13, essalud_pct: 9, essalud_eps_pct: 6.75,
  afp_aporte_pct: 10, afp_prima_pct: 1.37, mra: 12732.70,
  afp: { 'AFP Habitat': { flujo: 1.47, mixta: 0 }, 'AFP Integra': { flujo: 1.55, mixta: 0 }, 'Prima AFP': { flujo: 1.60, mixta: 0 }, 'Profuturo AFP': { flujo: 1.69, mixta: 0 } },
  he_pct_1: 25, he_pct_2: 35, bonif_extra_pct: 9, bonif_extra_afecta_ir: true,
  deduccion_uit: 7, tramos: [[5, 8], [20, 14], [35, 17], [45, 20], [0, 30]],
  divisores: { '1': 12, '2': 12, '3': 12, '4': 9, '5': 8, '6': 8, '7': 8, '8': 5, '9': 4, '10': 4, '11': 4 },
  jornada_horas_dia: 8, dias_mes: 30, dias_vac_anual: 30,
  alertas: { contrato: 45, prueba: 15, pagos: 15, vacaciones: 30 },
}
export function mezclarParametros(g: any): Parametros {
  const x: any = { ...PARAM_DEF, ...(g || {}) }
  x.afp = { ...PARAM_DEF.afp, ...((g || {}).afp || {}) }
  x.divisores = { ...PARAM_DEF.divisores, ...((g || {}).divisores || {}) }
  x.alertas = { ...PARAM_DEF.alertas, ...((g || {}).alertas || {}) }
  if (!Array.isArray(x.tramos) || !x.tramos.length) x.tramos = PARAM_DEF.tramos
  return x as Parametros
}
