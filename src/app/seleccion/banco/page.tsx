'use client'
import { useEffect, useState } from 'react'
const J = async (u: string, o?: any) => { const r = await fetch(u, o); const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Error'); return d }
export default function Banco() {
  const [q, setQ] = useState(''); const [min, setMin] = useState(0); const [etapa, setEtapa] = useState(''); const [l, setL] = useState<any[]>([]); const [procs, setProcs] = useState<any[]>([]); const [dest, setDest] = useState(''); const [msg, setMsg] = useState('')
  const buscar = () => J(`/api/banco?q=${encodeURIComponent(q)}&min=${min}&etapa=${etapa}`).then(setL).catch(e => setMsg(e.message))
  useEffect(() => { buscar(); J('/api/procesos').then(d => setProcs((d.procesos || []).filter((p: any) => p.es_mio))).catch(() => {}) }, [])
  return <div style={{ padding: 18, maxWidth: 1000 }}>
    <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 4 }}>🗂️ Banco de talento</div><div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 12 }}>Candidatos de sus procesos anteriores. Reutilícelos en una nueva vacante sin volver a cargar el CV. Solo incluye procesos suyos o compartidos con usted.</div>
    {msg && <div className="info-box" style={{ marginBottom: 10 }}>{msg}</div>}
    <div className="card" style={{ marginBottom: 12, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'end' }}>
      <div className="field" style={{ flex: 2, minWidth: 180, margin: 0 }}><label>Buscar (nombre, cargo, correo)</label><input value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === 'Enter' && buscar()} /></div>
      <div className="field" style={{ margin: 0 }}><label>Score mínimo</label><input type="number" value={min} onChange={e => setMin(Number(e.target.value))} style={{ width: 90 }} /></div>
      <div className="field" style={{ margin: 0 }}><label>Etapa</label><select value={etapa} onChange={e => setEtapa(e.target.value)}><option value="">Todas</option>{['cv', 'entrevista', 'shortlist', 'oferta', 'contratado', 'descartado'].map(x => <option key={x}>{x}</option>)}</select></div>
      <button className="btn btn-primary" onClick={buscar}>Buscar</button></div>
    <div className="card" style={{ marginBottom: 12 }}><div className="field" style={{ margin: 0 }}><label>Reutilizar en el proceso (destino)</label><select value={dest} onChange={e => setDest(e.target.value)}><option value="">— Elija el proceso destino —</option>{procs.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></div></div>
    <div className="card">{!l.length ? <div className="empty">Sin resultados</div> : <table><thead><tr><th>Candidato</th><th>Cargo</th><th>Score</th><th>Etapa</th><th>Proceso de origen</th><th></th></tr></thead><tbody>{l.map(x => <tr key={x.id}><td>{x.nombre}<div style={{ fontSize: 10, color: 'var(--text-3)' }}>{x.email}</div></td><td>{x.cargo}</td><td>{x.score ?? '—'}</td><td>{x.etapa}</td><td>{x.proceso}</td><td><button className="btn btn-sec" disabled={!dest || dest === x.proceso_id} onClick={async () => { try { await J('/api/banco', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ candidato_id: x.id, proceso_destino: dest }) }); setMsg('✅ ' + x.nombre + ' agregado al proceso destino') } catch (e: any) { setMsg(e.message) } }}>Reutilizar</button></td></tr>)}</tbody></table>}</div>
  </div>
}
