'use client'
import { useMemo, useState } from 'react'
import { filasReporte, COLUMNAS_REPORTE, filaComoArray, textoReporte } from '@/lib/comisiones-reporte'
import { hojaReporte } from '@/lib/comisiones-xlsx'
import { csv, Kpi, S } from '@/components/RrhhUi'
const num = (n: number) => n ? 'S/ ' + Number(n).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—'
const NUMCOLS = new Set([8, 9, 11, 12, 14, 16, 18])   // columnas monetarias
// Reporte horizontal: una fila por venta y beneficiario. Descargable y enviable por correo / WhatsApp (administración).
export default function ReporteComisiones({ tr, vs, proy, emps, mes, setMes, adm }: { tr: any[]; vs: any[]; proy: any[]; emps: any[]; mes: string; setMes: (m: string) => void; adm: boolean }) {
  const [pid, setPid] = useState(''); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false)
  const filas = useMemo(() => filasReporte(tr, vs.filter(v => !v.anulada), proy, mes, pid || undefined), [tr, vs, proy, mes, pid])
  const total = filas.reduce((s, f) => s + f.total_mes, 0)
  const personas = useMemo(() => { const ids = new Set(filasReporte(tr, vs.filter(v => !v.anulada), proy, mes).map(f => f.beneficiario_id)); return emps.filter(e => ids.has(e.id)) }, [tr, vs, proy, mes, emps])
  const per = emps.find(e => e.id === pid)
  const cab = [COLUMNAS_REPORTE, ...filas.map(filaComoArray)]
  const nombreArchivo = () => 'comisiones_' + mes + (per ? '_' + String(per.apellidos).replace(/\W+/g, '_') : '') + '.xlsx'
  const libro = async () => { const m: any = await import('write-excel-file/browser'); const w = m.default || m; const h = hojaReporte(filas, mes); return w(h.data, h.opciones) }
  const xlsx = async () => { await (await libro()).toFile(nombreArchivo()) }
  const correo = async () => {
    if (!per) return; const sugerido = per.email || ''
    const para = window.prompt('Enviar el reporte de ' + per.nombres + ' al correo:', sugerido); if (!para) return
    setBusy(true); setMsg('')
    try { const r = await fetch('/api/rrhh/com/enviar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ periodo: mes, persona_id: per.id, email: para }) }); const j = await r.json(); setMsg(r.ok ? '✅ Enviado a ' + j.para : j.error) } catch (e: any) { setMsg(e.message) } finally { setBusy(false) }
  }
  const whatsapp = async () => {
    if (!per) return; const sug = String(per.telefono || '').replace(/\D/g, ''); const texto = textoReporte(filas, mes, per.nombres)
    setMsg('')
    try {   // En celular / navegadores compatibles: comparte el Excel directamente (elija WhatsApp y el contacto)
      const blob: Blob = await (await libro()).toBlob(); const file = new File([blob], nombreArchivo(), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
      const nav: any = navigator; if (nav.canShare?.({ files: [file] })) { await nav.share({ files: [file], title: 'Comisiones ' + mes, text: texto }); return }
    } catch (e: any) { if (e?.name === 'AbortError') return }
    // Alternativa (PC): descarga el Excel y abre WhatsApp con el resumen; solo falta adjuntar el archivo descargado
    const n = window.prompt('Número de WhatsApp (con código de país, ej. 51987654321):', sug.length === 9 ? '51' + sug : sug); if (!n) return
    const d = n.replace(/\D/g, ''); if (d.length < 9) { setMsg('Número inválido'); return }
    await xlsx(); window.open('https://wa.me/' + d + '?text=' + encodeURIComponent(texto), '_blank', 'noopener,noreferrer')
    setMsg('📎 Se descargó «' + nombreArchivo() + '». En WhatsApp use el clip (adjuntar → documento) y elija ese archivo: WhatsApp no permite adjuntar archivos automáticamente desde una página web.')
  }
  return (
    <div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
        <input type="month" value={mes} onChange={e => setMes(e.target.value)} style={{ width: 170 }} />
        <select value={pid} onChange={e => setPid(e.target.value)} style={{ width: 280 }}><option value="">Todas las personas</option>{personas.map(e => <option key={e.id} value={e.id}>{e.apellidos}, {e.nombres}</option>)}</select>
        <button className="btn btn-sec" disabled={!filas.length} onClick={xlsx}>⬇ Excel</button>
        <button className="btn btn-sec" disabled={!filas.length} onClick={() => csv('comisiones_' + mes + '.csv', cab)}>⬇ Excel</button>
        {adm && <><button className="btn btn-primary" disabled={!pid || !filas.length || busy} onClick={correo} title={pid ? '' : 'Elija una persona'}>✉ Enviar por correo</button>
          <button className="btn btn-ok" disabled={!pid || !filas.length} onClick={whatsapp} title={pid ? '' : 'Elija una persona'}>💬 Enviar por WhatsApp</button></>}
      </div>
      {adm && !pid && <div style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 8 }}>Para enviar por correo o WhatsApp, elija primero a la persona.</div>}
      {msg && <div className="info-box" style={{ marginBottom: 10 }}>{msg}</div>}
      <div className="kpis"><Kpi l="Filas (ventas × persona)" v={filas.length} /><Kpi l="Comisión total de las ventas" v={S(filas.reduce((s, f) => s + f.comision_total, 0))} /><Kpi l="Total a pagar en el mes" v={S(total)} c="var(--ok)" /></div>
      <div className="card" style={{ padding: 0 }}><div style={{ overflowX: 'auto' }}>
        <table style={{ minWidth: 2100, borderCollapse: 'collapse', fontSize: 12 }}>
          <thead><tr>{COLUMNAS_REPORTE.map((c, i) => <th key={c} style={{ whiteSpace: 'nowrap', padding: '8px 10px', textAlign: NUMCOLS.has(i) ? 'right' : 'left', position: i === 0 ? 'sticky' : undefined, left: 0, background: 'var(--bg-panel)', borderBottom: '1px solid var(--border)' }}>{c}</th>)}</tr></thead>
          <tbody>
            {filas.map(f => <tr key={f.venta_id + f.beneficiario_id}>{filaComoArray(f).map((v, i) => <td key={i} style={{ padding: '7px 10px', whiteSpace: i === 17 ? 'normal' : 'nowrap', minWidth: i === 17 ? 220 : undefined, textAlign: NUMCOLS.has(i) ? 'right' : 'left', fontWeight: i === 18 ? 700 : undefined, position: i === 0 ? 'sticky' : undefined, left: 0, background: i === 0 ? 'var(--bg-panel)' : undefined, borderBottom: '1px solid var(--border)' }}>{i === 2 || i === 10 ? (v === '' ? '—' : v + '%') : NUMCOLS.has(i) ? num(v as number) : (v === '' ? '—' : v)}</td>)}</tr>)}
            {!filas.length && <tr><td colSpan={COLUMNAS_REPORTE.length} style={{ textAlign: 'center', padding: 16, color: 'var(--text-3)' }}>Sin comisiones en el periodo.</td></tr>}
          </tbody>
        </table></div></div>
      <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 8 }}>«Pago a la firma» depende de la inicial (completa o regularizada); «Pago al desembolso» se libera cuando se registra la fecha real de desembolso (Ahorro Casa: al terminar el ahorro; crédito directo: al terminar las cuotas).</div>
    </div>)
}
