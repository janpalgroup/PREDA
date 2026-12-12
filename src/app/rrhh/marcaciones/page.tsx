'use client'
import { aVista } from '@/lib/fecha'
import { FechaInput } from '@/components/Campos'
import { useEffect, useState } from 'react'
import { csv as exportarExcel, Pagina, Campo, Tabla, Kpi, hoy } from '@/components/RrhhUi'
import AprobacionesPanel from '@/components/AprobacionesPanel'
import { ETQ_MARCA } from '@/lib/marcacion'
const get = async (q: string) => { const r = await fetch('/api/rrhh/marcaciones' + q, { cache: 'no-store' }); const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Error'); return d }
const SEDE0 = { nombre: '', direccion: '', lat: '', lng: '', radio_m: 150, hora_ingreso: '09:00', tolerancia_min: 5, bloquear_fuera: false, activa: true }
export default function Marcaciones() {
  const [tab, setTab] = useState<'marc' | 'sedes' | 'aprob'>('marc'); const [desde, setDesde] = useState(hoy()); const [hasta, setHasta] = useState(hoy())
  const [lista, setLista] = useState<any[]>([]); const [sedes, setSedes] = useState<any[]>([]); const [msg, setMsg] = useState(''); const [foto, setFoto] = useState<any>(null); const [f, setF] = useState<any>(null); const [solo, setSolo] = useState(false); const [res, setRes] = useState<any>(null)
  const cargar = () => get('?desde=' + desde + '&hasta=' + hasta).then(setLista).catch(e => setMsg(e.message))
  const cargarSedes = () => get('?sedes=1').then(setSedes).catch(e => setMsg(e.message))
  useEffect(() => { get('?resumen=' + hoy()).then(setRes).catch(() => {}) }, [lista]);
  useEffect(() => { cargar() }, [desde, hasta]); useEffect(() => { cargarSedes() }, [])
  async function verFoto(m: any) { try { const d = await get('/foto?id=' + m.id); setFoto({ url: d.url, m }) } catch (e: any) { setMsg(e.message) } }
  async function guardarSede() {
    try { const r = await fetch('/api/rrhh/marcaciones', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) }); const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Error'); setF(null); setMsg('Sede guardada'); cargarSedes() } catch (e: any) { setMsg(e.message) }
  }
  const miUbicacion = () => navigator.geolocation?.getCurrentPosition(p => setF((x: any) => ({ ...x, lat: p.coords.latitude.toFixed(6), lng: p.coords.longitude.toFixed(6) })), () => setMsg('No se pudo obtener la ubicación: permita el acceso o escriba las coordenadas'), { enableHighAccuracy: true, timeout: 15000 })
  const filas = lista.filter(m => !solo || m.dentro === false)
  const csv = () => exportarExcel('marcaciones_' + desde + '_' + hasta + '.xlsx', [['Fecha', 'Hora', 'Empleado', 'DNI', 'Marcación', 'Sede', 'Distancia (m)', 'En sede', 'Motivo fuera', 'Latitud', 'Longitud'], ...filas.map(m => [m.fecha, String(m.hora).substring(0, 8), m.empleado, m.dni, ETQ_MARCA[m.tipo], m.sede, m.distancia_m ?? '', m.dentro === null ? '' : m.dentro ? 'Sí' : 'No', m.motivo_fuera || '', m.lat, m.lng])])
  return <Pagina titulo="Marcaciones con selfie y geolocalización" sub="Asistencia registrada desde el celular del colaborador, validada contra la geocerca de cada sede" acciones={<><button className={'btn ' + (tab === 'marc' ? 'btn-primary' : 'btn-sec')} onClick={() => setTab('marc')}>Marcaciones</button><button className={'btn ' + (tab === 'sedes' ? 'btn-primary' : 'btn-sec')} onClick={() => setTab('sedes')}>Sedes y geocerca</button><button className={'btn ' + (tab === 'aprob' ? 'btn-primary' : 'btn-sec')} onClick={() => setTab('aprob')}>Aprobaciones</button></>}>
    {msg && <div className="info-box" style={{ marginBottom: 10 }} onClick={() => setMsg('')}>{msg}</div>}
    {foto && <div className="modal-fondo" onClick={() => setFoto(null)}><div className="card" style={{ maxWidth: 420, padding: 16, textAlign: 'center' }} onClick={e => e.stopPropagation()}>
      <img src={foto.url} alt="Selfie" style={{ width: '100%', borderRadius: 10 }} /><div style={{ fontSize: 13, marginTop: 8 }}><b>{foto.m.empleado}</b><br />{ETQ_MARCA[foto.m.tipo]} · {aVista(foto.m.fecha)} {String(foto.m.hora).substring(0, 5)}</div>
      <div style={{ fontSize: 10, color: 'var(--text-3)', margin: '6px 0' }}>Dato personal sensible: úselo solo para verificar asistencia. El enlace vence en 1 minuto.</div><button className="btn btn-sec" onClick={() => setFoto(null)}>Cerrar</button></div></div>}
    {tab === 'marc' && res && <div className="card" style={{ marginBottom: 12 }}><div className="card-title">Hoy</div>
      <div className="kpis" style={{ marginBottom: 0 }}>{[['Empleados activos', res.activos, ''], ['Ya marcaron entrada', res.presentes, 'var(--ok)'], ['Sin marcar', Math.max(0, res.activos - res.presentes), 'var(--warn)'], ['Marcaron fuera de sede', res.fuera, '#e55']].map(([l, v, c]) => <Kpi key={l as string} l={l} v={v} c={c || undefined} onClick={l === 'Marcaron fuera de sede' ? () => setSolo(true) : undefined} />)}</div>
      {res.sin_usuario > 0 && <div className="info-box" style={{ marginTop: 8 }}>⚠ {res.sin_usuario} empleado(s) no tienen usuario vinculado y <b>no pueden marcar</b>. En Empleados use «🔗 Crear/vincular accesos».</div>}
      {res.sin_marcar.length > 0 && <details style={{ marginTop: 8, fontSize: 12 }}><summary style={{ cursor: 'pointer' }}>Ver quiénes no han marcado ({res.sin_marcar.length})</summary>{res.sin_marcar.map((x: any, i: number) => <div key={i} style={{ color: 'var(--text-3)' }}>{x.nombre}{x.sin_usuario ? ' · sin usuario' : ''}</div>)}</details>}</div>}
    {tab === 'marc' && <div className="card">
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 10 }}>
        <Campo l="Desde"><FechaInput value={desde} onChange={e => setDesde(e.target.value)} /></Campo><Campo l="Hasta"><FechaInput value={hasta} onChange={e => setHasta(e.target.value)} /></Campo>
        <label className="chk"><input type="checkbox" checked={solo} onChange={e => setSolo(e.target.checked)} /> Solo fuera de sede</label>
        <button className="btn btn-sec" onClick={csv} disabled={!filas.length}>⬇ Excel</button></div>
      <Tabla cols={['Fecha', 'Hora', 'Empleado', 'Marcación', 'Sede', 'Ubicación', 'Selfie']} vacio="Sin marcaciones en el rango" filas={filas.map(m => [
        <span style={{ whiteSpace: 'nowrap' }}>{aVista(m.fecha)}</span>, <b>{String(m.hora).substring(0, 5)}</b>,
        <div>{m.empleado}<div style={{ fontSize: 10, color: 'var(--text-3)' }}>{m.dni}</div></div>, ETQ_MARCA[m.tipo] || m.tipo, m.sede || '—',
        <div style={{ fontSize: 12 }}>{m.dentro === null ? <span style={{ color: 'var(--text-3)' }}>Sin sede configurada</span> : m.dentro ? <span style={{ color: 'var(--ok)' }}>✔ En sede ({m.distancia_m} m)</span> : <span style={{ color: 'var(--warn)' }}>⚠ Fuera ({m.distancia_m} m){m.motivo_fuera ? ' · ' + m.motivo_fuera : ''}</span>} · <a href={`https://www.google.com/maps?q=${m.lat},${m.lng}`} target="_blank" rel="noopener noreferrer">mapa ↗</a><span style={{ color: 'var(--text-3)' }}> ±{m.precision_m ?? '?'} m</span></div>,
        m.tiene_foto ? <button className="btn btn-sec" style={{ fontSize: 11 }} onClick={() => verFoto(m)}>📷 Ver</button> : <span title="Las selfies se eliminan a los 60 días; la ubicación y los datos se conservan" style={{ fontSize: 10, color: 'var(--text-3)' }}>{m.fecha < new Date(Date.now() - 60 * 864e5).toISOString().substring(0, 10) ? 'Eliminada (+60 d)' : '—'}</span>])} />
    </div>}
    {tab === 'aprob' && <div className="card"><AprobacionesPanel /></div>}
    {tab === 'sedes' && <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}><div className="card-title" style={{ margin: 0 }}>Sedes con geocerca</div><button className="btn btn-primary" onClick={() => setF({ ...SEDE0 })}>+ Nueva sede</button></div>
      <div style={{ fontSize: 12, color: 'var(--text-3)', margin: '6px 0 10px', lineHeight: 1.6 }}>Cada sede es un punto en el mapa con un radio. Si el colaborador marca dentro del radio, queda «En sede»; si no, debe indicar un motivo (o se bloquea si activa esa opción). Estando <b>dentro de la sede</b>, pulse «Usar mi ubicación actual» para tomar las coordenadas exactas.</div>
      <Tabla cols={['Sede', 'Radio', 'Hora de ingreso', 'Fuera de sede', 'Estado', '']} vacio="Aún no hay sedes. Sin sedes la ubicación se registra pero no se valida." filas={sedes.map(s => [
        <div><b>{s.nombre}</b><div style={{ fontSize: 10, color: 'var(--text-3)' }}>{s.direccion || ''} {Number(s.lat).toFixed(5)}, {Number(s.lng).toFixed(5)} · <a href={`https://www.google.com/maps?q=${s.lat},${s.lng}`} target="_blank" rel="noopener noreferrer">mapa ↗</a></div></div>,
        s.radio_m + ' m', s.hora_ingreso + ' (+' + s.tolerancia_min + ' min)', s.bloquear_fuera ? 'Se bloquea' : 'Se permite con motivo', s.activa ? '🟢 activa' : '⚪ inactiva',
        <button className="btn btn-sec" onClick={() => setF({ ...s })}>Editar</button>])} />
    </div>}
    {f && <div className="modal-fondo"><div className="card" style={{ width: 560, maxWidth: '96vw', padding: 20, maxHeight: '92vh', overflow: 'auto' }}>
      <div className="card-title">{f.id ? 'Editar sede' : 'Nueva sede'}</div>
      <div className="g2" style={{ gap: 10 }}>
        <Campo l="Nombre de la sede"><input value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value })} placeholder="Oficina central" /></Campo><Campo l="Dirección (referencia)"><input value={f.direccion || ''} onChange={e => setF({ ...f, direccion: e.target.value })} /></Campo>
        <Campo l="Latitud"><input value={f.lat} onChange={e => setF({ ...f, lat: e.target.value })} placeholder="-12.046374" /></Campo><Campo l="Longitud"><input value={f.lng} onChange={e => setF({ ...f, lng: e.target.value })} placeholder="-77.042793" /></Campo></div>
      <button className="btn btn-sec" style={{ margin: '6px 0 10px' }} onClick={miUbicacion}>📍 Usar mi ubicación actual</button>
      <div className="g3" style={{ gap: 10 }}>
        <Campo l="Radio permitido (m)"><input type="number" value={f.radio_m} onChange={e => setF({ ...f, radio_m: Number(e.target.value) })} /></Campo>
        <Campo l="Hora de ingreso"><input type="time" value={f.hora_ingreso} onChange={e => setF({ ...f, hora_ingreso: e.target.value })} /></Campo>
        <Campo l="Tolerancia (min)"><input type="number" value={f.tolerancia_min} onChange={e => setF({ ...f, tolerancia_min: Number(e.target.value) })} /></Campo></div>
      <label className="chk"><input type="checkbox" checked={!!f.bloquear_fuera} onChange={e => setF({ ...f, bloquear_fuera: e.target.checked })} /> Bloquear la marcación fuera de la sede (si no, se permite con motivo)</label>
      <label className="chk"><input type="checkbox" checked={f.activa !== false} onChange={e => setF({ ...f, activa: e.target.checked })} /> Sede activa</label>
      <div className="btn-row"><button className="btn btn-primary" disabled={!f.nombre || !f.lat || !f.lng} onClick={guardarSede}>Guardar</button><button className="btn btn-sec" onClick={() => setF(null)}>Cancelar</button></div></div></div>}
  </Pagina>
}
