'use client'
import { Kpi } from '@/components/RrhhUi'
import { useState } from 'react'
import { CAMPOS } from '@/lib/importar-empleados'
import ResultadoAccesos from '@/components/ResultadoAccesos'
const post = async (b: any) => { const r = await fetch('/api/rrhh/importar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Error'); return d }
function csv(texto: string): any[][] {
  const sep = (texto.split('\n')[0].match(/;/g) || []).length > (texto.split('\n')[0].match(/,/g) || []).length ? ';' : ','
  const out: any[][] = []; let fila: string[] = [], cel = '', q = false
  for (let i = 0; i < texto.length; i++) { const ch = texto[i]
    if (q) { if (ch === '"') { if (texto[i + 1] === '"') { cel += '"'; i++ } else q = false } else cel += ch }
    else if (ch === '"') q = true; else if (ch === sep) { fila.push(cel); cel = '' } else if (ch === '\n') { fila.push(cel.replace(/\r$/, '')); out.push(fila); fila = []; cel = '' } else cel += ch }
  if (cel || fila.length) { fila.push(cel.replace(/\r$/, '')); out.push(fila) }
  return out
}
export default function CargaMasivaEmpleados({ onClose, onListo }: { onClose: () => void; onListo: () => void }) {
  const [paso, setPaso] = useState(1); const [msg, setMsg] = useState(''); const [cargando, setCargando] = useState(false)
  const [headers, setHeaders] = useState<string[]>([]); const [filas, setFilas] = useState<any[][]>([]); const [mapa, setMapa] = useState<any[]>([]); const [info, setInfo] = useState<any>({}); const [guardarExtra, setGuardarExtra] = useState(true); const [vincular, setVincular] = useState(true); const [crearUs, setCrearUs] = useState(true)
  const [prev, setPrev] = useState<any>(null); const [fin, setFin] = useState<any>(null); const [nombre, setNombre] = useState('')
  async function leer(file: File) {
    setMsg(''); setCargando(true); setNombre(file.name)
    try {
      let rows: any[][]
      if (/\.xlsx$/i.test(file.name)) { const m: any = await import('read-excel-file/browser'); rows = await m.readSheet(file) }
      else if (/\.(csv|txt)$/i.test(file.name)) rows = csv((await file.text()).replace(/^﻿/, ''))
      else throw new Error('Use un archivo Excel (.xlsx) o CSV. Si tiene .xls, ábralo en Excel y guárdelo como .xlsx')
      rows = rows.filter(r => r.some(v => v !== null && v !== undefined && String(v).trim() !== ''))
      if (rows.length < 2) throw new Error('El archivo no tiene datos (necesita una fila de encabezados y al menos una de datos)')
      const anchos = rows.slice(0, 15).map(r => r.filter(v => v !== null && String(v).trim() !== '').length), max = Math.max(...anchos)
      const h0 = Math.max(0, anchos.findIndex(n => n >= Math.max(2, Math.ceil(max * 0.6))))   // salta títulos sobre la tabla
      const hs = rows[h0].map((v: any, i: number) => String(v ?? '').trim() || 'Columna ' + (i + 1)); const datos = rows.slice(h0 + 1)
      setHeaders(hs); setFilas(datos)
      const d = await post({ accion: 'mapear', headers: hs, filas: datos.slice(0, 30).map(r => hs.map((_, i) => r[i] instanceof Date ? r[i].toISOString().substring(0, 10) : r[i])) })
      setMapa(d.mapa); setInfo(d); setPaso(2)
    } catch (e: any) { setMsg(e.message) }
    setCargando(false)
  }
  const construir = () => filas.map(r => { const campos: any = {}, extra: any = {}
    mapa.forEach(m => { const v = r[m.indice]; if (v === null || v === undefined || String(v).trim() === '') return; const val = v instanceof Date ? v : v; if (m.campo) campos[m.campo] = val; else if (guardarExtra) extra[m.columna] = v instanceof Date ? v.toISOString().substring(0, 10) : v })
    return { campos, extra } })
  async function validar() { setCargando(true); setMsg(''); try { setPrev(await post({ accion: 'validar', filas: construir() })); setPaso(3) } catch (e: any) { setMsg(e.message) } setCargando(false) }
  async function importar() { if (!confirm('¿Crear ' + prev.resumen.ok + ' empleados?')) return; setCargando(true); setMsg(''); try { setFin(await post({ accion: 'importar', filas: construir(), vincular_usuarios: vincular, crear_usuarios: vincular && crearUs })); setPaso(4); onListo() } catch (e: any) { setMsg(e.message) } setCargando(false) }
  const plantilla = async () => {
    const h = ['DNI', 'Apellidos y nombres', 'Fecha de ingreso', 'Cargo', 'Área', 'Sueldo básico', 'Sistema de pensiones', 'AFP', 'Correo', 'Celular', 'Fecha de nacimiento', 'Sexo', 'CUSPP', 'Banco', 'Cuenta', 'CCI', 'Banco CTS', 'Cuenta CTS', 'Tipo de contrato', 'Régimen', 'Fecha fin de contrato', 'Asignación familiar', 'Número de hijos', 'Dirección', 'Distrito', 'Contacto de emergencia', 'Teléfono de emergencia']
    const ej = ['45678912', 'Quispe Rojas Ana', '01/02/2024', 'Asesor comercial', 'Ventas', '2000', 'AFP', 'Integra', 'ana@empresa.com', '987654321', '15/05/1995', 'F', '', 'BCP', '19400000000000', '00219400000000000000', 'BBVA', '001100000000000000', 'plazo fijo', 'general', '31/01/2025', 'Sí', '1', 'Av. Los Olivos 123', 'San Martín de Porres', 'Rosa Rojas', '999888777']
    const m: any = await import('write-excel-file/browser'); const w = m.default || m
    const fila = (r: string[], cab: boolean) => r.map(v => ({ type: String, value: v, fontWeight: cab ? 'bold' : undefined, backgroundColor: cab ? '#DCE6F7' : undefined }))
    await w([fila(h, true), fila(ej, false)], { columns: h.map(() => ({ width: 22 })) }).toFile('plantilla_empleados.xlsx')
  }
  const asignados = mapa.filter(m => m.campo).length
  const usados = new Set(mapa.map(m => m.campo).filter(Boolean))
  const color: any = { ok: 'var(--ok)', error: '#e55', duplicado: '#e8a31e' }
  return <div className="modal-fondo no-print"><div className="card" style={{ width: 980, maxWidth: '97vw', maxHeight: '92vh', overflow: 'auto', padding: 20 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><div className="card-title">📥 Carga masiva de personal desde hoja de cálculo</div><button className="btn btn-sec" onClick={onClose}>Cerrar</button></div>
    <div style={{ display: 'flex', gap: 6, fontSize: 11, margin: '6px 0 12px' }}>{['1 Archivo', '2 Columnas', '3 Revisión', '4 Resultado'].map((t, i) => <span key={t} style={{ padding: '3px 10px', borderRadius: 12, background: paso === i + 1 ? 'var(--accent)' : 'var(--border)', color: paso === i + 1 ? '#fff' : 'var(--text-3)' }}>{t}</span>)}</div>
    {msg && <div className="info-box" style={{ marginBottom: 10, color: '#e55' }}>{msg}</div>}
    {paso === 1 && <div>
      <div style={{ fontSize: 13, marginBottom: 10 }}>Suba un Excel (.xlsx) o CSV con una fila de encabezados. <b>No necesita seguir un formato</b>: la IA reconoce las columnas por su nombre y por su contenido (DNI, nombres, fechas, sueldos, AFP/ONP, bancos…) y usted las revisa antes de importar. Los empleados se crean en la empresa activa y los DNI repetidos se omiten.</div>
      <input type="file" accept=".xlsx,.csv,.txt" disabled={cargando} onChange={e => { const f = e.target.files?.[0]; if (f) leer(f) }} />
      {cargando && <div style={{ marginTop: 10 }}><span className="spin" /> Leyendo y analizando columnas…</div>}
      <div style={{ marginTop: 14 }}><button className="btn btn-sec" onClick={plantilla}>⬇ Descargar plantilla de ejemplo</button></div></div>}
    {paso === 2 && <div>
      <div style={{ fontSize: 12, marginBottom: 8 }}><b>{nombre}</b> · {filas.length} filas · {asignados} de {headers.length} columnas reconocidas {info.usoIA ? '· 🤖 detectadas con IA (Groq)' : ''}{info.aviso && <span style={{ color: '#e8a31e' }}> · {info.aviso}</span>}</div>
      <div style={{ overflow: 'auto', maxHeight: '48vh', border: '1px solid var(--border)', borderRadius: 8 }}><table><thead><tr><th>Columna del archivo</th><th>Ejemplos</th><th>Se guardará en…</th></tr></thead><tbody>{mapa.map((m, i) => <tr key={i}><td><b>{m.columna}</b>{m.origen && <span style={{ marginLeft: 6, fontSize: 9, color: 'var(--text-3)' }}>{m.origen === 'ia' ? '🤖' : '⚙'}</span>}</td>
        <td style={{ fontSize: 11, color: 'var(--text-3)', maxWidth: 260 }}>{filas.slice(0, 3).map(r => r[m.indice] instanceof Date ? r[m.indice].toISOString().substring(0, 10) : String(r[m.indice] ?? '')).filter(Boolean).join(' · ').slice(0, 70)}</td>
        <td><select value={m.campo || ''} onChange={e => setMapa(mapa.map((x, k) => k === i ? { ...x, campo: e.target.value || null, origen: 'manual' } : x))}><option value="">— No asignar —</option>{CAMPOS.map(f => <option key={f.k} value={f.k} disabled={usados.has(f.k) && m.campo !== f.k}>{f.l}</option>)}</select></td></tr>)}</tbody></table></div>
      <label className="chk" style={{ marginTop: 10 }}><input type="checkbox" checked={guardarExtra} onChange={e => setGuardarExtra(e.target.checked)} />Guardar las columnas sin asignar como «datos adicionales» del empleado (no se pierde información)</label>
      <div className="btn-row"><button className="btn btn-primary" disabled={cargando || !asignados} onClick={validar}>{cargando ? 'Validando…' : 'Revisar antes de importar →'}</button><button className="btn btn-sec" onClick={() => setPaso(1)}>← Cambiar archivo</button></div></div>}
    {paso === 3 && prev && <div>
      <div className="kpis">{[['Filas', prev.resumen.total, ''], ['Listas para crear', prev.resumen.ok, 'var(--ok)'], ['Con errores (no se crean)', prev.resumen.errores, '#e55'], ['Duplicadas (se omiten)', prev.resumen.duplicados, '#e8a31e']].map(([l, v, c]) => <Kpi key={l as string} l={l} v={v} c={c || undefined} />)}</div>
      <div style={{ overflow: 'auto', maxHeight: '44vh', border: '1px solid var(--border)', borderRadius: 8 }}><table style={{ fontSize: 12 }}><thead><tr><th>#</th><th>Estado</th><th>Empleado</th><th>DNI</th><th>Cargo</th><th>Ingreso</th><th>Sueldo</th><th>Pensión</th><th>Observaciones</th></tr></thead><tbody>{prev.filas.map((f: any) => <tr key={f.fila}><td>{f.fila}</td><td style={{ color: color[f.estado], fontWeight: 700 }}>{f.estado === 'ok' ? '✔ crear' : f.estado === 'error' ? '✕ error' : '⚠ omitir'}</td><td>{f.nombre}</td><td>{f.dni}</td><td>{f.cargo}</td><td>{f.ingreso}</td><td>{f.sueldo}</td><td>{f.pension}</td><td style={{ fontSize: 10, color: f.errores.length ? '#e55' : 'var(--text-3)' }}>{[...f.errores, ...f.avisos].join(' · ')}</td></tr>)}</tbody></table></div>
      {prev.resumen.total > 300 && <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 4 }}>Se muestran las primeras 300 filas; se procesarán todas.</div>}
      <div className="card" style={{ marginTop: 10 }}><div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Acceso de cada empleado al portal y a la marcación de asistencia</div>
        <label className="chk"><input type="checkbox" checked={vincular} onChange={e => setVincular(e.target.checked)} />Vincular cada empleado con su usuario del sistema usando su <b>correo</b></label>
        <label className="chk" style={{ opacity: vincular ? 1 : .5 }}><input type="checkbox" disabled={!vincular} checked={crearUs} onChange={e => setCrearUs(e.target.checked)} />Crear el usuario (rol colaborador, solo Mi portal) de quienes no lo tengan y enviarles un enlace para crear su contraseña</label>
        <div style={{ fontSize: 11, color: 'var(--text-3)' }}>Sin este paso el empleado no podrá usar el portal ni marcar asistencia. Los empleados sin correo en el archivo quedan sin acceso hasta completar su ficha.</div></div>
      <div className="btn-row"><button className="btn btn-primary" disabled={cargando || !prev.resumen.ok} onClick={importar}>{cargando ? 'Importando…' : 'Importar ' + prev.resumen.ok + ' empleados'}</button><button className="btn btn-sec" onClick={() => setPaso(2)}>← Ajustar columnas</button></div></div>}
    {paso === 4 && fin && <div><div style={{ fontSize: 15, marginBottom: 8 }}>✅ Se crearon <b>{fin.creados}</b> empleados. Omitidos: {fin.omitidos}.</div>
      {fin.accesos && <ResultadoAccesos r={fin.accesos} />}
      {fin.fallidos?.length > 0 && <div className="info-box" style={{ color: '#e55' }}>No se pudieron crear: {fin.fallidos.slice(0, 10).join(' | ')}</div>}
      <div style={{ fontSize: 12, color: 'var(--text-3)' }}>Revise cada ficha: complete lo que falte (sueldo, AFP, jefe directo, puesto comercial) antes de generar planillas.</div><div className="btn-row"><button className="btn btn-primary" onClick={onClose}>Terminar</button></div></div>}
  </div></div>
}
