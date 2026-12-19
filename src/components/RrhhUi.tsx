'use client'
import React from 'react'
export const api = async (r: string, method = 'GET', body?: any, qs = '') => {
  const res = await fetch('/api/rrhh/' + r + qs, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
  const d = await res.json().catch(() => ({})); if (!res.ok) throw new Error(d.error || 'Error'); return d
}
import { textoConFechas } from '@/lib/fecha'
import { dinero, setMoneda, M } from '@/lib/moneda'
export const S = (n: any) => dinero(n)
// Carga la moneda de la empresa; al terminar fuerza el redibujado (usar en el layout)
export function useMoneda(): number { const [v, setV] = React.useState(0); React.useEffect(() => { fetch('/api/moneda').then(r => r.json()).then(d => { setMoneda(d.moneda); setV(1) }).catch(() => {}) }, []); return v }
export const hoy = () => new Date().toISOString().substring(0, 10)
export const mesActual = () => hoy().substring(0, 7)
// Exporta a Excel (.xlsx) con encabezado azul/blanco: se abre ordenado en columnas en cualquier Excel (el CSV se abría en una sola columna).
export async function csv(nombre: string, filas: any[][]) {
  const m: any = await import('write-excel-file/browser'); const w = m.default || m
  const n = filas[0]?.length || 1, ancho = Array.from({ length: n }, (_, j) => Math.min(48, Math.max(11, ...filas.slice(0, 200).map(f => String(f[j] ?? '').length + 2))))
  const celda = (x: any, i: number, j: number): any => i === 0
    ? { type: String, value: String(x ?? ''), fontWeight: 'bold', textColor: '#FFFFFF', backgroundColor: '#1F3A8A', align: 'center', alignVertical: 'center', wrap: true, borderColor: '#1F3A8A' }
    : typeof x === 'number' && isFinite(x) ? { type: Number, value: x, textColor: '#1F2937', backgroundColor: i % 2 ? '#FFFFFF' : '#EEF3FC', borderColor: '#C9D3EA', align: 'right', format: Number.isInteger(x) && Math.abs(x) < 1e6 ? '0' : '#,##0.00' }
    : { type: String, value: textoConFechas(String(x ?? '')), textColor: '#1F2937', backgroundColor: i % 2 ? '#FFFFFF' : '#EEF3FC', borderColor: '#C9D3EA' }
  await w(filas.map((f, i) => f.map((x, j) => celda(x, i, j))), { columns: ancho.map(wd => ({ width: wd })), stickyRowsCount: 1 }).toFile(nombre.replace(/\.csv$/i, '') + '.xlsx')
}
export const Pagina = ({ titulo, sub, acciones, children }: any) => (
  <div style={{ padding: 22, maxWidth: 1250, margin: '0 auto' }}>
    <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
      <div><div style={{ fontSize: 20, fontWeight: 800 }}>{titulo}</div>{sub && <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 3 }}>{sub}</div>}</div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{acciones}</div>
    </div>{children}
  </div>
)
export const Aviso = () => <div className="info-box no-print" style={{ fontSize: 11, marginBottom: 14 }}>⚖️ Los cálculos y modelos de documentos son una ayuda de gestión basada en la normativa peruana vigente (parámetros editables en Configuración RR.HH.). Deben ser revisados por el contador o asesor legal de la empresa antes de pagar, declarar (PLAME/T-Registro) o firmar.</div>
export const Campo = ({ l, children }: any) => <div className="field"><label>{typeof l === 'string' ? M(l) : l}</label>{children}</div>
export const Tabla = ({ cols, filas, vacio = 'Sin registros' }: { cols: string[]; filas: any[][]; vacio?: string }) => (
  <div style={{ overflowX: 'auto' }}><table className="tabla-resp" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
    <thead><tr>{cols.map((c, i) => <th key={i} style={{ textAlign: 'left', padding: '8px 10px', borderBottom: '2px solid var(--border)', color: 'var(--text-3)', fontSize: 10, textTransform: 'uppercase', letterSpacing: .5, whiteSpace: 'nowrap' }}>{c}</th>)}</tr></thead>
    <tbody>{filas.length === 0 ? <tr><td colSpan={cols.length} style={{ padding: 20, textAlign: 'center', color: 'var(--text-3)' }}>{vacio}</td></tr> : filas.map((f, i) => <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>{f.map((x, j) => <td key={j} data-label={cols[j] || ''} style={{ padding: '8px 10px', verticalAlign: 'top' }}>{typeof x === 'string' ? textoConFechas(x) : x}</td>)}</tr>)}</tbody>
  </table></div>
)
// Tarjeta informativa; con `href` u `onClick` funciona como botón hacia el detalle
export const Kpi = ({ l, v, c, href, onClick }: any) => { const st = c ? ({ '--kc': c } as any) : undefined; const cont = <><div className="kpi-l">{l}</div><div className="kpi-v">{v}</div>{(href || onClick) && <span className="kpi-go">Ver detalle →</span>}</>
  if (href) return <a className="kpi kpi-btn" href={href} style={st}>{cont}</a>
  if (onClick) return <div className="kpi kpi-btn" role="button" tabIndex={0} onClick={onClick} onKeyDown={e => { if (e.key === 'Enter') onClick() }} style={st}>{cont}</div>
  return <div className="kpi" style={st}>{cont}</div> }
export const nom = (e: any) => e ? `${e.apellidos}, ${e.nombres}` : '—'
export const nomC: (e: any) => string = (e: any) => e ? [e.nombres, e.apellidos].filter(Boolean).join(' ') : '—'   // Nombres Apellidos (módulo Comisiones)
