'use client'
import { esJefatura, etiquetaPersona } from '@/lib/comisiones'
import { useState } from 'react'
import { Tabla, nom } from '@/components/RrhhUi'
import { ALCANCES, alcanceDe } from '@/lib/rrhh-acceso'
const PUESTOS: Record<string, string> = { asesor: 'Asesor', supervisor: 'Supervisor / Jefe de sala', jefe: 'Jefe de ventas', gerente: 'Gerente' }
// Estructura comercial: puesto, supervisor directo y alcance de visión de cada persona (se guarda al cambiar).
export default function EstructuraComercial({ personas, onCambio }: { personas: any[]; onCambio: () => void }) {
  const [msg, setMsg] = useState(''); const [busy, setBusy] = useState('')
  const guardar = async (id: string, cambio: any) => {
    setBusy(id); setMsg('')
    try { const r = await fetch('/api/rrhh/com/estructura', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, ...cambio }) }); const j = await r.json(); if (!r.ok) throw new Error(j.error); setMsg('✅ Guardado'); onCambio() } catch (e: any) { setMsg('⚠ ' + e.message) } finally { setBusy('') }
  }
  const SIN = '__sin__'
  const jefes = personas.filter(esJefatura)
  return (
    <div className="card">
      <div className="card-title">Personal, equipos comerciales y alcance de visión</div>
      <div style={{ fontSize: 12, color: 'var(--text-3)', lineHeight: 1.6, marginBottom: 10 }}>
        Defina quién depende de quién y qué ventas ve cada persona. <b>Supervisor, jefe de sala y jefe de ventas tienen por defecto el mismo acceso</b>: ven las ventas de su equipo (directo e indirecto) en cualquier proyecto o canal, más las suyas y las de los proyectos que tienen a cargo. Si su estructura cambia, ajuste aquí el alcance de cada persona. Los cambios se guardan al instante.
      </div>
      {msg && <div className="info-box" style={{ marginBottom: 8 }}>{msg}</div>}
      <Tabla cols={['Persona', 'Remuneración', 'Puesto', 'Depende de', 'Alcance de visión']} vacio="No hay personal activo. Regístrelo en RR.HH. → Empleados." filas={personas.map(x => [
        <span><b>{nom(x)}</b>{x.cargo && <span style={{ display: "block", fontSize: 11.5, color: "var(--text-3)" }}>{x.cargo}</span>}</span>,
        <select disabled={busy === x.id} value={x.tipo_remuneracion || (x.puesto_comercial ? 'comercial' : 'fijo')} onChange={e => guardar(x.id, { tipo_remuneracion: e.target.value })}><option value="fijo">Sueldo fijo + bonos</option><option value="comercial">Sueldo variable + comisiones</option></select>,
        <select disabled={busy === x.id} value={x.puesto_comercial || SIN} onChange={e => guardar(x.id, { puesto_comercial: e.target.value === SIN ? '' : e.target.value })}><option value={SIN}>— Sin equipo comercial —</option>{Object.entries(PUESTOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>,
        <select disabled={busy === x.id} value={x.supervisor_id || ''} onChange={e => guardar(x.id, { supervisor_id: e.target.value })}><option value="">— nadie —</option>{jefes.filter(j => j.id !== x.id).map(j => <option key={j.id} value={j.id}>{etiquetaPersona(j)}</option>)}</select>,
        <select disabled={busy === x.id} value={x.alcance_comisiones || ''} onChange={e => guardar(x.id, { alcance_comisiones: e.target.value })}><option value="">Por defecto ({ALCANCES[alcanceDe({ ...x, alcance_comisiones: null })].split(' (')[0]})</option>{Object.entries(ALCANCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>])} />
    </div>)
}
