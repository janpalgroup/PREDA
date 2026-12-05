'use client'
import { useEffect, useState } from 'react'
import { api, Pagina, Tabla, S, nom, csv } from '@/components/RrhhUi'
export default function Rep() {
  const [l, setL] = useState<any[]>([]); const [t, setT] = useState('activo')
  useEffect(() => { api('empleados').then(setL) }, [])
  const f = l.filter(e => t === 'activo' ? e.estado === 'activo' : e.estado !== 'activo')
  const cols = t === 'activo' ? ['Empleado', 'DNI', 'Cargo', 'Área', 'Ingreso', 'Contrato', 'Sueldo'] : ['Empleado', 'DNI', 'Cargo', 'Ingreso', 'Cese', 'Motivo', 'Tiempo (años)']
  const filas = f.map(e => t === 'activo' ? [nom(e), e.dni, e.cargo, e.area, e.fecha_ingreso, e.tipo_contrato, S(e.sueldo_basico)] : [nom(e), e.dni, e.cargo, e.fecha_ingreso, e.fecha_cese, e.motivo_cese, ((new Date(e.fecha_cese || Date.now()).getTime() - new Date(e.fecha_ingreso).getTime()) / (365.25 * 864e5)).toFixed(1)])
  return <Pagina titulo="Reportes de personal" sub="Personal activo y personal de baja" acciones={<><select value={t} onChange={e => setT(e.target.value)}><option value="activo">Personal activo</option><option value="baja">Personal de baja</option></select><button className="btn btn-sec" onClick={() => csv('personal_' + t + '.csv', [cols, ...filas])}>⬇ Excel</button><button className="btn btn-primary" onClick={() => window.print()}>🖨 PDF</button></>}>
    <div className="card hoja"><div className="card-title">{t === 'activo' ? 'Reporte de personal activo' : 'Reporte de personal de baja'} ({f.length})</div><Tabla cols={cols} filas={filas} /></div></Pagina>
}
