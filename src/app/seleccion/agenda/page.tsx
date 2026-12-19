'use client'
import { aVista } from '@/lib/fecha'
import { FechaInput } from '@/components/Campos'
import { useEffect, useState } from 'react'
const J = async (u: string, o?: any) => { const r = await fetch(u, o); const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Error'); return d }
const hoy = () => new Date().toISOString().substring(0, 10)
const ics = (a: any) => { const f = a.fecha.replace(/-/g, '') + 'T' + a.hora.replace(':', '') + '00'; const fin = new Date(new Date(a.fecha + 'T' + a.hora + ':00').getTime() + (a.duracion_min || 45) * 60000); const p = (n: number) => String(n).padStart(2, '0'); const fe = fin.getFullYear() + p(fin.getMonth() + 1) + p(fin.getDate()) + 'T' + p(fin.getHours()) + p(fin.getMinutes()) + '00'
  const t = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//PREDA//ES', 'BEGIN:VEVENT', 'UID:' + a.id + '@preda', 'DTSTAMP:' + f, 'DTSTART:' + f, 'DTEND:' + fe, 'SUMMARY:Entrevista - ' + a.candidato_nombre, 'DESCRIPTION:' + (a.notas || '') + (a.enlace ? ' ' + a.enlace : ''), 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
  const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([t], { type: 'text/calendar' })); l.download = 'entrevista.ics'; l.click() }
