'use client'
import { useEffect, useState } from 'react'
import { api, Pagina } from '@/components/RrhhUi'
import EstructuraComercial from '@/components/EstructuraComercial'
// Equipos comerciales: todo el personal activo, su puesto, su líder y su tipo de remuneración. Es la misma información que alimenta Comisiones.
export default function Equipos() {
  const [emps, setEmps] = useState<any[]>([]); const [err, setErr] = useState('')
  const cargar = () => api('empleados').then(setEmps).catch(e => setErr(e.message))
  useEffect(() => { cargar() }, [])
  const act = emps.filter(e => e.estado === 'activo')
  const eq = act.filter(e => e.puesto_comercial)
  return <Pagina titulo="Equipos comerciales" sub="Arme los equipos: elija el puesto de cada persona (asesor, supervisor, jefe), a quién reporta y cómo se le paga. Lo que defina aquí aparece en Comisiones (vendedores, equipos y visión de ventas) y en la planilla.">
    {err && <div className="info-box" style={{ marginBottom: 10 }}>{err}</div>}
    <div className="card" style={{ marginBottom: 14 }}><div className="card-title">Equipos formados</div>
      {eq.length ? ['gerente', 'jefe', 'supervisor'].flatMap(p => eq.filter(x => x.puesto_comercial === p)).map(l => <div key={l.id} style={{ marginBottom: 8 }}><b>{l.apellidos}, {l.nombres}</b> <span style={{ color: 'var(--text-3)', fontSize: 12 }}>({l.puesto_comercial})</span>: {eq.filter(x => x.supervisor_id === l.id).map(x => `${x.apellidos}, ${x.nombres}`).join(' · ') || <i style={{ color: 'var(--text-3)' }}>sin integrantes todavía</i>}</div>)
        : <div className="info-box">Aún no hay equipos. En la tabla de abajo, elija el <b>Puesto</b> de cada persona (Asesor, Supervisor o Jefe) y en «Depende de» su líder.</div>}
      {eq.some(x => x.puesto_comercial === 'asesor' && !x.supervisor_id) && <div className="info-box" style={{ marginTop: 8 }}>⚠️ Hay asesores sin líder asignado: {eq.filter(x => x.puesto_comercial === 'asesor' && !x.supervisor_id).map(x => x.apellidos).join(', ')}.</div>}
    </div>
    <EstructuraComercial personas={act} onCambio={cargar} />
  </Pagina>
}
