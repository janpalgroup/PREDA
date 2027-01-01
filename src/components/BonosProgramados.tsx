'use client'
import { useEffect, useState } from 'react'
import { api, Tabla, S, nom } from '@/components/RrhhUi'
import { MonedaInput } from '@/components/Campos'
import { PERIODICIDADES, META_TIPOS, bonoCorresponde, tipoRemuneracion } from '@/lib/bonos'
const VACIO = { meta_tipo: 'ninguna', meta_valor: 0, escalas: [{ desde: 100, pct: 100 }], empleado_id: '', concepto: '', monto: 0, periodicidad: 'anual', desde: new Date().toISOString().substring(0, 7) + '-01', hasta: '', afecto: true, activo: true }
// Bonos programados (mensual, trimestral, semestral, anual o único): entran solos a la planilla mensual del mes que toque.
export default function BonosProgramados({ emps, periodo, onCambio }: { emps: any[]; periodo: string; onCambio: () => void }) {
  const [res, setRes] = useState<any[]>([]); const [logros, setLogros] = useState<Record<string, string>>({})
  const cargarRes = () => api('bonos-resultados').then(setRes).catch(() => {})
  const [lista, setLista] = useState<any[]>([]); const [f, setF] = useState<any>(null); const [msg, setMsg] = useState('')
  const cargar = () => api('bonos').then(setLista).catch(e => setMsg(e.message))
  useEffect(() => { cargar(); cargarRes() }, [])
  const activos = emps.filter(e => e.estado === 'activo')
  const guardar = async () => {
    setMsg(''); try {
      const b = { ...f, hasta: f.hasta || null, desde: String(f.desde).substring(0, 7) + '-01' }
      await api('bonos', f.id ? 'PUT' : 'POST', b); setF(null); await cargar(); onCambio(); setMsg('✅ Bono guardado. Recalcule la planilla del mes para que se incluya.')
    } catch (e: any) { setMsg(e.message) }
  }
  const quitar = async (id: string) => { if (!confirm('¿Eliminar este bono programado? Las planillas ya cerradas no cambian.')) return; try { await api('bonos', 'DELETE', null, '?id=' + id); await cargar() } catch (e: any) { setMsg(e.message) } }
  return (
    <div className="card" style={{ marginTop: 14 }}>
      <div className="card-title">Bonos programados (sueldo fijo + bonos)</div>
      <div style={{ fontSize: 12, color: 'var(--text-3)', lineHeight: 1.6, marginBottom: 10 }}>Programe bonos mensuales, trimestrales, semestrales, anuales o únicos por empleado: se suman solos a la planilla del mes que corresponda. Para un bono especial puntual use «Ajustes» en la boleta de la planilla.</div>
      {msg && <div className="info-box" style={{ marginBottom: 8 }}>{msg}</div>}
      {f ? <div className="g3" style={{ gap: 8, marginBottom: 10 }}>
        <label>Empleado<select value={f.empleado_id} onChange={e => setF({ ...f, empleado_id: e.target.value })}><option value="">—</option>{activos.map(e => <option key={e.id} value={e.id}>{nom(e)} · {tipoRemuneracion(e) === 'fijo' ? 'fijo' : 'comercial'}</option>)}</select></label>
        <label>Concepto<input value={f.concepto} placeholder="Ej.: Bono por desempeño" onChange={e => setF({ ...f, concepto: e.target.value })} /></label>
        <label>Monto (S/)<MonedaInput value={f.monto} onChange={e => setF({ ...f, monto: Number(e.target.value) })} /></label>
        <label>Periodicidad<select value={f.periodicidad} onChange={e => setF({ ...f, periodicidad: e.target.value })}>{Object.entries(PERIODICIDADES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Primer pago (mes)<input type="month" value={String(f.desde).substring(0, 7)} onChange={e => setF({ ...f, desde: e.target.value + '-01' })} /></label>
        <label>Hasta (opcional)<input type="month" value={f.hasta ? String(f.hasta).substring(0, 7) : ''} onChange={e => setF({ ...f, hasta: e.target.value ? e.target.value + '-01' : '' })} /></label>
        <label>Condición (meta)<select value={f.meta_tipo || 'ninguna'} onChange={e => setF({ ...f, meta_tipo: e.target.value })}>{Object.entries(META_TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        {(f.meta_tipo === 'ventas_cant' || f.meta_tipo === 'ventas_monto') && <label>Valor de la meta<MonedaInput value={f.meta_valor || 0} onChange={e => setF({ ...f, meta_valor: Number(e.target.value) })} /></label>}
        {(f.meta_tipo || 'ninguna') !== 'ninguna' && <div style={{ gridColumn: '1 / -1' }}><div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 4 }}>Escala de pago: según el % de cumplimiento de la meta se paga un % del monto del bono. Mida ventas en el periodo (mes, trimestre, semestre o año según la periodicidad).</div>
          {(f.escalas || []).map((x: any, i: number) => <div key={i} style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 4 }}>Si cumple ≥ <input type="number" style={{ width: 80 }} value={x.desde} onChange={e => { const a = [...f.escalas]; a[i] = { ...x, desde: Number(e.target.value) }; setF({ ...f, escalas: a }) }} /> % paga <input type="number" style={{ width: 80 }} value={x.pct} onChange={e => { const a = [...f.escalas]; a[i] = { ...x, pct: Number(e.target.value) }; setF({ ...f, escalas: a }) }} /> % del bono {f.escalas.length > 1 && <button className="btn btn-sec" onClick={() => setF({ ...f, escalas: f.escalas.filter((_: any, k: number) => k !== i) })}>✕</button>}</div>)}
          <button className="btn btn-sec" onClick={() => setF({ ...f, escalas: [...(f.escalas || []), { desde: 80, pct: 50 }] })}>+ Tramo</button></div>}
        <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={f.afecto !== false} onChange={e => setF({ ...f, afecto: e.target.checked })} /> Afecto a descuentos de ley</label>
        <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={f.activo !== false} onChange={e => setF({ ...f, activo: e.target.checked })} /> Activo</label>
        <div className="btn-row" style={{ alignSelf: 'end' }}><button className="btn btn-primary" onClick={guardar}>Guardar</button><button className="btn btn-sec" onClick={() => setF(null)}>Cancelar</button></div>
      </div> : <button className="btn btn-primary" style={{ marginBottom: 10 }} onClick={() => setF({ ...VACIO })}>+ Nuevo bono programado</button>}
      {(() => { const pend = lista.filter(b => b.meta_tipo === 'manual' && bonoCorresponde(b, periodo)); return pend.length > 0 && <div className="info-box" style={{ marginBottom: 10 }}><b>Resultados de metas manuales de {periodo}</b> (sin resultado el bono no se paga)
        {pend.map(b => { const r = res.find(x => x.bono_id === b.id && x.periodo === periodo); return <div key={b.id} style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 6, flexWrap: 'wrap' }}><span style={{ minWidth: 220 }}>{nom(emps.find(e => e.id === b.empleado_id))} · {b.concepto}</span>
          <input type="number" style={{ width: 90 }} placeholder="% logrado" value={logros[b.id] ?? (r ? String(r.logro) : '')} onChange={e => setLogros({ ...logros, [b.id]: e.target.value })} />
          <button className="btn btn-sec" onClick={async () => { try { await api('bonos-resultados', 'POST', { bono_id: b.id, periodo, logro: Number(logros[b.id] ?? r?.logro) }); await cargarRes(); setMsg('✅ Resultado guardado. Recalcule la planilla.') } catch (e: any) { setMsg(e.message) } }}>Guardar</button></div> })}</div> })()}
      <Tabla cols={['Empleado', 'Concepto', 'Monto', 'Meta', 'Periodicidad', 'Desde', 'Hasta', 'Estado', '']} vacio="Aún no hay bonos programados." filas={lista.map(b => [nom(emps.find(e => e.id === b.empleado_id)), b.concepto, S(b.monto), (b.meta_tipo && b.meta_tipo !== 'ninguna') ? (META_TIPOS[b.meta_tipo].split(' (')[0] + (b.meta_valor ? ' · ' + b.meta_valor : '')) : 'Sin condición', PERIODICIDADES[b.periodicidad], String(b.desde).substring(0, 7), b.hasta ? String(b.hasta).substring(0, 7) : '—', b.activo === false ? 'Inactivo' : 'Activo',
        <div style={{ display: 'flex', gap: 4 }}><button className="btn btn-sec" onClick={() => setF({ ...b, hasta: b.hasta || '' })}>Editar</button><button className="btn btn-sec" onClick={() => quitar(b.id)}>Eliminar</button></div>])} />
    </div>)
}
