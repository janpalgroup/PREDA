'use client'
import { useEffect, useState } from 'react'
import { api, Tabla, S, nom } from '@/components/RrhhUi'
import { MonedaInput } from '@/components/Campos'
const V = { tipo: 'adelanto', concepto: '', monto: 0, cuotas: 1, desde: new Date().toISOString().substring(0, 7) + '-01', empleado_id: '', activo: true }
// Préstamos y adelantos: se descuentan solos en la planilla mensual, una cuota por mes.
export default function Prestamos({ emps }: { emps: any[] }) {
  const [l, setL] = useState<any[]>([]); const [f, setF] = useState<any>(null); const [msg, setMsg] = useState('')
  const cargar = () => api('prestamos').then(setL).catch(e => setMsg(e.message)); useEffect(() => { cargar() }, [])
  const guardar = async () => { setMsg(''); try { await api('prestamos', f.id ? 'PUT' : 'POST', { ...f, desde: String(f.desde).substring(0, 7) + '-01' }); setF(null); await cargar(); setMsg('✅ Guardado. Recalcule la planilla del mes.') } catch (e: any) { setMsg(e.message) } }
  return <div className="card" style={{ marginTop: 14 }}>
    <div className="card-title">Préstamos y adelantos a trabajadores</div>
    <div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 10 }}>Se descuentan automáticamente en la planilla mensual (una cuota por mes, desde el mes indicado). Para pausar uno, desmárquelo como activo.</div>
    {msg && <div className="info-box" style={{ marginBottom: 8 }}>{msg}</div>}
    {f ? <div className="g3" style={{ gap: 8, marginBottom: 10 }}>
      <label>Empleado<select value={f.empleado_id} onChange={e => setF({ ...f, empleado_id: e.target.value })}><option value="">—</option>{emps.filter(e => e.estado === 'activo').map(e => <option key={e.id} value={e.id}>{nom(e)}</option>)}</select></label>
      <label>Tipo<select value={f.tipo} onChange={e => setF({ ...f, tipo: e.target.value })}><option value="adelanto">Adelanto de sueldo</option><option value="prestamo">Préstamo</option></select></label>
      <label>Concepto<input value={f.concepto || ''} onChange={e => setF({ ...f, concepto: e.target.value })} /></label>
      <label>Monto (S/)<MonedaInput value={f.monto} onChange={e => setF({ ...f, monto: Number(e.target.value) })} /></label>
      <label>N.º de cuotas<input type="number" min={1} max={60} value={f.cuotas} onChange={e => setF({ ...f, cuotas: Number(e.target.value) })} /></label>
      <label>Primera cuota (mes)<input type="month" value={String(f.desde).substring(0, 7)} onChange={e => setF({ ...f, desde: e.target.value + '-01' })} /></label>
      <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={f.activo !== false} onChange={e => setF({ ...f, activo: e.target.checked })} /> Activo</label>
      <div className="btn-row" style={{ alignSelf: 'end' }}><button className="btn btn-primary" onClick={guardar}>Guardar</button><button className="btn btn-sec" onClick={() => setF(null)}>Cancelar</button></div>
    </div> : <button className="btn btn-primary" style={{ marginBottom: 10 }} onClick={() => setF({ ...V })}>+ Nuevo préstamo / adelanto</button>}
    <Tabla cols={['Empleado', 'Tipo', 'Concepto', 'Monto', 'Cuotas', 'Primera cuota', 'Estado', '']} vacio="Sin préstamos ni adelantos." filas={l.map(p => [nom(emps.find(e => e.id === p.empleado_id)), p.tipo === 'prestamo' ? 'Préstamo' : 'Adelanto', p.concepto || '', S(p.monto), p.cuotas, String(p.desde).substring(0, 7), p.activo === false ? 'Pausado' : 'Activo', <button className="btn btn-sec" onClick={() => setF({ ...p })}>Editar</button>])} />
  </div>
}
