'use client'
import { useEffect, useState } from 'react'
import { Tabla, S, nomC as nom, csv } from '@/components/RrhhUi'
import { aVista } from '@/lib/fecha'
// Cuánto gana cada trabajador por comisiones y de dónde sale cada monto (venta, rol, %, base, fecha y estado de pago), más los bonos programados de RR.HH.
export default function DetalleTrabajador({ tr, vs, proy, emps, mes, setMes }: { tr: any[]; vs: any[]; proy: any[]; emps: any[]; mes: string; setMes: (m: string) => void }) {
  const [modo, setModo] = useState<'pago' | 'todo'>('pago'); const todo = modo === 'todo'; const [ctl, setCtl] = useState<any[] | null>(null)
  useEffect(() => { if (todo) { setCtl(null); return } fetch('/api/rrhh/control?periodo=' + mes).then(r => r.ok ? r.json() : null).then(d => setCtl(d?.filas || null)).catch(() => setCtl(null)) }, [mes, todo])
  const en: Record<string, any> = {}; emps.forEach(e => en[e.id] = e); const vm: Record<string, any> = {}; vs.forEach(v => vm[v.id] = v); const pm: Record<string, any> = {}; proy.forEach(p => pm[p.id] = p)
  const hoy = new Date().toISOString().substring(0, 10)
  const lista = tr.filter(t => vm[t.venta_id] && (todo || String(t.fecha_pago || '').startsWith(mes) || (!t.fecha_pago && !t.pagado)))
  const origen = (t: any) => {
    const v = vm[t.venta_id]; if (t.tramo === 'bono') return `${String(t.concepto).replace(/^(Bono|Premio): /, '')} — bono de la venta de ${nom(en[v.vendedor_id])}`
    const propia = t.beneficiario_id === v.vendedor_id
    return (propia ? 'Venta propia' : `Responsabilidad sobre la venta de ${nom(en[v.vendedor_id])} (${t.rol})`) + ' · ' + (t.tramo === 'firma' ? 'tramo a la firma de minuta' : 'tramo al desembolso')
  }
  const estado = (t: any) => t.pagado ? `Pagado en planilla ${t.periodo_planilla || ''}` : t.fecha_pago ? (t.fecha_pago <= hoy ? 'Vencido: llevar a planilla' : 'Programado') : (t.pendiente || 'Pendiente')
  const grupos: Record<string, any[]> = {}; lista.forEach(t => (grupos[t.beneficiario_id] = grupos[t.beneficiario_id] || []).push(t))
  const orden = Object.keys(grupos).sort((a, b) => nom(en[a]).localeCompare(nom(en[b])))
  const fila = (t: any) => { const v = vm[t.venta_id]; return [nom(en[t.beneficiario_id]), `${aVista(String(v.fecha_minuta).substring(0, 10))} · ${v.cliente || 's/cliente'}${v.unidad ? ' · ' + v.unidad : ''} · ${pm[v.proyecto_id]?.nombre || '—'}`, origen(t), t.tramo === 'bono' ? '' : Number(v.precio_minuta || 0), t.tramo === 'bono' ? '' : (t.pct != null && t.total ? Math.round(Number(t.monto) / Number(v.precio_minuta || 1) * 10000) / 100 : ''), Number(t.monto), t.fecha_pago ? aVista(t.fecha_pago) : '—', estado(t)] }
  const filasExcel: any[][] = []; const conFecha = (id: string) => grupos[id].filter(t => t.fecha_pago || t.pagado).reduce((c, t) => c + Number(t.monto), 0), sinFecha = (id: string) => grupos[id].filter(t => !t.fecha_pago && !t.pagado).reduce((c, t) => c + Number(t.monto), 0)   // lo pendiente (sin fecha de desembolso/inicial) NO es pagadero todavía
  orden.forEach(id => { grupos[id].forEach(t => filasExcel.push(fila(t))); filasExcel.push([nom(en[id]) + ' — TOTAL A PAGAR (con fecha)', '', '', '', '', conFecha(id), '', '']); if (sinFecha(id) > 0) filasExcel.push([nom(en[id]) + ' — PENDIENTE (aún sin fecha de pago)', '', '', '', '', sinFecha(id), '', '']) })
  const cols = ['Trabajador', 'Venta', 'De dónde sale', 'Base (minuta)', '% sobre minuta', 'Monto S/', 'Fecha de pago', 'Estado']
  const cuerpo: any[][] = []; orden.forEach(id => { grupos[id].forEach(t => { const f = fila(t); cuerpo.push(f.map((x, i) => i === 3 && x !== '' ? S(x) : i === 4 && x !== '' ? x + ' %' : i === 5 ? S(x) : x)) }); cuerpo.push([<b key={id}>{nom(en[id])} — TOTAL A PAGAR (con fecha)</b>, '', '', '', '', <b key={id + 't'}>{S(conFecha(id))}</b>, '', '']); if (sinFecha(id) > 0) cuerpo.push([<i key={id + 'p'}>{nom(en[id])} — pendiente (aún sin fecha de pago)</i>, '', '', '', '', <i key={id + 'q'}>{S(sinFecha(id))}</i>, '', '']) })
  return <div>
    <div className="card" style={{ marginBottom: 12 }}>
      <div className="card-title">Comisiones y bonos por trabajador (de dónde sale cada monto)</div>
      <div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 8 }}>Cada línea indica a qué venta corresponde, por qué cobra esa persona (venta propia o responsabilidad sobre el equipo/proyecto), el porcentaje sobre la minuta, cuánto es, cuándo se paga y si ya se pagó.</div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><input type="month" value={mes} onChange={e => setMes(e.target.value)} disabled={todo} />
        <select value={modo} onChange={e => setModo(e.target.value as any)}><option value="pago">Se pagan en el mes (según corte) + pendientes</option><option value="todo">Todo</option></select>
        <button className="btn btn-primary" disabled={!filasExcel.length} onClick={() => csv(`comisiones_por_trabajador_${todo ? 'todo' : mes}.xlsx`, [cols, ...filasExcel])}>⬇ Excel</button></div>
    </div>
    <div className="card"><Tabla cols={cols} vacio="No hay comisiones para este filtro." filas={cuerpo} /></div>
    {!todo && ctl && <div className="card" style={{ marginTop: 12 }}><div className="card-title">Bonos y pendientes de RR.HH. del mes (bonos programados, metas)</div>
      <Tabla cols={['Trabajador', 'Bonos en planilla', 'Comisiones en planilla', 'Qué falta / de dónde sale']} vacio="Sin datos" filas={ctl.filter(f => f.bonos || f.comisiones || f.pendientes?.length).map(f => [f.nombre, S(f.bonos), S(f.comisiones), (f.pendientes || []).map((p: any) => p.texto).join(' · ') || 'Todo al día'])} /></div>}
  </div>
}
