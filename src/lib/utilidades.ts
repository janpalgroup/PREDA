// Participación en las utilidades (D.Leg. 892): 50 % según días laborados y 50 % según remuneraciones; tope 18 remuneraciones mensuales por trabajador.
export const PORC_ACTIVIDAD: Record<string, number> = { pesqueria: 10, telecomunicaciones: 10, industria: 10, mineria: 8, comercio_restaurantes: 8, otras: 5 }
export const NOMBRE_ACTIVIDAD: Record<string, string> = { pesqueria: 'Pesquería', telecomunicaciones: 'Telecomunicaciones', industria: 'Industria', mineria: 'Minería', comercio_restaurantes: 'Comercio y restaurantes', otras: 'Otras actividades (incl. servicios e inmobiliaria)' }
const MS = 86400000
export const ultimoDiaMes = (ym: string) => { const [a, m] = ym.split('-').map(Number); return `${ym}-${String(new Date(Date.UTC(a, m, 0)).getUTCDate()).padStart(2, '0')}` }
export function diasEnAnio(ingreso: string, cese: string | null | undefined, anio: number): number {
  if (!ingreso) return 0; const ini = Math.max(Date.parse(ingreso), Date.parse(`${anio}-01-01`)), fin = Math.min(cese ? Date.parse(cese) : Infinity, Date.parse(`${anio}-12-31`))
  return fin < ini ? 0 : Math.round((fin - ini) / MS) + 1
}
const r2 = (n: number) => Math.round(n * 100) / 100
export function calcularUtilidades(a: { renta: number; pct: number; trabajadores: { id: string; dias: number; rem: number; sueldoMensual: number }[] }) {
  const pool = r2(a.renta * a.pct / 100), D = a.trabajadores.reduce((s, t) => s + t.dias, 0), R = a.trabajadores.reduce((s, t) => s + t.rem, 0)
  let exc = 0
  const filas = a.trabajadores.map(t => {
    const porDias = D ? pool / 2 * t.dias / D : 0, porRem = R ? pool / 2 * t.rem / R : 0, bruto = porDias + porRem, tope = t.sueldoMensual * 18
    const pagar = tope > 0 && bruto > tope ? tope : bruto; exc += bruto - pagar
    return { id: t.id, dias: t.dias, remuneraciones: r2(t.rem), por_dias: r2(porDias), por_remuneracion: r2(porRem), tope: r2(tope), total: r2(pagar), excede_tope: tope > 0 && bruto > tope }
  })
  return { pool, total_dias: D, total_remuneraciones: r2(R), excedente: r2(exc), pagado: r2(filas.reduce((s, f) => s + f.total, 0)), filas }
}
