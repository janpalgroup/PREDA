// Reporte horizontal de comisiones: una fila por venta y beneficiario (puesto, %, minuta, inicial, comisión total, tramos y bonos).
import { aVista, textoConFechas } from '@/lib/fecha'
import { TIPOS_CREDITO, desembolsoEstimado } from '@/lib/comisiones'
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
export type FilaReporte = {
  beneficiario_id: string; persona: string; puesto: string; pct: number | null
  venta_id: string; fecha_minuta: string; proyecto: string; cliente: string; unidad: string; credito: string
  precio: number; inicial_monto: number; inicial_pct: number | null
  comision_total: number
  firma_monto: number; firma_fecha: string; firma_estado: string
  desembolso_monto: number; desembolso_fecha: string; desembolso_estado: string
  bonos: number; bonos_concepto: string
  total_mes: number
}
const PUESTO: Record<string, string> = { asesor: 'Asesor', supervisor: 'Supervisor', jefe: 'Jefe de ventas', gerente: 'Gerente', vendedor: 'Asesor' }
export function filasReporte(tramos: any[], ventas: any[], proyectos: any[], mes: string, personaId?: string): FilaReporte[] {
  const vm: Record<string, any> = {}; ventas.forEach(v => vm[v.id] = v)
  const pm: Record<string, any> = {}; proyectos.forEach(p => pm[p.id] = p)
  const grupos: Record<string, any[]> = {}
  for (const t of tramos) { if (!vm[t.venta_id] || (personaId && t.beneficiario_id !== personaId)) continue; (grupos[t.venta_id + '|' + t.beneficiario_id] ||= []).push(t) }
  const out: FilaReporte[] = []
  for (const g of Object.values(grupos)) {
    const v = vm[g[0].venta_id]
    const enMes = g.some(t => t.fecha_pago && String(t.fecha_pago).startsWith(mes)) || String(v.fecha_minuta).startsWith(mes)
    if (!enMes) continue
    const firma = g.find(t => t.tramo === 'firma'), des = g.find(t => t.tramo === 'desembolso'), bonos = g.filter(t => t.tramo === 'bono')
    const base = firma || des
    const est = (t: any) => t ? (t.pagado ? 'En planilla ' + t.periodo_planilla : t.fecha_pago ? 'Por pagar' : (t.pendiente || 'Pendiente')) : ''
    const precio = Number(v.precio_minuta || 0), ini = Number(v.inicial_monto || 0)
    const rol = String(base?.rol || g[0].rol || '').replace(/ \(sobre.*\)/, '')
    out.push({
      beneficiario_id: g[0].beneficiario_id, persona: g[0].beneficiario || '—',
      puesto: PUESTO[rol] || rol.charAt(0).toUpperCase() + rol.slice(1), pct: base?.pct ?? null,
      venta_id: v.id, fecha_minuta: String(v.fecha_minuta).substring(0, 10), proyecto: pm[v.proyecto_id]?.nombre || '—', cliente: v.cliente || '', unidad: v.unidad || '',
      credito: (TIPOS_CREDITO[v.tipo_credito || 'tradicional'] || 'Tradicional') + (v.tipo_credito && v.tipo_credito !== 'tradicional' && v.plazo_meses ? ' · ' + v.plazo_meses + (v.tipo_credito === 'directo' ? ' cuotas' : ' meses') : ''),
      precio, inicial_monto: ini, inicial_pct: precio > 0 && ini > 0 ? r2(ini / precio * 100) : null,
      comision_total: base?.total ?? r2((firma?.monto || 0) + (des?.monto || 0)),
      firma_monto: firma?.monto || 0, firma_fecha: firma?.fecha_pago || '', firma_estado: est(firma),
      desembolso_monto: des?.monto || 0, desembolso_fecha: des?.fecha_pago || (desembolsoEstimado(v) ? 'est. ' + desembolsoEstimado(v) : ''), desembolso_estado: est(des),
      bonos: r2(bonos.reduce((s, t) => s + t.monto, 0)), bonos_concepto: bonos.map(t => `${String(t.concepto).replace(/^(Bono|Premio): /, '')} (S/ ${t.monto.toFixed(2)})`).join(' + '),
      total_mes: r2(g.filter(t => t.fecha_pago && String(t.fecha_pago).startsWith(mes)).reduce((s, t) => s + t.monto, 0)),
    })
  }
  return out.sort((a, b) => a.persona.localeCompare(b.persona) || a.fecha_minuta.localeCompare(b.fecha_minuta))
}
export const COLUMNAS_REPORTE = ['Persona', 'Puesto', '% comisión', 'Fecha minuta', 'Proyecto', 'Cliente', 'Unidad', 'Tipo de crédito', 'Precio de venta', 'Inicial pagada (S/)', 'Inicial (%)', 'Comisión total de la venta', 'Pago a la firma (S/)', 'Fecha / estado firma', 'Pago al desembolso (S/)', 'Fecha / estado desembolso', 'Bonos (S/)', 'Concepto de bonos', 'Total a pagar en el mes (S/)']
export const filaComoArray = (f: FilaReporte): (string | number)[] => [f.persona, f.puesto, f.pct ?? '', aVista(f.fecha_minuta), f.proyecto, f.cliente, f.unidad, f.credito, f.precio, f.inicial_monto || '', f.inicial_pct ?? '', f.comision_total, f.firma_monto, textoConFechas([f.firma_fecha, f.firma_estado].filter(Boolean).join(' · ')), f.desembolso_monto, textoConFechas([f.desembolso_fecha, f.desembolso_estado].filter(Boolean).join(' · ')), f.bonos, f.bonos_concepto, f.total_mes]
const esc = (t: any) => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string))
const m2 = (n: number) => 'S/ ' + Number(n || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
// Tabla HTML para el correo (por persona)
export function htmlReporte(filas: FilaReporte[], mes: string) {
  const total = r2(filas.reduce((s, f) => s + f.total_mes, 0))
  const th = (t: string) => `<th style="border:1px solid #d5d9e3;padding:4px 6px;background:#eef1f8;font-size:11px;text-align:left">${esc(t)}</th>`, td = (t: any, r = false) => `<td style="border:1px solid #d5d9e3;padding:4px 6px;font-size:11px;${r ? 'text-align:right' : ''}">${esc(t)}</td>`
  return `<div style="font-family:Arial,sans-serif"><table style="border-collapse:collapse"><tr>${COLUMNAS_REPORTE.map(th).join('')}</tr>${filas.map(f => '<tr>' + filaComoArray(f).map((x, i) => td(typeof x === 'number' ? m2(x).replace('S/ ', i === 2 || i === 10 ? '' : 'S/ ') : x, typeof x === 'number')).join('') + '</tr>').join('')}</table><p style="font-size:13px"><b>Total a pagar en ${esc(mes)}: ${m2(total)}</b></p></div>`
}
// Resumen en texto para WhatsApp
export function textoReporte(filas: FilaReporte[], mes: string, nombre: string) {
  const total = r2(filas.reduce((s, f) => s + f.total_mes, 0))
  const l = filas.map(f => `• ${aVista(f.fecha_minuta)} ${f.proyecto} ${f.unidad || f.cliente} (${f.credito}) — ${f.pct ?? ''}% · Comisión ${m2(f.comision_total)} · Firma ${m2(f.firma_monto)} · Desembolso ${m2(f.desembolso_monto)}${f.bonos ? ' · Bonos ' + m2(f.bonos) + (f.bonos_concepto ? ' [' + f.bonos_concepto + ']' : '') : ''} → Mes: ${m2(f.total_mes)}`)
  return `Hola ${nombre}, su reporte de comisiones ${mes}:\n${l.join('\n')}\n\nTOTAL A PAGAR ${mes}: ${m2(total)}`
}
