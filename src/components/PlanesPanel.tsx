'use client'
import { FechaInput, MonedaInput } from '@/components/Campos'
import { useEffect, useState } from 'react'
// Planes de cobro 100% manuales: el administrador define planes, asigna uno a cada empresa y registra pagos/vencimientos.
const ESTADOS: [string, string][] = [['gratis', 'Gratuito (sin cobro)'], ['activo', 'Activo (pagado)'], ['vencido', 'Vencido'], ['suspendido', 'Suspendido']]
const col = (e: string) => e === 'activo' ? 'var(--ok)' : e === 'gratis' ? 'var(--accent2)' : e === 'vencido' ? 'var(--warn)' : 'var(--err)'
const lim = (v: any) => (v === null || v === undefined ? '∞' : v)
export default function PlanesPanel() {
  const [planes, setPlanes] = useState<any[]>([]); const [emps, setEmps] = useState<any[]>([]); const [err, setErr] = useState(''); const [msg, setMsg] = useState('')
  async function cargar() {
    const r = await fetch('/api/planes', { cache: 'no-store' }); const d = await r.json()
    if (!r.ok) { setErr(d.error || 'Error'); return }
    setErr(''); setPlanes(d.planes); setEmps(d.empresas)
  }
  useEffect(() => { cargar() }, [])
  const setP = (i: number, k: string, v: any) => setPlanes(planes.map((p, j) => j === i ? { ...p, [k]: v } : p))
  const setE = (i: number, k: string, v: any) => setEmps(emps.map((p, j) => j === i ? { ...p, [k]: v } : p))
  async function guardar(body: any) {
    setMsg('Guardando...'); const r = await fetch('/api/planes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); const d = await r.json()
    setMsg(r.ok ? 'Guardado ✓' : 'Error: ' + d.error); if (r.ok) cargar(); setTimeout(() => setMsg(''), 3000)
  }
  return (
    <div className="card" style={{ marginBottom: 18 }}>
      <div className="card-title">💳 Planes y cobros (manual)</div>
      <div style={{ fontSize: 12, color: 'var(--text-3)', lineHeight: 1.7, marginBottom: 10 }}>Hoy todas las empresas están en el plan <b>Gratuito</b> (sin límites). Cuando quieras cobrar: edita los precios y límites, asigna un plan a la empresa, marca <b>Activo</b> al recibir el pago y fija la fecha de vencimiento. Si vence o suspendes, la empresa <b>no puede crear</b> procesos, candidatos ni usuarios, pero <b>nunca se borra su información</b>. Límite vacío = ilimitado.</div>
      {err && <div className="info-box" style={{ color: 'var(--err)', marginBottom: 10 }}>{err}</div>}
      {msg && <div style={{ fontSize: 12, marginBottom: 6, color: msg.startsWith('Error') ? 'var(--err)' : 'var(--ok)' }}>{msg}</div>}
      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-3)', letterSpacing: 1, margin: '8px 0 4px' }}>CATÁLOGO DE PLANES</div>
      {planes.map((p, i) => (
        <div key={p.id || 'n' + i} style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 10, marginBottom: 8 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 8 }}>
            <div className="field"><label>Nombre</label><input value={p.nombre || ''} onChange={e => setP(i, 'nombre', e.target.value)} /></div>
            <div className="field"><label>Precio mensual</label><MonedaInput value={p.precio_mensual ?? 0} onChange={e => setP(i, 'precio_mensual', e.target.value)} /></div>
            <div className="field"><label>Moneda</label><select value={p.moneda || 'PEN'} onChange={e => setP(i, 'moneda', e.target.value)}><option value="PEN">S/ (PEN)</option><option value="USD">US$ (USD)</option></select></div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
            <div className="field"><label>Máx. usuarios</label><input type="number" min="0" placeholder="ilimitado" value={p.max_usuarios ?? ''} onChange={e => setP(i, 'max_usuarios', e.target.value)} /></div>
            <div className="field"><label>Máx. procesos</label><input type="number" min="0" placeholder="ilimitado" value={p.max_procesos ?? ''} onChange={e => setP(i, 'max_procesos', e.target.value)} /></div>
            <div className="field"><label>Máx. candidatos</label><input type="number" min="0" placeholder="ilimitado" value={p.max_candidatos ?? ''} onChange={e => setP(i, 'max_candidatos', e.target.value)} /></div>
          </div>
          <div className="field"><label>Descripción</label><input value={p.descripcion || ''} onChange={e => setP(i, 'descripcion', e.target.value)} /></div>
          <div className="btn-row" style={{ alignItems: 'center' }}>
            <label className="chk"><input type="checkbox" style={{ width: 16 }} checked={p.activo !== false} onChange={e => setP(i, 'activo', e.target.checked)} />Plan disponible</label>
            <button className="btn btn-primary" style={{ fontSize: 12 }} onClick={() => guardar({ accion: 'plan', ...p })}>Guardar plan</button>
          </div>
        </div>
      ))}
      <button className="btn btn-sec" style={{ fontSize: 12, marginBottom: 14 }} onClick={() => setPlanes([...planes, { nombre: '', precio_mensual: 0, moneda: 'PEN', activo: true }])}>+ Nuevo plan</button>
      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-3)', letterSpacing: 1, margin: '8px 0 4px' }}>PLAN DE CADA EMPRESA</div>
      {emps.map((e, i) => {
        const pl = planes.find(p => p.id === e.plan_id)
        return (
          <div key={e.id} style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 10, marginBottom: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
              <b>🏢 {e.nombre}</b>
              <span style={{ fontSize: 11, padding: '2px 9px', borderRadius: 20, border: '1px solid ' + col(e.estado_efectivo), color: col(e.estado_efectivo), fontWeight: 600 }}>{(ESTADOS.find(x => x[0] === e.estado_efectivo) || [0, e.estado_efectivo])[1]}</span>
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 8 }}>Uso: {e.uso?.usuarios} / {lim(pl?.max_usuarios)} usuarios · {e.uso?.procesos} / {lim(pl?.max_procesos)} procesos · {e.uso?.candidatos} / {lim(pl?.max_candidatos)} candidatos</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div className="field"><label>Plan</label><select value={e.plan_id || ''} onChange={x => setE(i, 'plan_id', x.target.value)}><option value="">— sin plan —</option>{planes.filter(p => p.id).map(p => <option key={p.id} value={p.id}>{p.nombre} ({p.moneda === 'USD' ? 'US$' : 'S/'} {p.precio_mensual}/mes)</option>)}</select></div>
              <div className="field"><label>Estado</label><select value={e.plan_estado || 'gratis'} onChange={x => setE(i, 'plan_estado', x.target.value)}>{ESTADOS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
              <div className="field"><label>Vence el</label><FechaInput value={e.plan_vence || ''} onChange={x => setE(i, 'plan_vence', x.target.value)} /></div>
              <div className="field"><label>Último pago</label><FechaInput value={e.plan_ultimo_pago || ''} onChange={x => setE(i, 'plan_ultimo_pago', x.target.value)} /></div>
              <div className="field"><label>Monto pagado</label><MonedaInput value={e.plan_monto ?? ''} onChange={x => setE(i, 'plan_monto', x.target.value)} /></div>
              <div className="field"><label>Nota (medio de pago, factura…)</label><input value={e.plan_nota || ''} onChange={x => setE(i, 'plan_nota', x.target.value)} /></div>
            </div>
            <button className="btn btn-ok" style={{ fontSize: 12 }} onClick={() => guardar({ accion: 'empresa', id: e.id, plan_id: e.plan_id, plan_estado: e.plan_estado || 'gratis', plan_vence: e.plan_vence, plan_ultimo_pago: e.plan_ultimo_pago, plan_monto: e.plan_monto, plan_nota: e.plan_nota })}>Guardar plan de la empresa</button>
          </div>
        )
      })}
    </div>
  )
}
