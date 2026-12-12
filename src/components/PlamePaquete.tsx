'use client'
import { useState } from 'react'
import { PASOS_PLAME, validarPlame, hojasPlame } from '@/lib/plame'
// Asistente de declaración PLAME: pasos de SUNAT, revisión de datos y paquete Excel con todo lo necesario.
export default function PlamePaquete({ periodo, planilla, lineas, emps }: { periodo: string; planilla: any; lineas: any[]; emps: Record<string, any> }) {
  const [abierto, setAbierto] = useState(false); const [msg, setMsg] = useState('')
  const avisos = validarPlame(periodo, planilla, lineas, emps); const errores = avisos.filter(a => a.nivel === 'error').length
  const descargar = async () => {
    setMsg(''); try {
      const m: any = await import('write-excel-file/browser'); const w = m.default || m
      const cab = (v: string) => ({ type: String, value: v, fontWeight: 'bold', textColor: '#FFFFFF', backgroundColor: '#1F3A8A', align: 'center', alignVertical: 'center', wrap: true })
      const cel = (v: any, i: number) => typeof v === 'number' ? { type: Number, value: v, backgroundColor: i % 2 ? '#EEF3FC' : undefined } : { type: String, value: String(v ?? ''), backgroundColor: i % 2 ? '#EEF3FC' : undefined }
      const guia = [[cab('Paso'), cab('Qué hacer'), cab('Detalle')], ...PASOS_PLAME.map((p, i) => [cel(i + 1, 0), cel(p.t, 0), { ...cel(p.d, 0), wrap: true }])]
      const hojas = [{ sheet: 'Guía SUNAT', columns: [{ width: 7 }, { width: 38 }, { width: 110 }], data: guia, stickyRowsCount: 1 },
        ...hojasPlame(periodo, lineas, emps).map(h => ({ sheet: h.sheet, stickyRowsCount: 1, columns: h.cols.map((c, j) => ({ width: Math.min(46, Math.max(12, c.length + 3, ...h.filas.slice(0, 200).map(f => String(f[j] ?? '').length + 2))) })), data: [h.cols.map(cab), ...(h.filas.length ? h.filas.map((f, i) => f.map(v => cel(v, i))) : [[cel('(sin registros)', 0)]])] }))]
      await w(hojas).toFile(`paquete_PLAME_${periodo}.xlsx`); setMsg('✅ Paquete descargado')
    } catch (e: any) { setMsg('No se pudo generar: ' + e.message) }
  }
  return <div className="card" style={{ marginTop: 14 }}>
    <div className="card-title" style={{ cursor: 'pointer' }} onClick={() => setAbierto(!abierto)}>{abierto ? '▾' : '▸'} Declaración PLAME (SUNAT) de {periodo} {errores > 0 && <span style={{ color: 'var(--danger,#d33)', fontSize: 12 }}> · {errores} dato(s) por corregir</span>}</div>
    {abierto && <>
      <div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 8 }}>PREDA no presenta la declaración por usted (se hace en SUNAT con su Clave SOL), pero deja listos todos los datos en el orden de PLAME Web.</div>
      <div style={{ marginBottom: 10 }}>{avisos.map((a, i) => <div key={i} className={a.nivel === 'ok' ? 'info-box' : 'info-box'} style={{ marginBottom: 4, borderLeft: '3px solid ' + (a.nivel === 'error' ? '#d33' : a.nivel === 'aviso' ? '#e8a31e' : '#22a559') }}>{a.nivel === 'error' ? '⛔ ' : a.nivel === 'aviso' ? '⚠️ ' : '✅ '}{a.texto}</div>)}</div>
      <button className="btn btn-primary" onClick={descargar} disabled={!planilla}>⬇ Descargar paquete PLAME (Excel)</button>{msg && <span style={{ marginLeft: 10 }}>{msg}</span>}
      <div style={{ marginTop: 12, fontWeight: 600 }}>Proceso paso a paso</div>
      <ol style={{ paddingLeft: 20, lineHeight: 1.6, fontSize: 13 }}>{PASOS_PLAME.map((p, i) => <li key={i}><b>{p.t}.</b> {p.d}</li>)}</ol>
      <div style={{ fontSize: 12, color: 'var(--text-3)' }}>Fuente: orientación de SUNAT sobre T-Registro y PLAME. SUNAT admite carga masiva con archivos de texto (.jor, .snl, .rem); PREDA no los genera porque su estructura oficial (Anexo 3 de la R.M. 121-2011-TR) no se pudo verificar, y un archivo mal armado se rechaza.</div></>}
  </div>
}
