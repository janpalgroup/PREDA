'use client'
import { Tabla, S, nomC as nom } from '@/components/RrhhUi'
import { aVista } from '@/lib/fecha'
// Avisa qué pagos de comisión están detenidos y por qué (inicial por completar, desembolso por registrar), con la fecha estimada y si ya venció.
export default function PendientesCobro({ tr, vs, emps, editar }: { tr: any[]; vs: any[]; emps: any[]; editar: (id: string) => void }) {
  const en: Record<string, any> = {}; emps.forEach(e => en[e.id] = e); const vm: Record<string, any> = {}; vs.forEach(v => vm[v.id] = v)
  const hoy = new Date().toISOString().substring(0, 10)
  const pend = tr.filter(t => !t.fecha_pago && !t.pagado && vm[t.venta_id] && t.tramo !== 'bono' && t.beneficiario_id === vm[t.venta_id].vendedor_id && Number(t.monto) > 0)
  if (!pend.length) return null
  const est = (txt: string) => (String(txt).match(/est\. (\d{4}-\d{2}-\d{2})/) || [])[1]
  const filas = pend.map(t => { const v = vm[t.venta_id], e = est(t.pendiente || ''); const vencida = !!e && e < hoy
    return [nom(en[v.vendedor_id]), `${v.cliente || 's/cliente'}${v.unidad ? ' · ' + v.unidad : ''}`, t.tramo === 'firma' ? `${t.pct ? '' : ''}Tramo a la firma` : 'Tramo al desembolso', S(t.monto), <span key={t.llave} style={{ color: vencida ? '#f87171' : undefined }}>{t.pendiente}{vencida ? ' — YA VENCIÓ la fecha estimada: verifique con el banco' : ''}</span>, e ? aVista(e) : '—', <button key={t.llave + 'b'} className="btn btn-sec" onClick={() => editar(v.id)}>Registrar / editar</button>] })
  return <div className="card" style={{ marginBottom: 12 }}><div className="card-title">⏳ Pendientes de cobro ({pend.length}) — pagos detenidos por inicial o desembolso</div>
    <div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 8 }}>Cuando la inicial exigida se complete o el banco desembolse, abra la venta y registre el dato: el pago se programa solo según el corte (1–15 a fin de mes, 16 en adelante el 15 siguiente).</div>
    <Tabla cols={['Vendedor', 'Venta', 'Tramo', 'Monto que falta cobrar', 'Qué falta', 'Fecha estimada', '']} filas={filas} /></div>
}
