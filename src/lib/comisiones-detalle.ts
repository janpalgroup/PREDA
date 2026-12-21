// Cuadro de comisiones por venta (una fila por minuta, con lo que cobra quien la realiza): para enviar al gerente.
import { TIPOS_CREDITO, desembolsoEstimado } from '@/lib/comisiones'
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
export const COLUMNAS_DETALLE = ['N° operación', 'Fecha de minuta', 'Mes', 'Año', 'Proyecto', 'Tipo de crédito', 'Cliente', 'Asesor / Supervisor', 'Monto de minuta', 'Monto de minuta sin IGV', 'Monto de inicial', '% de inicial', 'Comisión total', 'Comisión minuta (Sí/No)', 'Monto comisión de minuta', 'Fecha de pago comisión de minuta', 'Comisión desembolso (Sí/No)', 'Monto comisión de desembolso', 'Fecha de pago comisión desembolso', 'Bono por minuta', 'Motivo del bono', 'Comentarios']
// Posición de cada columna (para no depender de números sueltos)
// Títulos según el modo de pago: en «pago total» (automotriz) hay una sola comisión por venta
export const columnasDetalle = (modo?: string): string[] => modo === 'certificado' ? COLUMNAS_DETALLE.map((c, i) => i === IC.tipo ? 'Plan' : i === IC.siMin ? 'Comisión 1.ª parte (Sí/No)' : i === IC.montoMin ? 'Monto 1.ª parte' : i === IC.fechaMin ? 'Fecha de pago 1.ª parte' : i === IC.siDes ? 'Comisión 2.ª parte (Sí/No)' : i === IC.montoDes ? 'Monto 2.ª parte' : i === IC.fechaDes ? 'Fecha de pago 2.ª parte' : i === IC.minuta ? 'Valor del certificado' : c) : modo === 'pago_total' ? COLUMNAS_DETALLE.map((c, i) => i === IC.tipo ? 'Modalidad' : i === IC.siMin ? 'Comisión por venta (Sí/No)' : i === IC.montoMin ? 'Monto comisión por venta' : i === IC.fechaMin ? 'Fecha de pago comisión (venta pagada al 100 %)' : i === IC.siDes ? 'Comisión adicional (Sí/No)' : i === IC.montoDes ? 'Monto adicional' : i === IC.fechaDes ? 'Fecha de pago adicional' : c) : COLUMNAS_DETALLE
export const IC = { num: 0, fecha: 1, mes: 2, anio: 3, proyecto: 4, tipo: 5, cliente: 6, persona: 7, minuta: 8, sinIgv: 9, inicial: 10, pctIni: 11, total: 12, siMin: 13, montoMin: 14, fechaMin: 15, siDes: 16, montoDes: 17, fechaDes: 18, bono: 19, motivo: 20, coment: 21 } as const
export const COLS_MONEDA: number[] = [IC.minuta, IC.sinIgv, IC.inicial, IC.total, IC.montoMin, IC.montoDes, IC.bono]
export const COLS_FECHA: number[] = [IC.fecha, IC.fechaMin, IC.fechaDes]
export const COLS_VENTA: number[] = [IC.minuta, IC.sinIgv, IC.inicial]   // montos de la venta: no se repiten en filas de supervisión
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
export type PagoFila = { tramo: string; fecha: string; monto: number; pagado: boolean }
export type FilaDetalle = { venta_id: string; fecha_minuta: string; propia: boolean; valores: (string | number)[]; pagos: PagoFila[] }
// Una fila por (venta, quien cobra): la del asesor/supervisor que vendió y, cuando vendió un asesor, otra fila idéntica con la comisión automática de su supervisor o jefe (con el origen en Observaciones).
// Orden: primero supervisores/jefes (sus ventas propias y luego las comisiones que les corresponden por ventas de sus asesores) y después los asesores, por asesor.
export function filasDetalle(ventas: any[], tramos: any[], proyectos: any[], nombres: Record<string, string>, igvPct = 18, puestos: Record<string, string> = {}, numeracion?: any[], modo?: string): FilaDetalle[] {
  const numero: Record<string, number> = {}; [...(numeracion || ventas).filter(x => !x.anulada)].sort((x, y) => String(x.fecha_minuta).localeCompare(String(y.fecha_minuta)) || String(x.created_at || x.id).localeCompare(String(y.created_at || y.id))).forEach((x, i) => numero[x.id] = i + 1)
  const pm: Record<string, any> = {}; proyectos.forEach(p => pm[p.id] = p)
  const out: { f: FilaDetalle; clave: [number, string, number, string] }[] = []
  for (const v of ventas.filter(x => !x.anulada)) {
    const precio = Number(v.precio_minuta || 0), sinIgv = r2(precio / (1 + igvPct / 100)), ini = Number(v.inicial_monto || 0), firmo = v.firmo_minuta !== false, desemb = !!v.fecha_desembolso
    const beneficiarios = [v.vendedor_id, ...Array.from(new Set(tramos.filter(t => t.venta_id === v.id && t.beneficiario_id !== v.vendedor_id && t.tramo !== 'bono').map((t: any) => t.beneficiario_id)))] as string[]
    for (const ben of beneficiarios) {
      const propia = ben === v.vendedor_id
      const mios = tramos.filter(t => t.venta_id === v.id && t.beneficiario_id === ben)
      const firma = mios.find(t => t.tramo === 'firma'), des = mios.find(t => t.tramo === 'desembolso'), bonos = propia ? mios.filter(t => t.tramo === 'bono') : []
      const montoFirma = firmo ? (firma?.monto || 0) : 0, montoDes = desemb && firmo ? (des?.monto || 0) : 0
      const fDes = des?.fecha_pago || (desemb ? '' : (desembolsoEstimado(v) ? 'est. ' + desembolsoEstimado(v) : 'Pendiente de desembolso'))
      const total = r2((firma?.monto || 0) + (des?.monto || 0)), pctCom = sinIgv > 0 ? r2(total / sinIgv * 100) : 0
      const obs = propia ? (v.comentarios || '') : `Comisión de ${mios[0]?.rol || 'supervisión'} (${pctCom} % del valor sin IGV) por la venta de ${nombres[v.vendedor_id] || '—'}` + (v.comentarios ? ' · ' + v.comentarios : '')
      const fm = String(v.fecha_minuta).substring(0, 10), mesN = Number(fm.substring(5, 7))
      const hayMin = firmo && (firma?.monto || 0) > 0, hayDes = firmo && (des?.monto || 0) > 0
      const bonoTxt = bonos.map(t => String(t.concepto).replace(/^(Bono|Premio): /, '') + ' (S/ ' + Number(t.monto).toFixed(2) + ')').join(' + ')
      const valores = [
        numero[v.id] || '', fm, MESES[mesN - 1] || '', Number(fm.substring(0, 4)) || '', pm[v.proyecto_id]?.nombre || '—', modo === 'certificado' ? (v.unidad || '—') : modo === 'pago_total' ? '—' : (TIPOS_CREDITO[v.tipo_credito || 'tradicional'] || 'Tradicional'), v.cliente || '', nombres[ben] || '—',
        precio, sinIgv, ini || 0, precio > 0 && ini > 0 ? r2(ini / precio * 100) : 0, total,
        hayMin ? 'Sí' : 'No', montoFirma, !hayMin ? (modo === 'pago_total' ? 'Pendiente: sin comisión' : firmo ? '—' : 'Pendiente: minuta sin firmar') : (firma?.fecha_pago || firma?.pendiente || 'Pendiente'),
        hayDes ? 'Sí' : 'No', montoDes, !hayDes ? '—' : (des?.fecha_pago || des?.pendiente || fDes),
        r2(bonos.reduce((x, t) => x + t.monto, 0)), bonoTxt, obs]
      const pagos: PagoFila[] = mios.filter(t => (t.monto || 0) > 0 && (t.tramo !== 'bono' || propia)).map(t => ({ tramo: t.tramo, fecha: t.fecha_pago || '', monto: t.monto, pagado: !!t.pagado }))
      const fecha = String(v.fecha_minuta).substring(0, 10), jefatura = !!puestos[ben] && puestos[ben] !== 'asesor'
      out.push({ f: { venta_id: v.id, fecha_minuta: fecha, propia, valores, pagos }, clave: [jefatura ? 0 : 1, (nombres[ben] || '').toLowerCase(), propia ? 0 : 1, fecha] })
    }
  }
  return out.sort((a, b) => a.clave[0] - b.clave[0] || a.clave[1].localeCompare(b.clave[1]) || a.clave[2] - b.clave[2] || a.clave[3].localeCompare(b.clave[3])).map(x => x.f)
}

