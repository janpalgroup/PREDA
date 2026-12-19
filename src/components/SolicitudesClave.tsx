'use client'
import { fechaHora } from '@/lib/fecha'
import { useEffect, useState } from 'react'
// Solicitudes de restablecer contraseña pendientes de aprobación (las que este administrador puede resolver)
export default function SolicitudesClave() {
  const [lista, setLista] = useState<any[]>([]); const [msg, setMsg] = useState(''); const [enlace, setEnlace] = useState<any>(null); const [ocupado, setOcupado] = useState('')
  const cargar = () => fetch('/api/equipo/reset', { cache: 'no-store' }).then(r => r.json()).then(d => setLista(d.solicitudes || [])).catch(() => {})
  useEffect(() => { cargar(); const t = setInterval(cargar, 30000); return () => clearInterval(t) }, [])
  async function resolver(id: string, accion: 'aprobar' | 'rechazar') {
    if (accion === 'rechazar' && !confirm('¿Rechazar esta solicitud?')) return
    setOcupado(id); setMsg('')
    try { const r = await fetch('/api/equipo/reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, accion }) }); const d = await r.json()
      if (!r.ok) setMsg(d.error || 'Error'); else if (accion === 'aprobar') setEnlace(d); await cargar() } catch (e: any) { setMsg(e.message) }
    setOcupado('')
  }
  if (!lista.length && !enlace) return null
  return <div className="card" style={{ marginBottom: 14, borderColor: 'var(--warn)' }}>
    <div className="card-title">🔑 Solicitudes de restablecer contraseña ({lista.length})</div>
    <div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 8 }}>Apruebe solo si conoce a la persona y la solicitud es legítima. Al aprobar se genera un enlace de un solo uso (vence en 1 hora) con el que el usuario crea su nueva contraseña.</div>
    {msg && <div className="info-box" style={{ color: 'var(--err)', marginBottom: 8 }}>{msg}</div>}
    {lista.map(s => <div key={s.id} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', padding: '7px 0', borderTop: '1px solid var(--border)', fontSize: 13 }}>
      <span style={{ flex: 1 }}><b>{s.nombre}</b> · {s.email} · <span style={{ color: 'var(--text-3)' }}>{s.rol} · {fechaHora(s.fecha)}</span></span>
      <button className="btn btn-primary" style={{ fontSize: 12 }} disabled={!!ocupado} onClick={() => resolver(s.id, 'aprobar')}>✔ Aprobar</button>
      <button className="btn btn-sec" style={{ fontSize: 12 }} disabled={!!ocupado} onClick={() => resolver(s.id, 'rechazar')}>✕ Rechazar</button></div>)}
    {enlace && <div className="info-box" style={{ marginTop: 10 }}>
      <b>Aprobado para {enlace.usuario}.</b> {enlace.correo_enviado ? 'Se envió el enlace a su correo.' : 'No se pudo enviar por correo: entréguele este enlace usted mismo (por un canal seguro).'}
      <div style={{ wordBreak: 'break-all', fontSize: 11, margin: '6px 0', fontFamily: 'monospace' }}>{enlace.link}</div>
      <button className="btn btn-sec" style={{ fontSize: 12 }} onClick={() => { navigator.clipboard?.writeText(enlace.link) }}>Copiar enlace</button> <button className="btn btn-sec" style={{ fontSize: 12 }} onClick={() => setEnlace(null)}>Cerrar (no se vuelve a mostrar)</button></div>}
  </div>
}
