'use client'
import { useEffect, useState } from 'react'
import { api, Tabla, S } from '@/components/RrhhUi'
// Presupuesto mensual de planilla frente al costo real (ingresos + aportes del empleador de la planilla mensual calculada).
export default function Presupuesto({ anio }: { anio: number }) {
  const [pres, setPres] = useState<any[]>([]); const [pls, setPls] = useState<any[]>([]); const [msg, setMsg] = useState('')
  const cargar = () => { api('presupuesto').then(setPres).catch(e => setMsg(e.message)); api('planillas').then(l => setPls(l.filter((p: any) => p.tipo === 'mensual'))).catch(() => {}) }
  useEffect(() => { cargar() }, [])
  const meses = Array.from({ length: 12 }, (_, i) => `${anio}-${String(i + 1).padStart(2, '0')}`)
  const filas = meses.map(m => { const p = Number(pres.find(x => x.periodo === m)?.monto || 0); const pl = pls.find(x => x.periodo === m); const real = pl ? Number(pl.totales?.ingresos || 0) + Number(pl.totales?.aportes_empleador || 0) : null; const dif = real === null || !p ? null : real - p
    return [m, <input type="number" min={0} style={{ width: 130 }} key={m + p} defaultValue={p} onBlur={async (e: any) => { const v = Number(e.target.value); if (isNaN(v) || v === p) return; try { await api('presupuesto', 'POST', { periodo: m, monto: v }); cargar() } catch (x: any) { setMsg(x.message) } }} />, real === null ? 'Sin calcular' : S(real), dif === null ? '—' : <b style={{ color: dif > 0 ? 'var(--danger,#d33)' : 'var(--ok)' }}>{dif > 0 ? '+' : ''}{S(dif)}</b>] })
  return <div className="card" style={{ marginTop: 14 }}><div className="card-title">Presupuesto de planilla {anio}</div>
    <div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 8 }}>Escriba el presupuesto de cada mes (al salir de la casilla se guarda). Costo real = ingresos + aportes del empleador de la planilla mensual calculada. Rojo = se pasó del presupuesto.</div>
    {msg && <div className="info-box">{msg}</div>}<Tabla cols={['Mes', 'Presupuesto', 'Costo real', 'Diferencia']} filas={filas} /></div>
}
