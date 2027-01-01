'use client'
import { useEffect, useState } from 'react'
import PasswordInput from '@/components/PasswordInput'
// Borrado verificado: 1) vista previa de lo que se borra, 2) escribir el nombre exacto, 3) contraseña del administrador. Descarga un respaldo antes.
export default function ModalBorrado({ emp, modo, onCerrar, onListo }: { emp: any; modo: 'datos' | 'empresa'; onCerrar: () => void; onListo: (t: string) => void }) {
  const [prev, setPrev] = useState<any>(null); const [nombre, setNombre] = useState(''); const [clave, setClave] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
  const post = async (b: any) => { const r = await fetch('/api/empresas/borrar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: emp.id, modo, ...b }) }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Error'); return d }
  useEffect(() => { post({ resumen: true }).then(setPrev).catch(e => setErr(e.message)) }, [])  // eslint-disable-line
  const total = prev ? Object.values(prev.filas as Record<string, number>).reduce((a, b) => a + b, 0) : 0
  const ejecutar = async () => {
    setBusy(true); setErr('')
    try {
      // 1) Respaldo en Excel (si falla, no se borra nada)
      const rr = await fetch('/api/empresas/borrar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: emp.id, modo, respaldo: true, confirmar: nombre, clave }) })
      if (!rr.ok) { const e = await rr.json().catch(() => ({})); throw new Error(e.error || 'No se pudo generar el respaldo') }
      const url = URL.createObjectURL(await rr.blob()); const a = document.createElement('a'); a.href = url; a.download = 'Respaldo_PREDA_antes_de_borrar_' + emp.nombre.replace(/[^a-z0-9]+/gi, '_') + '.xlsx'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 4000)
      // 2) Borrado
      const d = await post({ confirmar: nombre, clave })
      if (d.fallos?.length) { setErr('Se borró parcialmente (respaldo Excel descargado): ' + d.fallos.join('; ')); return }
      onListo((modo === 'empresa' ? 'Empresa eliminada. ' : 'Datos de personal borrados. ') + Object.entries(d.borradas).map(([k, v]) => v + ' ' + k).join(', ') + (d.fallos?.length ? ' — Avisos: ' + d.fallos.join('; ') : '') + ' (respaldo en Excel descargado)')
    } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  return (
    <div className="modal-fondo"><div className="card" style={{ maxWidth: 480, padding: 20 }}>
      <div className="card-title" style={{ color: 'var(--err)' }}>{modo === 'empresa' ? 'Eliminar empresa definitivamente' : 'Limpiar datos de personal'}</div>
      <p style={{ fontSize: 13 }}>{modo === 'empresa' ? 'Se borrará la empresa «' + emp.nombre + '» con TODOS sus datos (selección, personal, comisiones, marcaciones). Sus usuarios no se borran, solo pierden el acceso a ella.' : 'Se borrarán los empleados de «' + emp.nombre + '» y todo lo que depende de ellos: asistencia, marcaciones (y selfies), aprobaciones, vacaciones, planillas, documentos, evaluaciones y comisiones. Se conservan usuarios, sedes y configuración.'} <b>No se puede deshacer.</b></p>
      {prev ? <div style={{ fontSize: 12, background: 'var(--bg-2, #0f172a)', borderRadius: 8, padding: 10, marginBottom: 10 }}>{total === 0 ? 'No hay registros para borrar.' : Object.entries(prev.filas).map(([k, v]) => <div key={k}>{String(v)} · {k}</div>)}</div> : !err && <p style={{ fontSize: 12 }}>Calculando…</p>}
      <div className="field"><label>Escriba el nombre exacto de la empresa para confirmar: <b>{emp.nombre}</b></label><input value={nombre} onChange={e => setNombre(e.target.value)} autoComplete="off" /></div>
      <div className="field"><label>Su contraseña de administrador</label><PasswordInput value={clave} onChange={setClave} placeholder="Contraseña" /></div>
      {err && <div style={{ color: 'var(--err)', fontSize: 12, margin: '6px 0' }}>{err}</div>}
      <div className="btn-row" style={{ marginTop: 10 }}>
        <button className="btn btn-sec" onClick={onCerrar} disabled={busy}>Cancelar</button>
        <button className="btn btn-primary" style={{ background: '#dc2626' }} disabled={busy || !prev || nombre.trim() !== emp.nombre.trim() || !clave} onClick={ejecutar}>{busy ? 'Borrando…' : modo === 'empresa' ? 'Eliminar definitivamente' : 'Borrar datos de personal'}</button>
      </div>
      <p style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 8 }}>Antes de borrar se descarga automáticamente un respaldo en Excel (.xlsx).</p>
    </div></div>)
}
