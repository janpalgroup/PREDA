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
