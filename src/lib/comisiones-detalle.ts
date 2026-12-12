// Cuadro de comisiones por venta (una fila por minuta, con lo que cobra quien la realiza): para enviar al gerente.
import { TIPOS_CREDITO, desembolsoEstimado } from '@/lib/comisiones'
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
export const COLUMNAS_DETALLE = ['Departamento', 'Proyecto', 'Tipo de crédito', 'Cliente', 'Asesor / Supervisor', 'Monto de minuta', 'Monto de minuta sin IGV', 'Monto de inicial', '% de inicial', 'Comisión total', '¿Firmó minuta?', 'Monto comisión minuta', 'Fecha de pago comisión minuta', '¿Desembolsado?', 'Monto comisión desembolso', 'Fecha de pago desembolso', 'Bono por minuta', 'Motivo del bono', 'Comentarios']
export type FilaDetalle = { venta_id: string; fecha_minuta: string; valores: (string | number)[] }
export function filasDetalle(ventas: any[], tramos: any[], proyectos: any[], nombres: Record<string, string>, igvPct = 18): FilaDetalle[] {
  const pm: Record<string, any> = {}; proyectos.forEach(p => pm[p.id] = p)
  return ventas.filter(v => !v.anulada).map(v => {
    const mios = tramos.filter(t => t.venta_id === v.id && t.beneficiario_id === v.vendedor_id)
    const firma = mios.find(t => t.tramo === 'firma'), des = mios.find(t => t.tramo === 'desembolso'), bonos = mios.filter(t => t.tramo === 'bono')
    const precio = Number(v.precio_minuta || 0), ini = Number(v.inicial_monto || 0), firmo = v.firmo_minuta !== false, desemb = !!v.fecha_desembolso
    const montoFirma = firmo ? (firma?.monto || 0) : 0, montoDes = desemb && firmo ? (des?.monto || 0) : 0
    const fDes = des?.fecha_pago || (desemb ? '' : (desembolsoEstimado(v) ? 'est. ' + desembolsoEstimado(v) : 'Pendiente de desembolso'))
    return { venta_id: v.id, fecha_minuta: String(v.fecha_minuta).substring(0, 10), valores: [
      pm[v.proyecto_id]?.departamento || '', pm[v.proyecto_id]?.nombre || '—', TIPOS_CREDITO[v.tipo_credito || 'tradicional'] || 'Tradicional', v.cliente || '', nombres[v.vendedor_id] || '—',
      precio, r2(precio / (1 + igvPct / 100)), ini || 0, precio > 0 && ini > 0 ? r2(ini / precio * 100) : 0, r2((firma?.monto || 0) + (des?.monto || 0)),
      firmo ? 'Sí' : 'No', montoFirma, firmo ? (firma?.fecha_pago || firma?.pendiente || 'Pendiente') : 'Pendiente: minuta sin firmar',
      desemb ? 'Sí' : 'No', montoDes, desemb && firmo ? (des?.fecha_pago || 'Pendiente') : fDes,
      r2(bonos.reduce((s, t) => s + t.monto, 0)), bonos.map(t => String(t.concepto).replace(/^Bono: /, '') + ' (S/ ' + Number(t.monto).toFixed(2) + ')').join(' + '), v.comentarios || ''] }
  }).sort((a, b) => a.fecha_minuta.localeCompare(b.fecha_minuta))
}