export default function Agenda() {
  const [lista, setLista] = useState<any[]>([]); const [procs, setProcs] = useState<any[]>([]); const [cands, setCands] = useState<any[]>([]); const [msg, setMsg] = useState(''); const [ver, setVer] = useState('proximas')
  const [f, setF] = useState<any>({ proceso_id: '', candidato_id: '', candidato_nombre: '', candidato_email: '', fecha: hoy(), hora: '10:00', duracion_min: 45, modalidad: 'virtual', enlace: '', notas: '', avisar: true })
  const cargar = async () => { try { setLista(await J('/api/agenda')) } catch (e: any) { setMsg(e.message) } }
  useEffect(() => { cargar(); J('/api/procesos').then(d => setProcs(d.procesos || [])).catch(() => {}) }, [])
  useEffect(() => { if (!f.proceso_id) { setCands([]); return } J('/api/candidatos?proceso_id=' + f.proceso_id).then(d => setCands(d.candidatos || [])).catch(() => {}) }, [f.proceso_id])
  const mostrar = lista.filter(a => ver === 'proximas' ? a.fecha >= hoy() && a.estado === 'programada' : ver === 'todas' ? true : a.estado !== 'programada' || a.fecha < hoy())
  const porDia: Record<string, any[]> = {}; mostrar.forEach(a => (porDia[a.fecha] = porDia[a.fecha] || []).push(a))
  return <div style={{ padding: 18, maxWidth: 1000 }}>
    <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 4 }}>📅 Agenda de entrevistas</div><div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 12 }}>Programe entrevistas, avise al candidato por correo y descargue el evento para su calendario. Solo ve las de sus procesos.</div>
    {msg && <div className="info-box" style={{ marginBottom: 10 }}>{msg}</div>}
    <div className="card" style={{ marginBottom: 14 }}><div className="card-title">Nueva entrevista</div>
      <div className="g3" style={{ gap: 10 }}>
        <div className="field"><label>Proceso</label><select value={f.proceso_id} onChange={e => setF({ ...f, proceso_id: e.target.value, candidato_id: '' })}><option value="">— (sin proceso) —</option>{procs.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></div>
        <div className="field"><label>Candidato</label>{cands.length ? <select value={f.candidato_id} onChange={e => { const c = cands.find(x => x.id === e.target.value); setF({ ...f, candidato_id: e.target.value, candidato_nombre: c?.nombre || '', candidato_email: c?.email || '' }) }}><option value="">— Seleccione —</option>{cands.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select> : <input placeholder="Nombre del candidato" value={f.candidato_nombre} onChange={e => setF({ ...f, candidato_nombre: e.target.value })} />}</div>
        <div className="field"><label>Correo del candidato</label><input value={f.candidato_email} onChange={e => setF({ ...f, candidato_email: e.target.value })} /></div>
        <div className="field"><label>Fecha</label><FechaInput value={f.fecha} onChange={e => setF({ ...f, fecha: e.target.value })} /></div>
        <div className="field"><label>Hora</label><input type="time" value={f.hora} onChange={e => setF({ ...f, hora: e.target.value })} /></div>
        <div className="field"><label>Duración (min)</label><input type="number" value={f.duracion_min} onChange={e => setF({ ...f, duracion_min: Number(e.target.value) })} /></div>
        <div className="field"><label>Modalidad</label><select value={f.modalidad} onChange={e => setF({ ...f, modalidad: e.target.value })}><option value="virtual">Virtual</option><option value="presencial">Presencial</option><option value="telefonica">Telefónica</option></select></div>
        <div className="field" style={{ gridColumn: 'span 2' }}><label>Enlace de la reunión o dirección</label><input value={f.enlace} onChange={e => setF({ ...f, enlace: e.target.value })} /></div></div>
      <div className="field"><label>Notas</label><input value={f.notas} onChange={e => setF({ ...f, notas: e.target.value })} /></div>
      <label className="chk" style={{ marginBottom: 10 }}><input type="checkbox" checked={f.avisar} onChange={e => setF({ ...f, avisar: e.target.checked })} />Avisar al candidato por correo (requiere RESEND_API_KEY)</label>
      <button className="btn btn-primary" onClick={async () => { try { const d = await J('/api/agenda', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) }); setMsg(d.correo_enviado ? '✅ Entrevista programada y correo enviado' : '✅ Entrevista programada' + (f.avisar && f.candidato_email ? ' (el correo no se envió: configure RESEND_API_KEY)' : '')); cargar() } catch (e: any) { setMsg(e.message) } }}>Programar</button></div>
    <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>{[['proximas', 'Próximas'], ['todas', 'Todas'], ['pasadas', 'Pasadas / cerradas']].map(([k, l]) => <button key={k} className={'btn ' + (ver === k ? 'btn-primary' : 'btn-sec')} onClick={() => setVer(k)}>{l}</button>)}</div>
    {!mostrar.length ? <div className="card empty">No hay entrevistas</div> : Object.entries(porDia).map(([dia, arr]) => <div key={dia} className="card" style={{ marginBottom: 10 }}><div style={{ fontWeight: 700, marginBottom: 6 }}>{new Date(dia + 'T12:00').toLocaleDateString('es-PE', { weekday: 'long' })} {aVista(dia)}</div>
      {arr.map(a => <div key={a.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '7px 0', borderTop: '1px solid var(--border)', flexWrap: 'wrap', fontSize: 13 }}><b style={{ width: 52 }}>{a.hora}</b><div style={{ flex: 1, minWidth: 180 }}>{a.candidato_nombre} <span style={{ color: 'var(--text-3)' }}>· {a.modalidad} · {a.duracion_min} min{a.enlace ? ' · ' + a.enlace : ''}</span>{a.estado !== 'programada' && <span style={{ marginLeft: 6, fontSize: 11 }}>({a.estado})</span>}</div>
        <button className="btn btn-sec" onClick={() => ics(a)}>📥 Calendario</button>
        {a.estado === 'programada' && <><button className="btn btn-ok" onClick={async () => { await J('/api/agenda', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ accion: 'estado', id: a.id, estado: 'realizada' }) }); cargar() }}>Realizada</button><button className="btn btn-sec" onClick={async () => { await J('/api/agenda', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ accion: 'estado', id: a.id, estado: 'cancelada' }) }); cargar() }}>Cancelar</button></>}
        <button className="btn btn-danger" onClick={async () => { if (!confirm('¿Eliminar esta entrevista de la agenda?')) return; try { await J('/api/agenda?id=' + a.id, { method: 'DELETE' }); cargar() } catch (e: any) { setMsg(e.message) } }}>✕</button></div>)}</div>)}
  </div>
}
