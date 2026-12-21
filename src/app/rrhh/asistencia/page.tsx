'use client'
import { ultimoDiaMes } from '@/lib/utilidades'
import { FechaInput } from '@/components/Campos'
import FaltasPendientes from '@/components/FaltasPendientes'
import { useEffect, useState } from 'react'
import { api, Pagina, Tabla, Campo, hoy, mesActual, nom, csv } from '@/components/RrhhUi'
const TIPOS = [['asistio', 'Asistió'], ['tardanza', 'Tardanza'], ['falta', 'Falta'], ['falta_pendiente', 'Falta pendiente de confirmar'], ['permiso', 'Permiso'], ['vacaciones', 'Vacaciones'], ['cumpleanos', 'Día libre por cumpleaños'], ['licencia_sg', 'Licencia sin goce'], ['descanso_medico', 'Descanso médico'], ['feriado', 'Feriado'], ['descanso', 'Descanso semanal']]
export default function Asistencia() {
  const [emps, setEmps] = useState<any[]>([]); const [mes, setMes] = useState(mesActual()); const [reg, setReg] = useState<any[]>([]); const [f, setF] = useState<any>({ empleado_id: '', fecha: hoy(), tipo: 'asistio', minutos_tarde: 0, horas_extra: 0, justificado: false })
  const cargar = () => api('asistencia', 'GET', null, `?desde=${mes}-01&hasta=${ultimoDiaMes(mes)}`).then(setReg)
  useEffect(() => { api('empleados', 'GET', null, '?estado=activo').then(setEmps) }, []); useEffect(() => { cargar() }, [mes])
  const mapa: Record<string, any> = {}; emps.forEach(e => mapa[e.id] = e)
  const res = emps.map(e => { const r = reg.filter(x => x.empleado_id === e.id); return [nom(e), r.filter(x => x.tipo === 'falta' && !x.justificado).length, r.filter(x => x.tipo === 'falta' && x.justificado).length, r.reduce((s, x) => s + Number(x.minutos_tarde || 0), 0), r.reduce((s, x) => s + Number(x.horas_extra || 0), 0), r.filter(x => x.tipo === 'descanso_medico').length, r.filter(x => x.tipo === 'vacaciones').length] })
  return <Pagina titulo="Asistencia, tardanzas y faltas" sub="Alimenta automáticamente el cálculo de planilla" acciones={<><input type="month" value={mes} onChange={e => setMes(e.target.value)} /><button className="btn btn-sec" onClick={() => csv('asistencia_' + mes + '.csv', [['Empleado', 'Faltas injust.', 'Faltas just.', 'Min tarde', 'Horas extra', 'Desc. médico', 'Vacaciones'], ...res])}>Exportar CSV</button></>}>
    <FaltasPendientes emps={emps} onCambio={cargar} />
    <div className="card" style={{ marginBottom: 14 }}><div className="card-title">Registrar</div>
      <div className="g3" style={{ gap: 10 }}>
        <Campo l="Empleado"><select value={f.empleado_id} onChange={e => setF({ ...f, empleado_id: e.target.value })}><option value="">—</option>{emps.map(e => <option key={e.id} value={e.id}>{nom(e)}</option>)}</select></Campo>
        <Campo l="Fecha"><FechaInput value={f.fecha} onChange={e => setF({ ...f, fecha: e.target.value })} /></Campo>
        <Campo l="Tipo"><select value={f.tipo} onChange={e => setF({ ...f, tipo: e.target.value })}>{TIPOS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Campo>
        <Campo l="Minutos de tardanza"><input type="number" value={f.minutos_tarde} onChange={e => setF({ ...f, minutos_tarde: Number(e.target.value) })} /></Campo>
        <Campo l="Horas extra"><input type="number" step="0.5" value={f.horas_extra} onChange={e => setF({ ...f, horas_extra: Number(e.target.value) })} /></Campo>
        <label className="chk"><input type="checkbox" checked={f.justificado} onChange={e => setF({ ...f, justificado: e.target.checked })} /> Justificada</label>
      </div><button className="btn btn-primary" disabled={!f.empleado_id} onClick={async () => { await api('asistencia', 'POST', f); cargar() }}>Guardar registro</button></div>
    <div className="card" style={{ marginBottom: 14 }}><div className="card-title">Resumen del mes</div><Tabla cols={['Empleado', 'Faltas injust.', 'Faltas just.', 'Min tarde', 'H. extra', 'Desc. médico', 'Vacac.']} filas={res} /></div>
    <div className="card"><div className="card-title">Detalle</div><Tabla cols={['Fecha', 'Empleado', 'Tipo', 'Ingreso', 'Salida', 'H. trab.', 'Tarde', 'H.extra', 'Just.', 'Origen', '']} filas={reg.sort((a, b) => b.fecha.localeCompare(a.fecha)).map(x => [x.fecha, nom(mapa[x.empleado_id]), x.tipo, x.hora_ingreso || '', (x.hora_salida || '') + (x.salida_auto ? ' (auto)' : '') + (x.salida_anticipada_estado ? ' · antic. ' + x.min_salida_anticipada + 'm ' + x.salida_anticipada_estado : ''), x.horas_trabajadas ?? '', x.minutos_tarde, x.horas_extra, x.justificado ? 'Sí' : '', /marcaci/i.test(x.observacion || '') ? '📍 selfie' : 'manual', <button className="btn btn-sec" onClick={async () => { await api('asistencia', 'DELETE', null, '?id=' + x.id); cargar() }}>✕</button>])} /></div>
  </Pagina>
}
