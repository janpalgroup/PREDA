'use client'
import { FechaInput } from '@/components/Campos'
import { useEffect, useState } from 'react'
import { api, Pagina, Tabla, Campo, hoy, nom } from '@/components/RrhhUi'
import { vacacionesDevengadas } from '@/lib/planilla'
import { PARAM_DEF } from '@/lib/rrhh-parametros'
export default function Vac() {
  const [emps, setEmps] = useState<any[]>([]); const [vac, setVac] = useState<any[]>([]); const [f, setF] = useState<any>({ empleado_id: '', desde: hoy(), hasta: hoy() })
  const [sol, setSol] = useState<any[]>([]); const [msg, setMsg] = useState('')
  const cargar = () => { api('vacaciones').then(setVac); api('solicitudes').then(setSol).catch(() => {}) }
  useEffect(() => { api('empleados', 'GET', null, '?estado=activo').then(setEmps); cargar() }, [])
  const dias = (a: string, b: string) => Math.max(0, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 864e5) + 1)
  const saldo = emps.map(e => { const t = vac.filter(v => v.empleado_id === e.id && v.estado !== 'cancelada').reduce((s, v) => s + Number(v.dias), 0); const g = vacacionesDevengadas(e, hoy(), PARAM_DEF, 0, t); return [nom(e), e.fecha_ingreso, g.generadas, t, <b style={{ color: g.saldo > 30 ? '#e84040' : 'inherit' }}>{g.saldo}</b>] })
  return <Pagina titulo="Vacaciones" sub="30 días por año (régimen general). Saldo = devengado − programado/gozado. Rojo = más de un periodo acumulado.">
    {msg && <div className="info-box" style={{ marginBottom: 10 }}>{msg}</div>}
    <div className="card" id="solicitudes" style={{ marginBottom: 14 }}><div className="card-title">🔔 Solicitudes de vacaciones y permisos ({sol.filter(x => x.estado === 'pendiente').length} por aprobar)</div>
      <Tabla vacio="Sin solicitudes" cols={['Empleado', 'Tipo', 'Desde', 'Hasta', 'Días', 'Motivo', 'Estado', '']} filas={sol.map(x => [nom(emps.find(e => e.id === x.empleado_id)), x.tipo, x.desde, x.hasta, x.dias, x.motivo || '', x.estado,
        x.estado === 'pendiente' ? <div style={{ display: 'flex', gap: 4 }}>{(['aprobada', 'rechazada'] as const).map(st => <button key={st} className={'btn ' + (st === 'aprobada' ? 'btn-ok' : 'btn-danger')} onClick={async () => { const r = st === 'rechazada' ? (prompt('Motivo del rechazo (opcional)') || '') : ''; try { await api('solicitud-resolver', 'POST', { id: x.id, estado: st, respuesta: r }); cargar() } catch (e: any) { setMsg(e.message) } }}>{st === 'aprobada' ? 'Aprobar' : 'Rechazar'}</button>)}</div> : ''])} /></div>
    <div className="card" style={{ marginBottom: 14 }}><div className="card-title">Programar</div><div className="g3" style={{ gap: 10 }}>
      <Campo l="Empleado"><select value={f.empleado_id} onChange={e => setF({ ...f, empleado_id: e.target.value })}><option value="">—</option>{emps.map(e => <option key={e.id} value={e.id}>{nom(e)}</option>)}</select></Campo>
      <Campo l="Desde"><FechaInput value={f.desde} onChange={e => setF({ ...f, desde: e.target.value })} /></Campo><Campo l="Hasta"><FechaInput value={f.hasta} onChange={e => setF({ ...f, hasta: e.target.value })} /></Campo></div>
      <button className="btn btn-primary" disabled={!f.empleado_id} onClick={async () => { await api('vacaciones', 'POST', { ...f, dias: dias(f.desde, f.hasta) }); cargar() }}>Registrar ({dias(f.desde, f.hasta)} días)</button></div>
    <div className="card" style={{ marginBottom: 14 }}><div className="card-title">Saldos</div><Tabla cols={['Empleado', 'Ingreso', 'Devengadas', 'Programadas/gozadas', 'Saldo']} filas={saldo} /></div>
    <div className="card"><div className="card-title">Historial</div><Tabla cols={['Empleado', 'Desde', 'Hasta', 'Días', 'Estado', '']} filas={vac.map(v => [nom(emps.find(e => e.id === v.empleado_id)), v.desde, v.hasta, v.dias, v.estado, <button className="btn btn-sec" onClick={async () => { await api('vacaciones', 'DELETE', null, '?id=' + v.id); cargar() }}>✕</button>])} /></div>
  </Pagina>
}
