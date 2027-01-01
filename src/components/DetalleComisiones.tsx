'use client'
import { useMemo, useState } from 'react'
import { S } from '@/components/RrhhUi'
import { dmy, nombreCompleto, columnasDetalle, COLUMNAS_DETALLE, IC, COLS_MONEDA, COLS_FECHA, COLS_VENTA, filasDetalle, filasDePago, finDeMes, pagoCercano } from '@/lib/comisiones-detalle'
import { hojaDetalle } from '@/lib/comisiones-xlsx'
// Anchos fijos por columna: las filas mantienen siempre la misma altura; el texto largo se recorta a 2 líneas (el texto completo aparece al pasar el mouse y en el Excel).
const ANCHO: Record<number, number> = { [IC.num]: 64, [IC.fecha]: 96, [IC.mes]: 90, [IC.anio]: 56, [IC.proyecto]: 150, [IC.tipo]: 120, [IC.cliente]: 170, [IC.persona]: 190, [IC.minuta]: 110, [IC.sinIgv]: 120, [IC.inicial]: 110, [IC.pctIni]: 70, [IC.total]: 110, [IC.siMin]: 84, [IC.montoMin]: 116, [IC.fechaMin]: 128, [IC.siDes]: 98, [IC.montoDes]: 116, [IC.fechaDes]: 128, [IC.bono]: 100, [IC.motivo]: 260, [IC.coment]: 320 }
const CLAMP: any = { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', whiteSpace: 'normal', lineHeight: '1.3em', maxHeight: '2.6em' }
const hoy = () => new Date(new Date().getTime() - 5 * 3600e3).toISOString().substring(0, 10)   // hora de Lima
type Vista = '15' | 'fin' | 'pend' | 'minuta' | 'todo'
// Cuadro de comisiones por venta. Por defecto muestra los pagos de la fecha de pago más cercana (15 o fin de mes).
export default function DetalleComisiones({ vs, tr, proy, emps, mes, setMes, igv, acciones, modo }: { modo?: string; puedeEnviar?: boolean; acciones?: { editar: (id: string) => void; anular?: (id: string) => void }; vs: any[]; tr: any[]; proy: any[]; emps: any[]; mes: string; setMes: (m: string) => void; igv: number }) {
  const cerca = useMemo(() => pagoCercano(hoy()), [])
  const [vista, setVista] = useState<Vista>(cerca.fecha.endsWith('-15') ? '15' : 'fin'); const [mesPago, setMesPago] = useState(cerca.mes)
  const nombres: Record<string, string> = {}; emps.forEach(e => nombres[e.id] = nombreCompleto(e))
  const puestos: Record<string, string> = {}; emps.forEach(e => puestos[e.id] = e.puesto_comercial || 'asesor')
  const todas = useMemo(() => filasDetalle(vs, tr, proy, nombres, igv, puestos, vs, modo), [vs, tr, proy, emps, igv, modo])   // eslint-disable-line react-hooks/exhaustive-deps
  const f15 = mesPago + '-15', fFin = finDeMes(mesPago)
  const fechaVista = vista === '15' ? f15 : vista === 'fin' ? fFin : ''
  let filas = todas, aPagar = 0
  if (vista === '15' || vista === 'fin' || vista === 'pend') { const r = filasDePago(todas, vista === 'pend' ? 'pendiente' : fechaVista); filas = r.map(x => x.fila); aPagar = Math.round(r.reduce((s, x) => s + x.aPagar, 0) * 100) / 100 }
  else if (vista === 'minuta') filas = todas.filter(f => f.fecha_minuta.startsWith(mes))
  const n15 = filasDePago(todas, f15).length, nFin = filasDePago(todas, fFin).length, nPend = filasDePago(todas, 'pendiente').length
  const suma = (i: number) => filas.reduce((s, f) => s + Number(f.valores[i] || 0), 0)
  const sumaVentas = (i: number) => filas.filter(f => f.propia).reduce((s, f) => s + Number(f.valores[i] || 0), 0)
  const titulo = vista === 'pend' ? 'Pagos pendientes (sin fecha)' : vista === 'todo' ? 'Todas las ventas' : vista === 'minuta' ? 'Minutas de ' + mes : 'Pagos del ' + dmy(fechaVista)
  const fmt = (x: any, i: number) => COLS_MONEDA.includes(i) ? S(x) : i === IC.pctIni ? x + ' %' : dmy(x)
  const descargar = async () => {
    const m: any = await import('write-excel-file/browser'); const w = m.default || m, h = hojaDetalle(filas, titulo, vista === 'todo' || vista === 'minuta' ? undefined : aPagar, modo)
    await w(h.data, h.opciones).toFile('detalle_comisiones_' + (vista === '15' || vista === 'fin' ? fechaVista : vista === 'pend' ? 'pendientes' : vista === 'minuta' ? mes : 'todas') + '.xlsx')
  }
  const btn = (v: Vista, txt: string, n?: number) => <button key={v} className={'btn ' + (vista === v ? 'btn-primary' : 'btn-sec')} onClick={() => setVista(v)}>{txt}{n !== undefined ? ' (' + n + ')' : ''}</button>
  const celda = (f: any, x: any, i: number) => {
    const largo = i === IC.motivo || i === IC.coment || i === IC.cliente || i === IC.persona || i === IC.proyecto
    const alin: any = COLS_MONEDA.includes(i) || i === IC.pctIni ? 'right' : [IC.num, IC.anio, IC.siMin, IC.siDes, IC.mes, IC.fecha, IC.fechaMin, IC.fechaDes].includes(i as any) ? 'center' : 'left'
    const txt = String(fmt(x, i) ?? '')
    return <td key={i} title={txt.length > 18 ? txt : undefined} style={{ padding: '6px 8px', verticalAlign: 'middle', textAlign: alin, fontSize: 12, borderTop: '1px solid var(--border)', ...(largo ? {} : { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }), ...(i === IC.total ? { fontWeight: 700 } : {}) }}>{largo ? <div style={CLAMP}>{txt}</div> : txt}</td>
  }
  return <div className="card" style={{ marginTop: 14 }}>
    <div className="card-title">Detalle de comisiones por venta</div>
    <div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 8 }}>Cada fila es lo que cobra una persona por una minuta (primero supervisores y jefes, luego asesores). Se abre en la fecha de pago más cercana. Minuta del 1 al 15 → se paga a fin de mes; del 16 al fin de mes → el 15 del mes siguiente. Exclusivo: 70 % a la firma y 30 % al desembolso · Multiproducto con inicial completa: 100 % a la firma.</div>
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 8 }}>
      <input type="month" value={vista === 'minuta' ? mes : mesPago} onChange={e => vista === 'minuta' ? setMes(e.target.value) : setMesPago(e.target.value)} disabled={vista === 'todo' || vista === 'pend'} />
      {btn('15', '💰 Pagos del 15', n15)}{btn('fin', '💰 Pagos de fin de mes', nFin)}{btn('pend', '⏳ Pendientes sin fecha', nPend)}{btn('minuta', 'Minutas del mes')}{btn('todo', 'Todas las ventas')}
      <button className="btn btn-primary" disabled={!filas.length} onClick={descargar}>⬇ Excel</button>
    </div>
    <div className="info-box" style={{ marginBottom: 8, fontSize: 13 }}><b>{titulo}</b> · {filas.length} fila(s){(vista === '15' || vista === 'fin' || vista === 'pend') ? <> · <b>Total a pagar: {S(aPagar)}</b></> : null}</div>
    <div style={{ overflowX: 'auto', border: '1px solid var(--border)', borderRadius: 8 }}>
      <table style={{ tableLayout: 'fixed', borderCollapse: 'collapse', width: Object.values(ANCHO).reduce((a, b) => a + b, 0) + (acciones ? 130 : 0) }}>
        <colgroup>{COLUMNAS_DETALLE.map((_, i) => <col key={i} style={{ width: ANCHO[i] }} />)}{acciones && <col style={{ width: 130 }} />}</colgroup>
        <thead><tr style={{ background: 'var(--card-2, rgba(255,255,255,.04))' }}>{columnasDetalle(modo).map((c, i) => <th key={i} style={{ padding: '8px', fontSize: 11, textAlign: 'center', verticalAlign: 'middle', lineHeight: '1.25em', height: 44 }}>{c}</th>)}{acciones && <th />}</tr></thead>
        <tbody>
          {filas.map((f, k) => <tr key={k} style={{ height: 46, background: k % 2 ? 'rgba(255,255,255,.025)' : undefined }}>{f.valores.map((x, i) => celda(f, x, i))}{acciones && <td style={{ borderTop: '1px solid var(--border)', padding: '4px 8px' }}>{f.propia ? <span style={{ display: 'flex', gap: 6 }}><button className="btn btn-sec" onClick={() => acciones.editar(f.venta_id)}>Editar</button>{acciones.anular && <button className="btn btn-sec" onClick={() => acciones.anular!(f.venta_id)}>Anular</button>}</span> : null}</td>}</tr>)}
          {!filas.length && <tr><td colSpan={COLUMNAS_DETALLE.length + (acciones ? 1 : 0)} style={{ textAlign: 'center', padding: 18, color: 'var(--text-3)' }}>No hay pagos para esta fecha. Pruebe la otra fecha de pago, «Pendientes» o «Todas las ventas».</td></tr>}
          {filas.length > 0 && <tr style={{ fontWeight: 700, background: 'rgba(232,160,32,.12)' }}>{COLUMNAS_DETALLE.map((_, i) => <td key={i} style={{ padding: '8px', fontSize: 12, textAlign: COLS_MONEDA.includes(i) ? 'right' : 'left', borderTop: '2px solid var(--border)' }}>{i === 0 ? 'TOTAL' : COLS_MONEDA.includes(i) ? S(COLS_VENTA.includes(i) ? sumaVentas(i) : suma(i)) : ''}</td>)}{acciones && <td />}</tr>}
        </tbody>
      </table>
    </div>
  </div>
}
