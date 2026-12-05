'use client'
import { fechaHora } from '@/lib/fecha'
import { useEffect, useState } from 'react'
const ETQ: Record<string, string> = { crear: 'Creó', editar: 'Editó', eliminar: 'Eliminó', exportar: 'Exportó', login: 'Inició sesión', ver: 'Consultó', plan: 'Cambió plan' }
export default function AuditoriaPanel() {
  const [reg, setReg] = useState<any[]>([]); const [err, setErr] = useState(''); const [fa, setFa] = useState('')
  async function cargar() { const r = await fetch('/api/auditoria' + (fa ? '?accion=' + fa : ''), { cache: 'no-store' }); const d = await r.json(); if (!r.ok) setErr(d.error || 'Error'); else { setErr(''); setReg(d.registros) } }
  useEffect(() => { cargar() }, [fa])
  return (
    <div className="card" style={{ marginBottom: 18 }}>
      <div className="card-title">🧾 Auditoría y respaldo</div>
      <div style={{ fontSize: 12, color: 'var(--text-3)', lineHeight: 1.7, marginBottom: 8 }}>Registro de quién creó, modificó, eliminó o exportó información de esta empresa. Descarga un respaldo completo de la empresa activa (Selección, RR.HH., planillas y comisiones) en JSON o Excel. Además, cada lunes se envía un respaldo automático por correo a los administradores (requiere Resend) o cada tabla en Excel.</div>
      <div className="btn-row" style={{ marginBottom: 8 }}>
        <a className="btn btn-sec" style={{ fontSize: 12, textDecoration: 'none' }} href="/api/exportar">⬇ Respaldo técnico (JSON)</a>
        <a className="btn btn-sec" style={{ fontSize: 12, textDecoration: 'none' }} href="/api/exportar?formato=xlsx">📘 Respaldo PREDA (Excel completo, ordenado)</a>
        <a className="btn btn-sec" style={{ fontSize: 12, textDecoration: 'none' }} href="/api/exportar?tabla=preda_candidatos&formato=csv">⬇ Candidatos (CSV)</a>
        <a className="btn btn-sec" style={{ fontSize: 12, textDecoration: 'none' }} href="/api/exportar?tabla=preda_procesos&formato=csv">⬇ Procesos (CSV)</a>
      </div>
      <div className="field" style={{ maxWidth: 220 }}><label>Filtrar por acción</label><select value={fa} onChange={e => setFa(e.target.value)}><option value="">Todas</option>{Object.keys(ETQ).map(k => <option key={k} value={k}>{ETQ[k]}</option>)}</select></div>
      {err && <div className="info-box" style={{ color: 'var(--err)' }}>{err}</div>}
      <div style={{ maxHeight: 320, overflowY: 'auto', fontSize: 12 }}>
        {reg.length === 0 && !err && <div style={{ color: 'var(--text-3)' }}>Sin registros todavía.</div>}
        {reg.map(r => <div key={r.id} style={{ borderTop: '1px solid var(--border)', padding: '5px 0' }}><b>{r.usuario_nombre || 'Sistema'}</b> {ETQ[r.accion] || r.accion} <b>{r.entidad}</b>{r.detalle?.nombre ? ' · ' + r.detalle.nombre : ''} <span style={{ color: 'var(--text-3)' }}>· {fechaHora(r.created_at)}</span></div>)}
      </div>
    </div>
  )
}
