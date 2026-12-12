'use client'
import { useEffect, useState } from 'react'
import { api, nom, hoy } from '@/components/RrhhUi'
import { MOTIVOS_FALTA } from '@/lib/faltas-auto'
import { aVista } from '@/lib/fecha'
// Bandeja de RR.HH.: quien no marco queda como "falta pendiente de confirmar" hasta elegir un motivo.
function Fila({ x, emp, onListo }: { x: any; emp: any; onListo: () => void }) {
  const [motivo, setMotivo] = useState(''); const [hora, setHora] = useState(''); const [com, setCom] = useState(''); const [err, setErr] = useState(''); const [ocupado, setOcupado] = useState(false)
  const m = MOTIVOS_FALTA[motivo]
  async function confirmar() {
    setOcupado(true); setErr('')
    try { await api('falta-resolver', 'POST', { id: x.id, motivo, hora_ingreso: hora, comentario: com }); onListo() } catch (e: any) { setErr(e.message || 'Error') }
    setOcupado(false)
  }
  return (
    <div style={{ borderTop: '1px solid var(--border)', padding: '9px 0', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
      <div style={{ minWidth: 190, flex: '1 1 190px' }}><b style={{ fontSize: 13 }}>{nom(emp)}</b><div style={{ fontSize: 11, color: 'var(--text-3)' }}>{aVista(x.fecha)} · {emp?.cargo || ''}</div></div>
      <select value={motivo} onChange={e => setMotivo(e.target.value)} style={{ flex: '2 1 230px', fontSize: 12 }}><option value="">Elige el motivo…</option>{Object.entries(MOTIVOS_FALTA).map(([k, v]) => <option key={k} value={k}>{v.l}</option>)}</select>
      {m?.pideHora && <input type="time" value={hora} onChange={e => setHora(e.target.value)} title="Hora real de ingreso" style={{ width: 110, fontSize: 12 }} />}
      {motivo && <input value={com} onChange={e => setCom(e.target.value)} placeholder={motivo === 'otro' ? 'Comentario (obligatorio)' : 'Comentario (opcional)'} style={{ flex: '2 1 160px', fontSize: 12 }} />}
      <button className="btn btn-primary" disabled={!motivo || ocupado} onClick={confirmar} style={{ fontSize: 11.5 }}>Confirmar</button>
      {err && <div style={{ width: '100%', color: 'var(--err)', fontSize: 11.5 }}>{err}</div>}
    </div>
  )
}
export default function FaltasPendientes({ emps, onCambio }: { emps: any[]; onCambio: () => void }) {
  const [lista, setLista] = useState<any[]>([]); const [msg, setMsg] = useState('')
  const mapa: Record<string, any> = {}; emps.forEach(e => { mapa[e.id] = e })
  const cargar = () => { const d = new Date(); d.setDate(d.getDate() - 90); api('asistencia', 'GET', null, `?desde=${d.toISOString().substring(0, 10)}&hasta=${hoy()}`).then((r: any[]) => setLista((r || []).filter(x => x.tipo === 'falta_pendiente').sort((a, b) => b.fecha.localeCompare(a.fecha)))).catch(() => {}) }
  useEffect(() => { cargar() }, [])
  async function generar() { setMsg('Generando…'); try { const r: any = await api('faltas-generar', 'POST', {}); setMsg(r.creadas ? r.creadas + ' falta(s) pendiente(s) creada(s) para el ' + aVista(r.fecha) : 'No hay faltas por registrar para el ' + aVista(r.fecha)); cargar(); onCambio() } catch (e: any) { setMsg(e.message) } }
  return (
    <div className="card" style={{ marginBottom: 14, borderColor: lista.length ? 'var(--warn)' : undefined }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <div className="card-title" style={{ margin: 0 }}>⏳ Faltas pendientes de confirmar ({lista.length})</div>
        <button className="btn btn-sec" onClick={generar} style={{ fontSize: 11 }}>Generar las de ayer ahora</button>
      </div>
      <div style={{ fontSize: 12, color: 'var(--text-3)', margin: '4px 0 6px', lineHeight: 1.5 }}>Quien debía marcar y no marcó queda aquí cada noche (00:30). No afecta la planilla hasta que elijas el motivo. Se excluyen vacaciones, descansos, permisos y licencias aprobados.</div>
      {msg && <div style={{ fontSize: 12, marginBottom: 4 }}>{msg}</div>}
      {lista.length === 0 ? <div style={{ fontSize: 12.5, color: 'var(--ok)' }}>✓ No hay faltas pendientes</div> : lista.map(x => <Fila key={x.id} x={x} emp={mapa[x.empleado_id]} onListo={() => { cargar(); onCambio() }} />)}
    </div>
  )
}
