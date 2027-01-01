'use client'
import { useState } from 'react'
import { api, Tabla, S, csv } from '@/components/RrhhUi'
import { MonedaInput } from '@/components/Campos'
import { PORC_ACTIVIDAD, NOMBRE_ACTIVIDAD } from '@/lib/utilidades'
// Participación en las utilidades: 50 % días laborados + 50 % remuneraciones del año (con las planillas mensuales ya calculadas).
export default function Utilidades() {
  const [anio, setAnio] = useState(new Date().getFullYear() - 1); const [act, setAct] = useState('otras'); const [renta, setRenta] = useState(0); const [o, setO] = useState<any>(null); const [msg, setMsg] = useState('')
  const calc = async () => { setMsg(''); try { setO(await api('utilidades', 'POST', { anio, renta, pct: PORC_ACTIVIDAD[act] })) } catch (e: any) { setMsg(e.message) } }
  return (
    <div className="card" style={{ marginTop: 14 }}>
      <div className="card-title">Participación en las utilidades</div>
      <div style={{ fontSize: 12, color: 'var(--text-3)', lineHeight: 1.6, marginBottom: 10 }}>Aplica a empresas con más de 20 trabajadores. Se reparte el % de la renta anual antes de impuestos: 50 % según días laborados y 50 % según remuneraciones del año, con tope de 18 remuneraciones mensuales. Las remuneraciones salen de las planillas mensuales del año ya calculadas. Es una estimación de apoyo: la renta oficial la determina su contador.</div>
      <div className="g3" style={{ gap: 8, marginBottom: 10 }}>
        <label>Año<input type="number" value={anio} onChange={e => setAnio(Number(e.target.value))} /></label>
        <label>Actividad de la empresa<select value={act} onChange={e => setAct(e.target.value)}>{Object.entries(NOMBRE_ACTIVIDAD).map(([k, v]) => <option key={k} value={k}>{v} ({PORC_ACTIVIDAD[k]} %)</option>)}</select></label>
        <label>Renta anual antes de impuestos (S/)<MonedaInput value={renta} onChange={e => setRenta(Number(e.target.value))} /></label>
        <div style={{ alignSelf: 'end' }}><button className="btn btn-primary" onClick={calc} disabled={!renta}>Calcular utilidades</button></div>
      </div>
      {msg && <div className="info-box">{msg}</div>}
      {o && <>
        {o.sin_planillas && <div className="info-box" style={{ marginBottom: 8 }}>No hay planillas mensuales calculadas en {anio}: la parte por remuneraciones saldrá en cero.</div>}
        <div style={{ marginBottom: 8, fontSize: 13 }}>Monto a distribuir: <b>{S(o.pool)}</b> · Total a pagar: <b>{S(o.pagado)}</b>{o.excedente > 0 && <> · Excedente por tope de 18 sueldos: <b>{S(o.excedente)}</b> (no se redistribuye automáticamente: consúltelo con su contador)</>}</div>
        <Tabla cols={['DNI', 'Trabajador', 'Días', 'Remuneraciones', 'Por días', 'Por remuneración', 'Total', 'Tope']} filas={o.filas.map((f: any) => [f.dni, f.nombre, f.dias, S(f.remuneraciones), S(f.por_dias), S(f.por_remuneracion), <b>{S(f.total)}</b>, f.excede_tope ? 'Aplicó tope' : '—'])} />
        <button className="btn btn-sec" style={{ marginTop: 8 }} onClick={() => csv(`utilidades_${anio}.xlsx`, [['DNI', 'Trabajador', 'Días', 'Remuneraciones', 'Por días', 'Por remuneración', 'Total', 'Tope aplicado'], ...o.filas.map((f: any) => [f.dni, f.nombre, f.dias, f.remuneraciones, f.por_dias, f.por_remuneracion, f.total, f.excede_tope ? 'Sí' : 'No'])])}>⬇ Excel</button>
      </>}
    </div>)
}
