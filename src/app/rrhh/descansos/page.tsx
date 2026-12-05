'use client'
import { useEffect, useState } from 'react'
import { Pagina, nom } from '@/components/RrhhUi'
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
const lunesDe = (f: Date) => { const d = new Date(f); const k = (d.getDay() + 6) % 7; d.setDate(d.getDate() - k); return d.toISOString().substring(0, 10) }
const suma = (f: string, n: number) => { const d = new Date(f + 'T00:00:00'); d.setDate(d.getDate() + n); return d.toISOString().substring(0, 10) }
export default function Descansos() {
  const [sem, setSem] = useState(lunesDe(new Date(Date.now() + 7 * 864e5))); const [d, setD] = useState<any>(null); const [m, setM] = useState('')
  const cargar = async () => { setM(''); const r = await fetch('/api/rrhh/descansos?semana=' + sem); const j = await r.json(); if (!r.ok) { setM(j.error); setD(null) } else setD(j) }
  useEffect(() => { cargar() }, [sem])
  const marcar = async (e: any, f: string, v: boolean) => { const r = await fetch('/api/rrhh/descansos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ empleado_id: e.id, fecha: f, descanso: v }) }); const j = await r.json(); if (!r.ok) setM(j.error); else cargar() }
  const fechas = DIAS.map((_, i) => suma(sem, i))
  const es = (e: any, f: string) => d.descansos.some((x: any) => x.empleado_id === e.id && x.fecha === f)
  const otro = (e: any, f: string) => (d.otros || []).find((x: any) => x.empleado_id === e.id && x.fecha === f)
  return <Pagina titulo="Descansos semanales del equipo" sub="El supervisor programa los días de descanso de sus asesores. No se descuentan en planilla." acciones={<><button className="btn btn-sec" onClick={() => setSem(suma(sem, -7))}>← Semana anterior</button><span style={{ alignSelf: 'center', fontSize: 12 }}>{sem} al {suma(sem, 6)}</span><button className="btn btn-sec" onClick={() => setSem(suma(sem, 7))}>Semana siguiente →</button></>}>
    {m && <div className="info-box" style={{ marginBottom: 10 }}>{m}</div>}
    {d && <div className="card">{!d.equipo.length ? <div className="empty">No hay personal a su cargo. En la ficha del empleado, asigne “Supervisor directo”.</div> :
      <div style={{ overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}><thead><tr><th style={{ textAlign: 'left', padding: 8 }}>Asesor</th>{DIAS.map((x, i) => <th key={x} style={{ padding: 8 }}>{x}<div style={{ fontSize: 10, color: 'var(--text-3)' }}>{fechas[i].substring(5)}</div></th>)}<th>Descansos</th></tr></thead>
        <tbody>{d.equipo.map((e: any) => { const n = fechas.filter(f => es(e, f)).length; return <tr key={e.id} style={{ borderTop: '1px solid var(--border)' }}><td style={{ padding: 8 }}>{nom(e)}<div style={{ fontSize: 10, color: 'var(--text-3)' }}>{e.cargo}</div></td>
          {fechas.map(f => { const o = otro(e, f); return <td key={f} style={{ textAlign: 'center' }}>{o ? <span title={o.tipo} style={{ fontSize: 10, color: 'var(--text-3)' }}>{o.tipo}</span> : <input type="checkbox" checked={es(e, f)} onChange={ev => marcar(e, f, ev.target.checked)} />}</td> })}
          <td style={{ textAlign: 'center', fontWeight: 700, color: n === 0 ? '#e8a31e' : 'inherit' }}>{n}</td></tr> })}</tbody></table></div>}</div>}
  </Pagina>
}
