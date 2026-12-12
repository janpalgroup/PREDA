'use client'
import { useEffect, useState } from 'react'
import { api, Pagina, Tabla, Campo, hoy, nom, S } from '@/components/RrhhUi'
import { FechaInput, MonedaInput } from '@/components/Campos'
import { TIPOS_MOV } from '@/lib/ciclo'
export default function Ciclo() {
  const [emps, setEmps] = useState<any[]>([]); const [sel, setSel] = useState(''); const [tipo, setTipo] = useState<'ingreso' | 'salida'>('ingreso')
  const [tareas, setTareas] = useState<any[]>([]); const [movs, setMovs] = useState<any[]>([]); const [msg, setMsg] = useState(''); const [nueva, setNueva] = useState('')
  const [m, setM] = useState<any>({ tipo: 'sueldo', fecha: hoy(), nuevo: '', motivo: '' })
  const cargar = () => { api('ciclo').then(setTareas).catch(e => setMsg(e.message)); api('movimientos').then(setMovs).catch(() => {}) }
  useEffect(() => { api('empleados').then(setEmps); cargar() }, [])
  const e = emps.find(x => x.id === sel)
  const mias = tareas.filter(t => t.empleado_id === sel && t.tipo === tipo)
  const prog = (id: string) => { const l = tareas.filter(t => t.empleado_id === id && t.tipo === tipo); return l.length ? `${l.filter(t => t.hecha).length}/${l.length}` : '—' }
  const run = async (f: () => Promise<any>, ok = '') => { setMsg(''); try { await f(); await cargar(); if (ok) setMsg('✅ ' + ok) } catch (x: any) { setMsg(x.message) } }
  const actual = e ? (m.tipo === 'sueldo' ? S(e.sueldo_basico) : e[({ cargo: 'cargo', area: 'area', sede: 'sede', jefe: 'jefe_inmediato' } as any)[m.tipo]] || '—') : '—'
  return <Pagina titulo="Ingreso, salida y movimientos" sub="Lista de tareas de ingreso (onboarding) y salida (offboarding) por empleado, y el historial de cambios de sueldo, cargo, área y jefe.">
    {msg && <div className="info-box" style={{ marginBottom: 10 }}>{msg}</div>}
    <div className="card" style={{ marginBottom: 14 }}>
      <div className="card-title">Lista de tareas</div>
      <div className="g3" style={{ gap: 10, marginBottom: 10 }}>
        <Campo l="Empleado"><select value={sel} onChange={x => setSel(x.target.value)}><option value="">—</option>{emps.map(x => <option key={x.id} value={x.id}>{nom(x)} {x.estado !== 'activo' ? '(cesado)' : ''}</option>)}</select></Campo>
        <Campo l="Proceso"><select value={tipo} onChange={x => setTipo(x.target.value as any)}><option value="ingreso">Ingreso (onboarding)</option><option value="salida">Salida (offboarding)</option></select></Campo>
        {sel && !mias.length && <button className="btn btn-primary" style={{ alignSelf: 'end' }} onClick={() => run(() => api('ciclo-plantilla', 'POST', { empleado_id: sel, tipo }), 'Lista creada')}>Crear lista estándar</button>}
      </div>
      {sel && mias.length > 0 && <>
        <div style={{ fontSize: 13, marginBottom: 8 }}>Avance de {nom(e)}: <b>{mias.filter(t => t.hecha).length}/{mias.length}</b></div>
        <Tabla cols={['✔', 'Tarea', 'Responsable', 'Vence', '']} filas={mias.map(t => [
          <input type="checkbox" checked={!!t.hecha} onChange={x => run(() => api('ciclo', 'PUT', { id: t.id, hecha: x.target.checked, hecha_en: x.target.checked ? new Date().toISOString() : null }))} />,
          <span style={{ textDecoration: t.hecha ? 'line-through' : 'none' }}>{t.titulo}</span>,
          <input defaultValue={t.responsable || ''} placeholder="Responsable" onBlur={x => x.target.value !== (t.responsable || '') && run(() => api('ciclo', 'PUT', { id: t.id, responsable: x.target.value }))} />,
          <FechaInput value={t.vence || ''} onChange={x => run(() => api('ciclo', 'PUT', { id: t.id, vence: x.target.value || null }))} />,
          <button className="btn btn-sec" onClick={() => confirm('¿Quitar esta tarea?') && run(() => api('ciclo', 'DELETE', null, '?id=' + t.id))}>Quitar</button>])} />
        <div style={{ display: 'flex', gap: 6, marginTop: 8 }}><input style={{ flex: 1 }} placeholder="Agregar tarea propia…" value={nueva} onChange={x => setNueva(x.target.value)} /><button className="btn btn-sec" disabled={!nueva.trim()} onClick={() => run(async () => { await api('ciclo', 'POST', { empleado_id: sel, tipo, titulo: nueva.trim() }); setNueva('') })}>Agregar</button></div></>}
      {!sel && <Tabla cols={['Empleado', 'Estado', 'Avance ' + (tipo === 'ingreso' ? 'de ingreso' : 'de salida')]} filas={emps.map(x => [nom(x), x.estado, prog(x.id)])} />}
    </div>
    <div className="card">
      <div className="card-title">Movimientos de personal (ascensos y cambios)</div>
      <div className="g3" style={{ gap: 10, marginBottom: 10 }}>
        <Campo l="Empleado"><select value={sel} onChange={x => setSel(x.target.value)}><option value="">—</option>{emps.filter(x => x.estado === 'activo').map(x => <option key={x.id} value={x.id}>{nom(x)}</option>)}</select></Campo>
        <Campo l="Tipo de cambio"><select value={m.tipo} onChange={x => setM({ ...m, tipo: x.target.value, nuevo: '' })}>{Object.entries(TIPOS_MOV).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>
        <Campo l="Valor actual"><input value={actual} disabled /></Campo>
        <Campo l="Nuevo valor">{m.tipo === 'sueldo' ? <MonedaInput value={Number(m.nuevo) || 0} onChange={x => setM({ ...m, nuevo: String(x.target.value) })} /> : <input value={m.nuevo} onChange={x => setM({ ...m, nuevo: x.target.value })} />}</Campo>
        <Campo l="Vigente desde"><FechaInput value={m.fecha} onChange={x => setM({ ...m, fecha: x.target.value })} /></Campo>
        <Campo l="Motivo"><input value={m.motivo} onChange={x => setM({ ...m, motivo: x.target.value })} placeholder="Ej.: ascenso, reajuste anual" /></Campo>
      </div>
      <button className="btn btn-primary" disabled={!sel || !String(m.nuevo).trim()} onClick={() => run(async () => { await api('movimientos', 'POST', { ...m, empleado_id: sel }); setM({ ...m, nuevo: '', motivo: '' }); const l = await api('empleados'); setEmps(l) }, 'Movimiento registrado y aplicado a la ficha')}>Registrar movimiento</button>
      <div style={{ marginTop: 12 }}><Tabla cols={['Fecha', 'Empleado', 'Cambio', 'Antes', 'Después', 'Motivo', 'Registró']} vacio="Sin movimientos aún." filas={movs.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))).filter(x => !sel || x.empleado_id === sel).map(x => [x.fecha, nom(emps.find(e => e.id === x.empleado_id)), TIPOS_MOV[x.tipo], x.anterior || '—', x.nuevo, x.motivo || '', x.registrado_por])} /></div>
    </div>
  </Pagina>
}