// ---- Pagos por fecha de pago (día 15 y fin de mes) ----
export const finDeMes = (mes: string) => { const [y, m] = mes.split('-').map(Number); return mes + '-' + String(new Date(y, m, 0).getDate()).padStart(2, '0') }
// Fecha de pago más próxima a hoy: hasta el 15 → el 15; después → fin de mes.
export function pagoCercano(hoy: string): { mes: string; fecha: string } {
  const mes = hoy.substring(0, 7), dia = Number(hoy.substring(8, 10))
  return { mes, fecha: dia <= 15 ? mes + '-15' : finDeMes(mes) }
}
// Filas que tienen algún pago en esa fecha ('pendiente' = pagos aún sin fecha y sin pagar). Devuelve también cuánto se paga ESA fecha.
export function filasDePago(filas: FilaDetalle[], fecha: string): { fila: FilaDetalle; aPagar: number }[] {
  const out: { fila: FilaDetalle; aPagar: number }[] = []
  for (const f of filas) {
    const ps = f.pagos.filter(p => fecha === 'pendiente' ? (!p.fecha && !p.pagado) : p.fecha === fecha)
    if (ps.length) out.push({ fila: f, aPagar: r2(ps.reduce((s, p) => s + p.monto, 0)) })
  }
  return out
}

// Presentación: fechas dd/mm/aaaa y nombres «Nombres Apellidos»
export const dmy = (s: any) => String(s ?? '').replace(/(\d{4})-(\d{2})-(\d{2})/g, '$3/$2/$1')
export const nombreCompleto = (e: any) => [e?.nombres, e?.apellidos].filter(Boolean).join(' ').trim()
