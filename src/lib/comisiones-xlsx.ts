// Libro Excel del reporte de comisiones: encabezado azul con letras blancas y datos en oscuro sobre filas alternadas.
import { COLUMNAS_REPORTE, filaComoArray, type FilaReporte } from '@/lib/comisiones-reporte'
const AZUL = '#1F3A8A', BORDE = '#C9D3EA', TEXTO = '#1F2937', ZEBRA = '#EEF3FC', TOTAL = '#FDE9A8'
const MONEDA = new Set([8, 9, 11, 12, 14, 16, 18]), PORC = new Set([2, 10])
export function hojaReporte(filas: FilaReporte[], mes: string) {
  const cab = COLUMNAS_REPORTE.map(c => ({ type: String, value: c, fontWeight: 'bold', textColor: '#FFFFFF', backgroundColor: AZUL, align: 'center', alignVertical: 'center', wrap: true, borderColor: AZUL }))
  const cuerpo = filas.map((f, r) => filaComoArray(f).map((v, i) => {
    const base: any = { textColor: TEXTO, backgroundColor: r % 2 ? ZEBRA : '#FFFFFF', borderColor: BORDE, alignVertical: 'center' }
    if (typeof v === 'number') return { ...base, type: Number, value: v, align: 'right', format: PORC.has(i) ? '0.00"%"' : '"S/ "#,##0.00', fontWeight: i === 18 ? 'bold' : undefined }
    if (v === '' && (MONEDA.has(i) || PORC.has(i))) return { ...base, type: String, value: '—', align: 'center' }
    return { ...base, type: String, value: String(v ?? ''), wrap: i === 17 }
  }))
  const total = filas.reduce((s, f) => s + f.total_mes, 0)
  const pie = COLUMNAS_REPORTE.map((_, i) => i === 0 ? { type: String, value: 'TOTAL ' + mes, fontWeight: 'bold', textColor: TEXTO, backgroundColor: TOTAL, borderColor: BORDE }
    : i === 18 ? { type: Number, value: Math.round(total * 100) / 100, fontWeight: 'bold', textColor: TEXTO, backgroundColor: TOTAL, align: 'right', format: '"S/ "#,##0.00', borderColor: BORDE }
    : { type: String, value: '', backgroundColor: TOTAL, borderColor: BORDE })
  return { data: [cab, ...cuerpo, pie] as any[], opciones: { columns: COLUMNAS_REPORTE.map((_, i) => ({ width: [0, 1, 3, 6].includes(i) ? 18 : i === 17 ? 46 : i === 4 || i === 5 || i === 7 || i === 13 || i === 15 ? 26 : 16 })), stickyRowsCount: 1 } as any }
}

import { dmy, columnasDetalle, COLUMNAS_DETALLE, IC, COLS_MONEDA, COLS_VENTA, type FilaDetalle } from '@/lib/comisiones-detalle'
// Libro Excel del «Detalle de comisiones por venta» (para el gerente): mismo estilo que el reporte, con totales.
export function hojaDetalle(filas: FilaDetalle[], titulo?: string, aPagar?: number, modo?: string) {
  const MON = new Set(COLS_MONEDA), ANCHOS: Record<number, number> = { [IC.num]: 10, [IC.fecha]: 13, [IC.mes]: 12, [IC.anio]: 7, [IC.proyecto]: 24, [IC.tipo]: 18, [IC.cliente]: 28, [IC.persona]: 28, [IC.siMin]: 12, [IC.siDes]: 13, [IC.fechaMin]: 17, [IC.fechaDes]: 17, [IC.motivo]: 42, [IC.coment]: 55 }
  const cab = columnasDetalle(modo).map(c => ({ type: String, value: c, fontWeight: 'bold', textColor: '#FFFFFF', backgroundColor: AZUL, align: 'center', alignVertical: 'center', wrap: true, borderColor: AZUL }))
  const cuerpo = filas.map((f, r) => f.valores.map((v, i) => { const base: any = { textColor: TEXTO, backgroundColor: r % 2 ? ZEBRA : '#FFFFFF', borderColor: BORDE, alignVertical: 'center' }
    if (MON.has(i)) return { ...base, type: Number, value: Number(v) || 0, align: 'right', format: '"S/ "#,##0.00' }
    if (i === IC.pctIni) return { ...base, type: Number, value: Number(v) || 0, align: 'right', format: '0.00"%"' }
    if (i === IC.num || i === IC.anio) return { ...base, type: String, value: String(v ?? ''), align: 'center' }
    return { ...base, type: String, value: dmy(v), wrap: i === IC.motivo || i === IC.coment || i === IC.cliente || i === IC.persona || i === IC.proyecto, align: [IC.siMin, IC.siDes, IC.mes, IC.fecha, IC.fechaMin, IC.fechaDes].includes(i as any) ? 'center' : 'left' } }))
  const sum = (i: number, soloPropias: boolean) => Math.round(filas.filter(f => !soloPropias || f.propia).reduce((s, f) => s + Number(f.valores[i] || 0), 0) * 100) / 100
  const pie = COLUMNAS_DETALLE.map((_, i) => i === 0 ? { type: String, value: 'TOTAL', fontWeight: 'bold', textColor: TEXTO, backgroundColor: TOTAL, borderColor: BORDE }
    : MON.has(i) ? { type: Number, value: sum(i, COLS_VENTA.includes(i)), fontWeight: 'bold', textColor: TEXTO, backgroundColor: TOTAL, align: 'right', format: '"S/ "#,##0.00', borderColor: BORDE } : { type: String, value: '', backgroundColor: TOTAL, borderColor: BORDE })
  const extra: any[] = []
  if (titulo) extra.push(COLUMNAS_DETALLE.map((_, i) => i === 0 ? { type: String, value: dmy(titulo) + (aPagar !== undefined ? ' — TOTAL A PAGAR: S/ ' + aPagar.toFixed(2) : ''), fontWeight: 'bold', textColor: TEXTO, backgroundColor: TOTAL, borderColor: BORDE } : { type: String, value: '', backgroundColor: TOTAL, borderColor: BORDE }))
  return { data: [cab, ...cuerpo, pie, ...extra] as any[], opciones: { columns: COLUMNAS_DETALLE.map((_, i) => ({ width: ANCHOS[i] ?? 17 })), stickyRowsCount: 1, stickyColumnsCount: 0 } }
}
