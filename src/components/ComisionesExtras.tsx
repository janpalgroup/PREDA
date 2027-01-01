'use client'
import { useEffect, useState } from 'react'
import { S, nomC as nom } from '@/components/RrhhUi'
const norm = (s: any) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()

// Panel de metas del mes: avance de cada proyecto/producto contra su cuota.
export function MetasMes({ vs, proy, mes }: { vs: any[]; proy: any[]; mes: string }) {
  const filas = proy.map(p => {
    const v = vs.filter(x => !x.anulada && x.proyecto_id === p.id && String(x.fecha_minuta).startsWith(mes))
    const n = v.length, monto = v.reduce((s, x) => s + Number(x.precio_minuta || 0), 0)
    const cv = Number(p.cuota_ventas) || 0, cm = Number(p.cuota_monto) || 0
    const pct = Math.max(cv ? n / cv : 0, cm ? monto / cm : 0)
    return { p, n, monto, cv, cm, pct, sin: !cv && !cm }
  }).sort((a, b) => b.pct - a.pct)
  return <div className="card"><div className="card-title">Metas del mes {mes}</div>
    {!filas.length && <div className="info-box">Aún no hay proyectos/productos con cuota. Configúrelos en ⚙ Configuración → Proyectos y cuotas.</div>}
    <div style={{ display: 'grid', gap: 10 }}>{filas.map(({ p, n, monto, cv, cm, pct, sin }) => <div key={p.id} style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}><b>{p.nombre}</b><span style={{ fontSize: 12 }}>{pct >= 1 ? '✅ Meta cumplida: los bonos de meta se activan' : sin ? 'Sin cuota (bonos manuales)' : 'Falta ' + (cv ? Math.max(cv - n, 0) + ' venta(s)' : S(Math.max(cm - monto, 0)))}</span></div>
      <div style={{ fontSize: 12, margin: '4px 0' }}>{n} venta(s) · {S(monto)}{cv ? ' · cuota ' + cv + ' ventas' : ''}{cm ? ' · cuota ' + S(cm) : ''}</div>
      {!sin && <div style={{ background: '#E5E7EB', borderRadius: 6, height: 10 }}><div style={{ width: Math.min(pct * 100, 100) + '%', background: pct >= 1 ? '#16A34A' : '#2563EB', height: 10, borderRadius: 6 }} /></div>}
    </div>)}</div></div>
}

