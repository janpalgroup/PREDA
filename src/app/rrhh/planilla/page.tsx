'use client'
import ControlPagos from '@/components/ControlPagos'
import PlamePaquete from '@/components/PlamePaquete'
import Presupuesto from '@/components/Presupuesto'
import Prestamos from '@/components/Prestamos'
import Utilidades from '@/components/Utilidades'
import BonosProgramados from '@/components/BonosProgramados'
import { aVista } from '@/lib/fecha'
import { MonedaInput } from '@/components/Campos'
import { useEffect, useState } from 'react'
import { api, Pagina, Tabla, S, mesActual, nom, csv, Aviso, Kpi } from '@/components/RrhhUi'
export default function Planilla() {
  const [per, setPer] = useState(mesActual()); const [tipo, setTipo] = useState('mensual'); const [d, setD] = useState<any>({ planilla: null, lineas: [] }); const [emps, setEmps] = useState<any[]>([])
  const [msg, setMsg] = useState(''); const [boleta, setBoleta] = useState<any>(null); const [aj, setAj] = useState<any>(null); const [emp, setEmp] = useState<any>({}); const [busy, setBusy] = useState(false)
  const cargar = () => api('planilla', 'GET', null, `?periodo=${per}&tipo=${tipo}`).then(setD).catch(e => setMsg(e.message))
  useEffect(() => { api('empleados').then(l => { const m: any = {}; l.forEach((e: any) => m[e.id] = e); setEmp(m); setEmps(l) }) }, [])
  useEffect(() => { cargar() }, [per, tipo])
  const calc = async () => { setBusy(true); setMsg(''); try { await api('planilla', 'POST', { periodo: per, tipo }); await cargar(); setMsg('Planilla calculada') } catch (e: any) { setMsg(e.message) } setBusy(false) }
  const pl = d.planilla, cerrada = pl?.estado === 'cerrada'
  const exportarPlame = () => csv(`apoyo_PLAME_${tipo}_${per}.csv`, [['Tipo doc', 'N.º doc', 'Apellidos', 'Nombres', 'Remuneración computable', 'Total ingresos', 'Descuento AFP/ONP', 'Retención 5.ª', 'Total descuentos', 'Neto', 'Aporte EsSalud empleador'], ...d.lineas.map((l: any) => { const e = emp[l.empleado_id] || {}; const dt = l.detalle || {}; const des = Number(dt.descuento_pension || 0); return ['DNI', e.dni, e.apellidos, e.nombres, dt.ingreso_afecto_mes ?? '', dt.total_ingresos ?? l.neto, des, dt.quinta?.retencion_total ?? 0, dt.total_descuentos ?? 0, l.neto, (dt.aportes_empleador || []).reduce((s: number, x: any) => s + Number(x.monto || 0), 0)] })])
  const abonos = () => csv(`abonos_banco_${tipo}_${per}.xlsx`, [['DNI', 'Trabajador', 'Banco', 'N.º de cuenta / CCI', 'Neto a abonar', 'Observación'], ...d.lineas.map((l: any) => { const e = emp[l.empleado_id] || {}; return [e.dni, nom(e), e.banco || '', e.cuenta || '', l.neto, e.cuenta ? '' : 'Falta cuenta bancaria'] })])
  const exportar = () => csv(`planilla_${tipo}_${per}.csv`, [['DNI', 'Empleado', 'Ingresos', 'Descuentos', 'Neto', 'EsSalud empleador'], ...d.lineas.map((l: any) => [emp[l.empleado_id]?.dni, nom(emp[l.empleado_id]), l.detalle.total_ingresos ?? l.neto, l.detalle.total_descuentos ?? 0, l.neto, (l.detalle.aportes_empleador || []).reduce((s: number, x: any) => s + x.monto, 0)])])
  if (boleta) { const e = emp[boleta.empleado_id] || {}, x = boleta.detalle
    return <div><div className="no-print" style={{ padding: 14 }}><button className="btn btn-sec" onClick={() => setBoleta(null)}>← Volver</button> <button className="btn btn-primary" onClick={() => window.print()}>🖨 Imprimir / PDF</button></div>
      <div className="hoja vista" style={{ maxWidth: 800, margin: '0 auto', padding: 30, background: '#fff', color: '#111', fontSize: 12 }}>
        <div style={{ textAlign: 'center', fontWeight: 800, fontSize: 16 }}>BOLETA DE PAGO — {tipo.toUpperCase()} {per}</div>
        <table style={{ width: '100%', margin: '12px 0', fontSize: 12 }}><tbody><tr><td><b>Trabajador:</b> {nom(e)}</td><td><b>DNI:</b> {e.dni}</td></tr><tr><td><b>Cargo:</b> {e.cargo}</td><td><b>Ingreso:</b> {aVista(e.fecha_ingreso)}</td></tr><tr><td><b>Pensión:</b> {x.pension || e.pension}</td><td><b>Días laborados:</b> {x.dias ?? ''}</td></tr></tbody></table>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <div><b>INGRESOS</b>{(x.ingresos || []).map((l: any, i: number) => <div key={i} style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #ddd' }}><span>{l.concepto}</span><span>{S(l.monto)}</span></div>)}</div>
          <div><b>DESCUENTOS</b>{(x.descuentos || []).map((l: any, i: number) => <div key={i} style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #ddd' }}><span>{l.concepto}</span><span>{S(l.monto)}</span></div>)}</div></div>
        <div style={{ marginTop: 14, fontWeight: 800, fontSize: 14, textAlign: 'right' }}>Total ingresos {S(x.total_ingresos ?? boleta.neto)} · Descuentos {S(x.total_descuentos)} · NETO A PAGAR {S(boleta.neto)}</div>
        <div style={{ marginTop: 10 }}><b>APORTES DEL EMPLEADOR</b> {(x.aportes_empleador || []).map((l: any) => `${l.concepto}: ${S(l.monto)}`).join(' · ') || '—'}</div>
        {x.nota && <div style={{ marginTop: 10, fontSize: 10, color: '#555' }}>{x.nota}</div>}
        <div style={{ marginTop: 50, display: 'flex', justifyContent: 'space-between' }}><span>______________<br />EMPLEADOR</span><span>______________<br />TRABAJADOR</span></div></div></div> }
  return <Pagina titulo="Planilla y boletas de pago" sub="Cálculo según normativa peruana: ONP/AFP, EsSalud, 5.ª categoría, gratificaciones y CTS" acciones={<>
    <input type="month" value={per} onChange={e => setPer(e.target.value)} /><select value={tipo} onChange={e => setTipo(e.target.value)}><option value="mensual">Planilla mensual</option><option value="gratificacion">Gratificación (Jul/Dic)</option><option value="cts">CTS (May/Nov)</option></select>
    <button className="btn btn-primary" onClick={calc} disabled={busy || cerrada}>{busy ? 'Calculando…' : pl ? 'Recalcular' : 'Calcular'}</button>
    {pl && <><button className="btn btn-sec" onClick={exportar}>⬇ Excel</button><button className="btn btn-sec" title="Archivo Excel con banco, cuenta y neto de cada trabajador para el abono masivo" onClick={abonos}>⬇ Abonos al banco</button><button className="btn btn-sec" title="Hoja de apoyo con los datos para digitar en PLAME (no es el archivo oficial .rem)" onClick={exportarPlame}>Apoyo PLAME</button></>}
    {pl && <button className={cerrada ? 'btn btn-sec' : 'btn btn-ok'} onClick={async () => { await api('planilla-estado', 'POST', { id: pl.id, estado: cerrada ? 'abierta' : 'cerrada' }); cargar() }}>{cerrada ? 'Reabrir' : 'Cerrar planilla'}</button>}</>}>
    <Aviso />{msg && <div className="info-box" style={{ marginBottom: 10 }}>{msg}</div>}
    {pl && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 10, marginBottom: 14 }}><Kpi l="Trabajadores" v={pl.totales?.empleados} href="/rrhh/empleados" /><Kpi l="Ingresos" v={S(pl.totales?.ingresos)} /><Kpi l="Descuentos" v={S(pl.totales?.descuentos)} c="#e84040" /><Kpi l="Neto a pagar" v={S(pl.totales?.neto)} c="var(--ok)" /><Kpi l="Aportes empleador" v={S(pl.totales?.aportes_empleador)} c="#e8a31e" /><Kpi l="Estado" v={pl.estado} /></div>}
    <div className="card">{!pl ? <div className="empty">Aún no se calculó la planilla de este periodo. Registre la asistencia y presione "Calcular".</div> :
      <Tabla cols={['Empleado', 'Ingresos', 'Descuentos', 'Neto', '5.ª cat.', 'Pensión', '']} filas={d.lineas.map((l: any) => [nom(emp[l.empleado_id]), S(l.detalle.total_ingresos ?? l.neto), S(l.detalle.total_descuentos), <b>{S(l.neto)}</b>, S(l.detalle.quinta?.retencion_total), S(l.detalle.descuento_pension),
        <div style={{ display: 'flex', gap: 4 }}><button className="btn btn-sec" onClick={() => setBoleta(l)}>Boleta</button>{tipo === 'mensual' && !cerrada && <button className="btn btn-sec" onClick={() => setAj({ l, a: [...(l.ajustes || [])] })}>Ajustes</button>}</div>])} />}</div>
    {aj && <div className="modal-fondo no-print"><div className="card" style={{ width: 460, padding: 20 }}><div className="card-title">Bonos / descuentos — {nom(emp[aj.l.empleado_id])}</div>
      {aj.a.map((x: any, i: number) => <div key={i} style={{ display: 'flex', gap: 4, marginBottom: 6 }}><input value={x.concepto} placeholder="Concepto" onChange={e => { const a = [...aj.a]; a[i] = { ...x, concepto: e.target.value }; setAj({ ...aj, a }) }} /><MonedaInput style={{ width: 120 }} value={x.monto} onChange={e => { const a = [...aj.a]; a[i] = { ...x, monto: Number(e.target.value) }; setAj({ ...aj, a }) }} /><select value={x.tipo} onChange={e => { const a = [...aj.a]; a[i] = { ...x, tipo: e.target.value }; setAj({ ...aj, a }) }}><option value="ingreso">Ingreso afecto</option><option value="descuento">Descuento</option></select><button className="btn btn-sec" onClick={() => setAj({ ...aj, a: aj.a.filter((_: any, j: number) => j !== i) })}>✕</button></div>)}
      <button className="btn btn-sec" onClick={() => setAj({ ...aj, a: [...aj.a, { concepto: '', monto: 0, tipo: 'ingreso', afecto: true }] })}>+ Agregar</button>
      <div className="btn-row" style={{ marginTop: 12 }}><button className="btn btn-primary" onClick={async () => { await api('ajuste', 'POST', { planilla_id: pl.id, empleado_id: aj.l.empleado_id, ajustes: aj.a }); setAj(null); await calc() }}>Guardar y recalcular</button><button className="btn btn-sec" onClick={() => setAj(null)}>Cancelar</button></div></div></div>}
    {tipo === 'mensual' && <BonosProgramados emps={emps} periodo={per} onCambio={() => {}} />}
    <Prestamos emps={emps} />
    {tipo === 'mensual' && <ControlPagos periodo={per} version={Math.round((d?.lineas || []).reduce((s: number, l: any) => s + Number(l.neto || 0), 0) * 100) + (d?.lineas?.length || 0)} />}
    {tipo === 'mensual' && <PlamePaquete periodo={per} planilla={pl} lineas={d.lineas} emps={emp} />}
    <Presupuesto anio={Number(per.substring(0, 4))} />
    <Utilidades />
  </Pagina>
}
