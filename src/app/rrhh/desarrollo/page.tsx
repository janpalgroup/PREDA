'use client'
import { useEffect, useState } from 'react'
import { api, Pagina, Tabla, Campo, hoy, mesActual, nom, S } from '@/components/RrhhUi'
import Talento from '@/components/Talento'
import Encuestas from '@/components/Encuestas'
import { FechaInput, MonedaInput } from '@/components/Campos'
import { pctObjetivo, cumplimientoObjetivos, organigrama, Nodo } from '@/lib/desempeno'
function Arbol({ n, nivel }: { n: Nodo; nivel: number }) {
  return <div style={{ marginLeft: nivel ? 22 : 0, borderLeft: nivel ? '2px solid var(--border)' : 'none', paddingLeft: nivel ? 10 : 0 }}>
    <div style={{ padding: '4px 0' }}><b>{nom(n.emp)}</b> <span style={{ color: 'var(--text-3)', fontSize: 12 }}>{n.emp.cargo || ''}{n.emp.area ? ' · ' + n.emp.area : ''}</span></div>
    {n.hijos.map(h => <Arbol key={h.emp.id} n={h} nivel={nivel + 1} />)}</div>
}
export default function Desarrollo() {
  const [emps, setEmps] = useState<any[]>([]); const [objs, setObjs] = useState<any[]>([]); const [caps, setCaps] = useState<any[]>([]); const [msg, setMsg] = useState('')
  const [per, setPer] = useState(mesActual()); const [o, setO] = useState<any>({ empleado_id: '', titulo: '', meta: 100, unidad: '%', peso: 1 })
  const [c, setC] = useState<any>({ empleado_id: '', titulo: '', fecha: hoy(), horas: 0, proveedor: '', costo: 0 })
  const cargar = () => { api('objetivos').then(setObjs).catch(e => setMsg(e.message)); api('capacitaciones').then(setCaps).catch(() => {}) }
  useEffect(() => { api('empleados').then(setEmps); cargar() }, [])
  const act = emps.filter(e => e.estado === 'activo')
  const run = async (f: () => Promise<any>, ok = '') => { setMsg(''); try { await f(); await cargar(); if (ok) setMsg('✅ ' + ok) } catch (x: any) { setMsg(x.message) } }
  const delP = (r: string, id: string) => confirm('¿Eliminar este registro?') && run(() => api(r, 'DELETE', null, '?id=' + id))
  const delOrg = () => organigrama(emps)
  const delMes = objs.filter(x => x.periodo === per)
  return <Pagina titulo="Objetivos, capacitación y organigrama" sub="Objetivos por colaborador (alimentan los bonos con meta «Objetivos»), historial de capacitaciones y organigrama según el jefe inmediato de cada ficha.">
    {msg && <div className="info-box" style={{ marginBottom: 10 }}>{msg}</div>}
    <div className="card" style={{ marginBottom: 14 }}>
      <div className="card-title">Objetivos del mes</div>
      <div className="g3" style={{ gap: 8, marginBottom: 10 }}>
        <Campo l="Mes"><input type="month" value={per} onChange={e => setPer(e.target.value)} /></Campo>
        <Campo l="Colaborador"><select value={o.empleado_id} onChange={e => setO({ ...o, empleado_id: e.target.value })}><option value="">—</option>{act.map(e => <option key={e.id} value={e.id}>{nom(e)}</option>)}</select></Campo>
        <Campo l="Objetivo"><input value={o.titulo} onChange={e => setO({ ...o, titulo: e.target.value })} placeholder="Ej.: Cerrar el inventario mensual" /></Campo>
        <Campo l="Meta"><input type="number" value={o.meta} onChange={e => setO({ ...o, meta: Number(e.target.value) })} /></Campo>
        <Campo l="Unidad"><input value={o.unidad} onChange={e => setO({ ...o, unidad: e.target.value })} /></Campo>
        <Campo l="Peso (importancia)"><input type="number" min={1} value={o.peso} onChange={e => setO({ ...o, peso: Number(e.target.value) })} /></Campo>
      </div>
      <button className="btn btn-primary" disabled={!o.empleado_id || !o.titulo.trim()} onClick={() => run(async () => { await api('objetivos', 'POST', { ...o, periodo: per, logro: 0 }); setO({ ...o, titulo: '' }) }, 'Objetivo agregado')}>+ Agregar objetivo</button>
      <div style={{ marginTop: 10 }}><Tabla cols={['Colaborador', 'Objetivo', 'Meta', 'Logro', '% cumplido', 'Peso', '']} vacio="Sin objetivos este mes." filas={delMes.map(x => [nom(emps.find(e => e.id === x.empleado_id)), x.titulo, `${x.meta} ${x.unidad || ''}`,
        <input type="number" style={{ width: 90 }} defaultValue={x.logro} onBlur={e => Number(e.target.value) !== Number(x.logro) && run(() => api('objetivos', 'PUT', { id: x.id, logro: Number(e.target.value) }))} />, pctObjetivo(x) + ' %', x.peso, <button className="btn btn-sec" onClick={() => delP('objetivos', x.id)}>Eliminar</button>])} /></div>
      {delMes.length > 0 && <div style={{ marginTop: 8, fontSize: 13 }}><b>Cumplimiento ponderado del mes:</b> {[...new Set(delMes.map(x => x.empleado_id))].map(id => `${nom(emps.find(e => e.id === id))}: ${cumplimientoObjetivos(delMes, id, [per])} %`).join(' · ')}</div>}
    </div>
    <div className="card" style={{ marginBottom: 14 }}>
      <div className="card-title">Capacitaciones</div>
      <div className="g3" style={{ gap: 8, marginBottom: 10 }}>
        <Campo l="Colaborador"><select value={c.empleado_id} onChange={e => setC({ ...c, empleado_id: e.target.value })}><option value="">—</option>{act.map(e => <option key={e.id} value={e.id}>{nom(e)}</option>)}</select></Campo>
        <Campo l="Curso / capacitación"><input value={c.titulo} onChange={e => setC({ ...c, titulo: e.target.value })} /></Campo>
        <Campo l="Fecha"><FechaInput value={c.fecha} onChange={e => setC({ ...c, fecha: e.target.value })} /></Campo>
        <Campo l="Horas"><input type="number" value={c.horas} onChange={e => setC({ ...c, horas: Number(e.target.value) })} /></Campo>
        <Campo l="Proveedor"><input value={c.proveedor} onChange={e => setC({ ...c, proveedor: e.target.value })} /></Campo>
        <Campo l="Costo (S/)"><MonedaInput value={c.costo} onChange={e => setC({ ...c, costo: Number(e.target.value) })} /></Campo>
      </div>
      <button className="btn btn-primary" disabled={!c.empleado_id || !c.titulo.trim()} onClick={() => run(async () => { await api('capacitaciones', 'POST', { ...c, asistio: true }); setC({ ...c, titulo: '' }) }, 'Capacitación registrada')}>+ Registrar</button>
      <div style={{ marginTop: 10 }}><Tabla cols={['Fecha', 'Colaborador', 'Curso', 'Horas', 'Proveedor', 'Costo', 'Asistió', 'Certificado', '']} vacio="Sin capacitaciones registradas." filas={[...caps].sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))).map(x => [x.fecha, nom(emps.find(e => e.id === x.empleado_id)), x.titulo, x.horas, x.proveedor || '', S(x.costo),
        <input type="checkbox" checked={x.asistio !== false} onChange={e => run(() => api('capacitaciones', 'PUT', { id: x.id, asistio: e.target.checked }))} />, <input type="checkbox" checked={!!x.certificado} onChange={e => run(() => api('capacitaciones', 'PUT', { id: x.id, certificado: e.target.checked }))} />, <button className="btn btn-sec" onClick={() => delP('capacitaciones', x.id)}>Eliminar</button>])} /></div>
      {caps.length > 0 && <div style={{ marginTop: 8, fontSize: 13 }}>Total: <b>{caps.reduce((s, x) => s + Number(x.horas || 0), 0)} h</b> · Inversión: <b>{S(caps.reduce((s, x) => s + Number(x.costo || 0), 0))}</b></div>}
    </div>
    <div className="card"><div className="card-title">Organigrama</div>
      {delOrg().length ? delOrg().map(n => <Arbol key={n.emp.id} n={n} nivel={0} />) : <div className="info-box">Sin empleados activos.</div>}
      <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 8 }}>Se arma con el campo «Jefe inmediato» de cada ficha (escriba su nombre y apellido). Quien no tenga jefe o no coincida aparece arriba.</div></div>
    <Talento emps={emps} />
    <Encuestas />
  </Pagina>
}
