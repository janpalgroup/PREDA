'use client'
import { useEffect, useState } from 'react'
import { api, Tabla, nom, csv } from '@/components/RrhhUi'
import { CAJAS, PREPARACION, caja, sugerirDesempeno } from '@/lib/talento'
import { cumplimientoObjetivos } from '@/lib/desempeno'
const NIV = ['', 'Bajo', 'Medio', 'Alto']
// Evaluación de talento por periodo: matriz 9-box (desempeño × potencial) y plan de sucesión.
export default function Talento({ emps }: { emps: any[] }) {
  const año = new Date().getFullYear(); const [per, setPer] = useState(String(año)); const [l, setL] = useState<any[]>([]); const [objs, setObjs] = useState<any[]>([]); const [msg, setMsg] = useState('')
  const [f, setF] = useState<any>({ empleado_id: '', desempeno: 2, potencial: 2, puesto_sucesion: '', preparacion: '', comentario: '' })
  const cargar = () => { api('talento').then(setL).catch(e => setMsg(e.message)); api('objetivos').then(setObjs).catch(() => {}) }
  useEffect(() => { cargar() }, [])
  const act = emps.filter(e => e.estado === 'activo'); const del = l.filter(x => x.periodo === per)
  const meses = Array.from({ length: 12 }, (_, i) => `${per.substring(0, 4)}-${String(i + 1).padStart(2, '0')}`)
  const sug = f.empleado_id ? sugerirDesempeno(cumplimientoObjetivos(objs, f.empleado_id, meses)) : null
  const guardar = async () => { setMsg(''); try { await api('talento', 'POST', { ...f, periodo: per }); await cargar(); setMsg('✅ Evaluación guardada'); setF({ ...f, empleado_id: '', puesto_sucesion: '', preparacion: '', comentario: '' }) } catch (e: any) { setMsg(e.message) } }
  const celda = (d: number, p: number) => del.filter(x => x.desempeno === d && x.potencial === p)
  return <div className="card" style={{ marginTop: 14 }}>
    <div className="card-title">Talento: matriz 9-box y plan de sucesión</div>
    <div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 10 }}>Evalúe a cada colaborador en desempeño y potencial (1 bajo – 3 alto). Si tiene objetivos del año, se sugiere el desempeño según su cumplimiento. Indique también a quién podría reemplazar y qué tan listo está.</div>
    {msg && <div className="info-box" style={{ marginBottom: 8 }}>{msg}</div>}
    <div className="g3" style={{ gap: 8, marginBottom: 10 }}>
      <label>Periodo<input value={per} onChange={e => setPer(e.target.value)} placeholder="2026 o 2026-S2" /></label>
      <label>Colaborador<select value={f.empleado_id} onChange={e => setF({ ...f, empleado_id: e.target.value })}><option value="">—</option>{act.map(e => <option key={e.id} value={e.id}>{nom(e)}</option>)}</select></label>
      <label>Desempeño {sug && <span style={{ color: 'var(--text-3)' }}>(sugerido: {NIV[sug]})</span>}<select value={f.desempeno} onChange={e => setF({ ...f, desempeno: Number(e.target.value) })}>{[1, 2, 3].map(n => <option key={n} value={n}>{n} – {NIV[n]}</option>)}</select></label>
      <label>Potencial<select value={f.potencial} onChange={e => setF({ ...f, potencial: Number(e.target.value) })}>{[1, 2, 3].map(n => <option key={n} value={n}>{n} – {NIV[n]}</option>)}</select></label>
      <label>Podría reemplazar a (puesto)<input value={f.puesto_sucesion} onChange={e => setF({ ...f, puesto_sucesion: e.target.value })} /></label>
      <label>Preparación<select value={f.preparacion} onChange={e => setF({ ...f, preparacion: e.target.value })}><option value="">—</option>{Object.entries(PREPARACION).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label style={{ gridColumn: '1 / -1' }}>Comentario<input value={f.comentario} onChange={e => setF({ ...f, comentario: e.target.value })} /></label>
    </div>
    <button className="btn btn-primary" disabled={!f.empleado_id} onClick={guardar}>Guardar evaluación</button>
    <div style={{ display: 'grid', gridTemplateColumns: 'auto repeat(3, minmax(0,1fr))', gap: 6, marginTop: 14, fontSize: 12 }}>
      <div />{[1, 2, 3].map(d => <div key={d} style={{ textAlign: 'center', color: 'var(--text-3)' }}>Desempeño {NIV[d]}</div>)}
      {[3, 2, 1].map(p => [<div key={'p' + p} style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)', textAlign: 'center', color: 'var(--text-3)' }}>Potencial {NIV[p]}</div>, ...[1, 2, 3].map(d => <div key={d + '-' + p} style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 6, minHeight: 70, background: d + p >= 5 ? 'rgba(34,197,94,.08)' : d + p <= 3 ? 'rgba(239,68,68,.07)' : 'transparent' }}><div style={{ fontWeight: 600, marginBottom: 3 }}>{CAJAS[`${d}-${p}`]}</div>{celda(d, p).map(x => <div key={x.id}>{nom(emps.find(e => e.id === x.empleado_id))}</div>)}</div>)])}
    </div>
    <div style={{ marginTop: 14 }}><Tabla cols={['Colaborador', 'Cuadrante', 'Podría reemplazar a', 'Preparación', 'Comentario', '']} vacio="Sin evaluaciones en este periodo." filas={del.map(x => [nom(emps.find(e => e.id === x.empleado_id)), caja(x), x.puesto_sucesion || '—', PREPARACION[x.preparacion] || '—', x.comentario || '', <button className="btn btn-sec" onClick={async () => { if (confirm('¿Eliminar esta evaluación?')) { await api('talento', 'DELETE', null, '?id=' + x.id); cargar() } }}>Eliminar</button>])} /></div>
    {del.length > 0 && <button className="btn btn-sec" style={{ marginTop: 8 }} onClick={() => csv(`talento_${per}.xlsx`, [['Colaborador', 'Desempeño', 'Potencial', 'Cuadrante', 'Podría reemplazar a', 'Preparación', 'Comentario'], ...del.map(x => [nom(emps.find(e => e.id === x.empleado_id)), x.desempeno, x.potencial, caja(x), x.puesto_sucesion || '', PREPARACION[x.preparacion] || '', x.comentario || ''])])}>⬇ Excel</button>}
  </div>
}
