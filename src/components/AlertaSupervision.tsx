'use client'
import { useState } from 'react'
import { nomC as nom } from '@/components/RrhhUi'
import { esJefatura, etiquetaPersona } from '@/lib/comisiones'
// Detecta ventas de asesores que NO generan la comisión automática del supervisor/jefe (0.1 %) porque falta indicar quién es su supervisor o el responsable del proyecto, y permite corregirlo ahí mismo.
export default function AlertaSupervision({ vs, emps, proy, pctSupervisor, adm, onCambio }: { vs: any[]; emps: any[]; proy: any[]; pctSupervisor: number; adm: boolean; onCambio: () => void }) {
  const [elige, setElige] = useState<Record<string, string>>({}); const [msg, setMsg] = useState('')
  const en: Record<string, any> = {}; emps.forEach(e => en[e.id] = e); const pm: Record<string, any> = {}; proy.forEach(p => pm[p.id] = p)
  const casos: Record<string, { id: string; proyectos: Set<string>; ventas: number }> = {}
  vs.filter(v => !v.anulada).forEach(v => {
    const a = en[v.vendedor_id]; if (!a || (a.puesto_comercial || 'asesor') !== 'asesor') return
    const rp = pm[v.proyecto_id]?.responsable_id; const resp = (rp && rp !== a.id && en[rp]) ? rp : a.supervisor_id
    if (resp && resp !== a.id && en[resp]) return
    const x = casos[a.id] = casos[a.id] || { id: a.id, proyectos: new Set(), ventas: 0 }; x.ventas++; x.proyectos.add(pm[v.proyecto_id]?.nombre || 'sin proyecto')
  })
  const lista = Object.values(casos); const jefes = emps.filter(e => esJefatura(e) && e.estado !== 'cesado')
  if (!lista.length && pctSupervisor > 0) return null
  const asignar = async (id: string) => { const sid = elige[id]; if (!sid) return; setMsg(''); try { const r = await fetch('/api/rrhh/com/estructura', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, supervisor_id: sid }) }); const j = await r.json(); if (!r.ok) throw new Error(j.error); setMsg('✅ Supervisor asignado: la comisión se genera sola en todas sus ventas. Actualizando…'); onCambio(); setTimeout(() => location.reload(), 900) } catch (e: any) { setMsg('⚠ ' + e.message) } }
  return <div className="card" style={{ marginBottom: 12, borderColor: '#b45309' }}>
    <div className="card-title">⚠ Comisión del supervisor: falta información para generarla</div>
    {pctSupervisor <= 0 && <div style={{ fontSize: 12.5, marginBottom: 8 }}>El <b>% del supervisor está en 0</b> en Configuración → Esquema. Colóquelo en 0.1 para que se genere la comisión por ventas de asesores.</div>}
    {lista.length > 0 && <div style={{ fontSize: 12.5, color: 'var(--text-3)', marginBottom: 8 }}>Estas ventas de asesores no tienen supervisor (ni responsable de proyecto), por eso no se generó su comisión de supervisión. Elija el supervisor o jefe del asesor:</div>}
    {lista.map(x => <div key={x.id} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 6, fontSize: 13 }}>
      <b>{nom(en[x.id])}</b> <span style={{ color: 'var(--text-3)' }}>({x.ventas} venta(s) · {Array.from(x.proyectos).join(', ')})</span>
      {adm ? <><select value={elige[x.id] || ''} onChange={e => setElige({ ...elige, [x.id]: e.target.value })}><option value="">— Supervisor / jefe —</option>{jefes.map(j => <option key={j.id} value={j.id}>{etiquetaPersona(j)}</option>)}</select><button className="btn btn-primary" disabled={!elige[x.id]} onClick={() => asignar(x.id)}>Asignar</button></> : <span style={{ color: 'var(--text-3)' }}>Pida a administración que asigne su supervisor.</span>}</div>)}
    {msg && <div style={{ fontSize: 12, marginTop: 6 }}>{msg}</div>}</div>
}

// «¿Por qué (no) sale la comisión del supervisor?»: muestra, venta por venta de un asesor, quién cobra, con qué % y cuántas filas generó el cálculo.
export function DiagnosticoSupervision({ vs, tr, emps, proy, pctSupervisor }: { vs: any[]; tr: any[]; emps: any[]; proy: any[]; pctSupervisor: number }) {
  const en: Record<string, any> = {}; emps.forEach(e => en[e.id] = e); const pm: Record<string, any> = {}; proy.forEach(p => pm[p.id] = p)
  const filas = vs.filter(v => !v.anulada).map(v => { const a = en[v.vendedor_id]; if (!a) return null
    if ((a.puesto_comercial || 'asesor') !== 'asesor') return { v, a, txt: 'Venta propia de ' + a.puesto_comercial + ': cobra solo él (0.5 %), nadie más.' }
    const rp = pm[v.proyecto_id]?.responsable_id, resp = (rp && rp !== a.id && en[rp]) ? rp : a.supervisor_id
    const gen = tr.filter(t => t.venta_id === v.id && t.beneficiario_id !== v.vendedor_id && t.tramo !== 'bono')
    const why = pctSupervisor <= 0 ? 'El % del supervisor está en 0 (Configuración → Esquema).' : !resp ? 'Sin supervisor ni responsable de proyecto.' : gen.length ? 'Generada correctamente.' : 'Hay quien cobra pero el cálculo no generó filas: recargue la página (Ctrl+F5); si persiste, avíseme.'
    return { v, a, txt: `Cobra ${resp ? nom(en[resp]) : '—'} (${resp === rp ? 'responsable del proyecto' : 'supervisor directo del asesor'}) · ${pctSupervisor} % del valor sin IGV · filas generadas: ${gen.length} → ${why}` } }).filter(Boolean) as any[]
  if (!filas.length) return null
  return <details className="card" style={{ marginTop: 12 }}><summary style={{ cursor: 'pointer', fontSize: 12.5 }}>🔍 ¿Cómo se calculó la comisión del supervisor en cada venta?</summary>
    <div style={{ marginTop: 8, fontSize: 12.5, lineHeight: 1.7 }}>{filas.map(f => <div key={f.v.id}><b>{f.v.cliente || 's/cliente'}{f.v.unidad ? ' · ' + f.v.unidad : ''}</b> ({nom(f.a)}): {f.txt}</div>)}</div></details>
}
