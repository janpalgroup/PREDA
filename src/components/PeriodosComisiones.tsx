'use client'
import { useMemo, useState } from 'react'
import { S } from '@/components/RrhhUi'
import { fechaPago } from '@/lib/comisiones'
import { dmy, nombreCompleto, filasDetalle, IC, finDeMes } from '@/lib/comisiones-detalle'
import { hojaDetalle } from '@/lib/comisiones-xlsx'
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const hoy = () => new Date(new Date().getTime() - 5 * 3600e3).toISOString().substring(0, 10)
const r2 = (n: number) => Math.round(n * 100) / 100
// Periodo = quincena en que ENTRÓ la minuta (1 al día de corte → se paga a fin de mes; después del corte → se paga el día fijado del mes siguiente).
export default function PeriodosComisiones({ vs, tr, proy, emps, igv, modo, esquema }: { vs: any[]; tr: any[]; proy: any[]; emps: any[]; igv: number; modo?: string; esquema: any }) {
  const corte = Number(esquema?.corte_dia ?? 15), pdia = Number(esquema?.pago_dia_siguiente ?? 15)
  const nombres: Record<string, string> = {}; emps.forEach(e => nombres[e.id] = nombreCompleto(e))
  const puestos: Record<string, string> = {}; emps.forEach(e => puestos[e.id] = e.puesto_comercial || 'asesor')
  const filas = useMemo(() => filasDetalle(vs, tr, proy, nombres, igv, puestos, vs, modo), [vs, tr, proy, emps, igv, modo])   // eslint-disable-line react-hooks/exhaustive-deps
  const [anio, setAnio] = useState(hoy().substring(0, 4)); const [abierto, setAbierto] = useState<string>(''); const [soloPend, setSoloPend] = useState(false)
  const periodos = useMemo(() => {
    const m: Record<string, { clave: string; ini: string; fin: string; pago: string; filas: any[] }> = {}
    for (const f of filas) {
      const ym = f.fecha_minuta.substring(0, 7), d = Number(f.fecha_minuta.substring(8, 10)), q1 = d <= corte
      const clave = ym + (q1 ? '-1' : '-2')
      if (!m[clave]) m[clave] = { clave, ini: q1 ? ym + '-01' : ym + '-' + String(corte + 1).padStart(2, '0'), fin: q1 ? ym + '-' + String(corte).padStart(2, '0') : finDeMes(ym), pago: fechaPago(f.fecha_minuta, { corte_dia: corte, pago_dia_siguiente: pdia }), filas: [] }
      m[clave].filas.push(f)
    }
    return Object.values(m).sort((a, b) => b.clave.localeCompare(a.clave)).map(p => {
      const pagos = p.filas.flatMap(f => f.pagos), total = r2(pagos.reduce((s: number, x: any) => s + x.monto, 0)), pagado = r2(pagos.filter((x: any) => x.pagado).reduce((s: number, x: any) => s + x.monto, 0))
      const propias = p.filas.filter(f => f.propia)
      const estado = total > 0 && pagado >= total ? 'Pagado' : p.pago < hoy() ? 'Vencido' : 'Por pagar'
      const personas: Record<string, { n: string; minutas: number; monto: number; com: number; pag: number }> = {}
      for (const f of p.filas) { const n = String(f.valores[IC.persona]); const x = personas[n] || (personas[n] = { n, minutas: 0, monto: 0, com: 0, pag: 0 }); if (f.propia) { x.minutas++; x.monto += Number(f.valores[IC.minuta] || 0) }; x.com += f.pagos.reduce((s: number, t: any) => s + t.monto, 0); x.pag += f.pagos.filter((t: any) => t.pagado).reduce((s: number, t: any) => s + t.monto, 0) }
      return { ...p, minutas: propias.length, monto: r2(propias.reduce((s, f) => s + Number(f.valores[IC.minuta] || 0), 0)), total, pagado, pendiente: r2(total - pagado), estado, personas: Object.values(personas).sort((a, b) => b.com - a.com) }
    })
  }, [filas, corte, pdia])
  const anios = Array.from(new Set([hoy().substring(0, 4), ...periodos.map(p => p.clave.substring(0, 4))])).sort().reverse()
  const lista = periodos.filter(p => p.clave.startsWith(anio) && (!soloPend || p.estado !== 'Pagado'))
  const titulo = (p: any) => (p.clave.endsWith('-1') ? '1.ª quincena' : '2.ª quincena') + ' de ' + MES[Number(p.clave.substring(5, 7)) - 1] + ' ' + p.clave.substring(0, 4)
  const color = (e: string) => e === 'Pagado' ? 'var(--ok)' : e === 'Vencido' ? 'var(--err)' : 'var(--warn)'
  const descargar = async (p: any) => { const m: any = await import('write-excel-file/browser'); const w = m.default || m; const h = hojaDetalle(p.filas, 'Periodo ' + dmy(p.ini) + ' al ' + dmy(p.fin) + ' · pago ' + dmy(p.pago), p.total, modo); await w(h.data, h.opciones).toFile('comisiones_periodo_' + p.ini + '_a_' + p.fin + '.xlsx') }
  return <div className="card">
    <div className="card-title">Comisiones por periodo</div>
    <div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 10, lineHeight: 1.6 }}>Cada periodo agrupa las minutas por la quincena en que ingresaron. Las minutas del <b>1 al {corte}</b> se pagan a <b>fin de mes</b>; las del <b>{corte + 1} a fin de mes</b>, el <b>{pdia}</b> del mes siguiente.</div>
    <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12 }}>
      <label style={{ margin: 0, fontSize: 12 }}>Año <select value={anio} onChange={e => setAnio(e.target.value)} style={{ width: 'auto' }}>{anios.map(a => <option key={a}>{a}</option>)}</select></label>
      <label className="chk" style={{ margin: 0 }}><input type="checkbox" checked={soloPend} onChange={e => setSoloPend(e.target.checked)} style={{ width: 'auto' }} />Solo periodos por pagar o vencidos</label>
    </div>
    {!lista.length && <div className="empty">No hay periodos con minutas en {anio}</div>}
    <div style={{ display: 'grid', gap: 10 }}>{lista.map(p => { const ab = abierto === p.clave
      return <div key={p.clave} style={{ border: '1px solid var(--border)', borderLeft: '4px solid ' + color(p.estado), borderRadius: 10, background: 'var(--surface)' }}>
        <div onClick={() => setAbierto(ab ? '' : p.clave)} style={{ cursor: 'pointer', display: 'grid', gridTemplateColumns: 'minmax(190px,1.4fr) repeat(auto-fit,minmax(110px,1fr))', gap: 10, padding: '10px 14px', alignItems: 'center' }}>
          <div><div style={{ fontWeight: 700, fontSize: 14 }}>{titulo(p)}</div><div style={{ fontSize: 11.5, color: 'var(--text-3)' }}>Minutas del {dmy(p.ini)} al {dmy(p.fin)}</div><div style={{ fontSize: 11.5 }}>Fecha de pago: <b>{dmy(p.pago)}</b></div></div>
          <div><div style={{ fontSize: 10, color: 'var(--text-3)' }}>MINUTAS</div><b>{p.minutas}</b> <span style={{ fontSize: 11, color: 'var(--text-3)' }}>· {S(p.monto)}</span></div>
          <div><div style={{ fontSize: 10, color: 'var(--text-3)' }}>COMISIONES</div><b>{S(p.total)}</b></div>
          <div><div style={{ fontSize: 10, color: 'var(--text-3)' }}>PAGADO</div><b style={{ color: 'var(--ok)' }}>{S(p.pagado)}</b></div>
          <div><div style={{ fontSize: 10, color: 'var(--text-3)' }}>POR PAGAR</div><b>{S(p.pendiente)}</b></div>
          <div style={{ textAlign: 'right' }}><span style={{ fontSize: 11, fontWeight: 700, color: color(p.estado), border: '1px solid ' + color(p.estado), borderRadius: 12, padding: '2px 10px' }}>{p.estado.toUpperCase()}</span> <span style={{ fontSize: 16 }}>{ab ? '▾' : '▸'}</span></div>
        </div>
        {ab && <div style={{ padding: '0 14px 14px' }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 8 }}><button className="btn btn-sec" onClick={() => descargar(p)}>⬇ Excel del periodo</button></div>
          <div style={{ overflow: 'auto', maxHeight: 420 }}><table className="tabla" style={{ width: '100%', fontSize: 12.5 }}>
            <thead><tr><th style={{ textAlign: 'left' }}>Persona</th><th style={{ textAlign: 'center' }}>Minutas propias</th><th style={{ textAlign: 'right' }}>Monto de minutas</th><th style={{ textAlign: 'right' }}>Comisión</th><th style={{ textAlign: 'right' }}>Pagado</th><th style={{ textAlign: 'right' }}>Por pagar</th></tr></thead>
            <tbody>{p.personas.map(x => <tr key={x.n}><td>{x.n}</td><td style={{ textAlign: 'center' }}>{x.minutas || '—'}</td><td style={{ textAlign: 'right' }}>{x.minutas ? S(x.monto) : '—'}</td><td style={{ textAlign: 'right', fontWeight: 600 }}>{S(r2(x.com))}</td><td style={{ textAlign: 'right' }}>{S(r2(x.pag))}</td><td style={{ textAlign: 'right' }}>{S(r2(x.com - x.pag))}</td></tr>)}
              <tr style={{ fontWeight: 700, borderTop: '2px solid var(--border)' }}><td>TOTAL</td><td style={{ textAlign: 'center' }}>{p.minutas}</td><td style={{ textAlign: 'right' }}>{S(p.monto)}</td><td style={{ textAlign: 'right' }}>{S(p.total)}</td><td style={{ textAlign: 'right' }}>{S(p.pagado)}</td><td style={{ textAlign: 'right' }}>{S(p.pendiente)}</td></tr></tbody>
          </table></div>
          <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 6 }}>Para ver cada minuta con todas sus columnas use «Ventas / minutas» o el Excel del periodo.</div>
        </div>}
      </div> })}</div>
  </div>
}
