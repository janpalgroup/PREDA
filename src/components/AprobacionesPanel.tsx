'use client'
import { aVista } from '@/lib/fecha'
import { useEffect, useState } from 'react'
const ETQ: Record<string, string> = { salida_anticipada: 'Salida anticipada', horas_extra: 'Horas extra' }
const fmt = (m: number) => m >= 60 ? Math.floor(m / 60) + ' h ' + (m % 60 ? (m % 60) + ' min' : '') : m + ' min'
// Bandeja de aprobaciones para supervisores / jefes / RR.HH.
export default function AprobacionesPanel() {
  const [ver, setVer] = useState<'pendientes' | 'resueltas'>('pendientes')
  const [lista, setLista] = useState<any[] | null>(null)
  const [msg, setMsg] = useState(''); const [busy, setBusy] = useState('')
  const cargar = async () => { setLista(null); const r = await fetch('/api/portal/aprobaciones?estado=' + ver); const j = await r.json(); setLista(j.lista || []); if (j.error) setMsg(j.error) }
  useEffect(() => { cargar() }, [ver])  // eslint-disable-line
  const resolver = async (a: any, accion: string) => {
    const comentario = accion === 'rechazar' ? (window.prompt('Motivo del rechazo (opcional):') ?? null) : ''
    if (comentario === null) return
    setBusy(a.id); const r = await fetch('/api/portal/aprobaciones', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: a.id, accion, comentario }) })
    const j = await r.json(); setBusy(''); setMsg(j.error || (accion === 'aprobar' ? 'Aprobada' : 'Rechazada')); cargar()
  }
  return (
    <div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        {(['pendientes', 'resueltas'] as const).map(v => <button key={v} onClick={() => setVer(v)} style={{ padding: '6px 14px', borderRadius: 8, border: '1px solid #d1d5db', background: ver === v ? '#1e3a8a' : '#fff', color: ver === v ? '#fff' : '#111', cursor: 'pointer' }}>{v === 'pendientes' ? 'Pendientes' : 'Resueltas'}</button>)}
      </div>
      {msg && <div style={{ marginBottom: 10, color: '#334155' }}>{msg}</div>}
      {lista === null ? <p>Cargando…</p> : lista.length === 0 ? <p style={{ color: '#64748b' }}>No hay solicitudes {ver === 'pendientes' ? 'pendientes' : 'resueltas'}.</p> : (
        <div style={{ display: 'grid', gap: 10 }}>
          {lista.map(a => (
            <div key={a.id} style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, background: '#fff' }}>
              <div style={{ fontWeight: 600 }}>{a.empleado} · {ETQ[a.tipo]} · {fmt(a.minutos)}</div>
              <div style={{ color: '#64748b', fontSize: 13 }}>{aVista(a.fecha)}{a.motivo ? ' — ' + a.motivo : ''}</div>
              {a.estado === 'pendiente' ? (
                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                  <button disabled={busy === a.id} onClick={() => resolver(a, 'aprobar')} style={{ background: '#16a34a', color: '#fff', border: 0, borderRadius: 8, padding: '6px 14px', cursor: 'pointer' }}>Aprobar</button>
                  <button disabled={busy === a.id} onClick={() => resolver(a, 'rechazar')} style={{ background: '#dc2626', color: '#fff', border: 0, borderRadius: 8, padding: '6px 14px', cursor: 'pointer' }}>Rechazar</button>
                </div>
              ) : <div style={{ marginTop: 6, fontSize: 13, color: a.estado === 'aprobada' ? '#16a34a' : '#dc2626' }}>{a.estado === 'aprobada' ? 'Aprobada' : 'Rechazada'}{a.comentario ? ' — ' + a.comentario : ''}</div>}
            </div>))}
        </div>)}
    </div>)
}