// Bitácora de auditoría de la empresa (solo administración).
export function Bitacora() {
  const [f, setF] = useState<any[]>([]); const [m, setM] = useState('')
  useEffect(() => { fetch('/api/rrhh/com/auditoria').then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.error); setF(j) }).catch(e => setM(e.message)) }, [])
  return <div className="card"><div className="card-title">Bitácora de cambios (últimos 300)</div>{m && <div className="info-box">{m}</div>}
    <div style={{ overflow: 'auto', maxHeight: 520 }}><table className="tabla" style={{ width: '100%', fontSize: 12 }}><thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Detalle</th></tr></thead><tbody>{f.map((x, i) => <tr key={i}><td>{new Date(x.created_at).toLocaleString('es-PE', { timeZone: 'America/Lima' })}</td><td>{x.usuario_nombre || '—'}</td><td>{x.accion}</td><td style={{ maxWidth: 360, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={JSON.stringify(x.detalle || {})}>{x.detalle ? JSON.stringify(x.detalle) : ''}</td></tr>)}</tbody></table></div></div>
}

const COLS: Record<string, string[]> = { fecha: ['fecha', 'fecha minuta', 'fecha de minuta'], proyecto: ['proyecto', 'producto'], cliente: ['cliente', 'nombre del cliente'], unidad: ['unidad', 'departamento', 'plan', 'lote'], precio: ['precio', 'monto', 'monto de minuta', 'precio minuta', 'valor'], vendedor: ['asesor', 'vendedor', 'asesor o supervisor', 'nombre del asesor'] }
const aISO = (v: any): string => { if (v instanceof Date) return new Date(v.getTime() + 12 * 3600e3).toISOString().substring(0, 10); const s = String(v ?? '').trim(); let m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/); if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[0] : '' }
// Importa ventas/minutas desde Excel: reconoce columnas por su nombre y valida antes de guardar.
export function ImportarVentas({ emps, proy, canalDef, onListo }: { emps: any[]; proy: any[]; canalDef?: string; onListo: () => void }) {
  const [filas, setFilas] = useState<any[]>([]); const [m, setM] = useState(''); const [ocup, setOcup] = useState(false)
  const leer = async (file: File) => {
    try {
      setM(''); const mod: any = await import('read-excel-file/browser'); const rows: any[][] = await mod.readSheet(file)
      const h = (rows[0] || []).map(norm); const idx: Record<string, number> = {}
      Object.entries(COLS).forEach(([k, sin]) => { idx[k] = h.findIndex(x => sin.map(norm).includes(x)) })
      if (idx.fecha < 0 || idx.precio < 0 || idx.vendedor < 0) throw new Error('El Excel necesita al menos las columnas: Fecha, Monto/Precio y Asesor (fila 1 = encabezados).')
      const res = rows.slice(1).filter(r => r.some(c => c != null && c !== '')).map((r, i) => {
        const err: string[] = []; const g = (k: string) => idx[k] >= 0 ? r[idx[k]] : ''
        const fecha = aISO(g('fecha')); if (!fecha) err.push('fecha inválida')
        const precio = Number(String(g('precio')).replace(/[^0-9.\-]/g, '')); if (!(precio > 0)) err.push('monto inválido')
        const nv = norm(g('vendedor')); const e = emps.filter(x => { const a = norm(nom(x)), b = norm(x.apellidos + ' ' + x.nombres); return nv && (a === nv || b === nv) })
        if (e.length !== 1) err.push(e.length ? 'asesor repetido' : 'asesor no encontrado')
        const np = norm(g('proyecto')); const pr = np ? proy.find(x => norm(x.nombre) === np) : null; if (np && !pr) err.push('proyecto no encontrado')
        return { n: i + 2, err, venta: { fecha_minuta: fecha, precio_minuta: precio, vendedor_id: e[0]?.id, proyecto_id: pr?.id || null, canal: pr?.canal || canalDef || 'exclusivo', unidad: String(g('unidad') ?? ''), cliente: String(g('cliente') ?? ''), inicial_completa: true }, vista: [fecha, String(g('cliente') ?? ''), S(precio), String(g('vendedor') ?? '')] }
      })
      setFilas(res)
    } catch (e: any) { setM(e.message) }
  }
  const guardar = async () => {
    setOcup(true); let ok = 0; const mal: string[] = []
    for (const f of filas.filter(x => !x.err.length)) { const r = await fetch('/api/rrhh/com/ventas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f.venta) }); if (r.ok) ok++; else mal.push('fila ' + f.n + ': ' + ((await r.json()).error || 'error')) }
    setOcup(false); setM(`✅ ${ok} venta(s) importadas.` + (mal.length ? ' ⚠ ' + mal.join(' · ') : '')); setFilas([]); onListo()
  }
  const buenas = filas.filter(x => !x.err.length).length
  return <div className="card"><div className="card-title">Importar ventas desde Excel</div>
    <div className="info-box" style={{ marginBottom: 8 }}>Suba un .xlsx con encabezados en la fila 1: <b>Fecha, Proyecto, Cliente, Unidad, Monto, Asesor</b> (nombre tal como está en Personal). Se revisa todo antes de guardar; las filas con error se omiten. Los periodos cerrados se rechazan.</div>
    <input type="file" accept=".xlsx" disabled={ocup} onChange={e => { const f = e.target.files?.[0]; if (f) leer(f) }} />
    {m && <div className="info-box" style={{ marginTop: 8 }}>{m}</div>}
    {filas.length > 0 && <><div style={{ margin: '8px 0', fontSize: 13 }}>{buenas} correcta(s) · {filas.length - buenas} con error</div>
      <div style={{ maxHeight: 340, overflow: 'auto' }}><table className="tabla" style={{ width: '100%', fontSize: 12 }}><tbody>{filas.map(f => <tr key={f.n} style={{ background: f.err.length ? '#FEE2E2' : undefined }}><td>{f.n}</td>{f.vista.map((c: string, i: number) => <td key={i}>{c}</td>)}<td>{f.err.join(', ') || 'OK'}</td></tr>)}</tbody></table></div>
      <button className="btn btn-primary" style={{ marginTop: 8 }} disabled={ocup || !buenas} onClick={guardar}>{ocup ? 'Guardando…' : 'Importar ' + buenas + ' venta(s)'}</button></>}
  </div>
}
