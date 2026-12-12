'use client'
import { useState } from 'react'
import { Tabla, S, nom, csv } from '@/components/RrhhUi'
import { COLUMNAS_DETALLE, filasDetalle } from '@/lib/comisiones-detalle'
import { aVista } from '@/lib/fecha'
// Cuadro de comisiones por venta, debajo del registro de minutas: se arma solo mientras se ingresa y se descarga en Excel para el gerente.
export default function DetalleComisiones({ vs, tr, proy, emps, mes, setMes, igv }: { vs: any[]; tr: any[]; proy: any[]; emps: any[]; mes: string; setMes: (m: string) => void; igv: number }) {
  const [todo, setTodo] = useState(false); const [aviso, setAviso] = useState('')
  const nombres: Record<string, string> = {}; emps.forEach(e => nombres[e.id] = nom(e))
  const base = vs.filter(v => todo || String(v.fecha_minuta).startsWith(mes))
  const filas = filasDetalle(base, tr, proy, nombres, igv)
  const monedas = new Set([5, 6, 7, 9, 11, 14, 16]); const fechaIdx = new Set([12, 15])
  const fmt = (x: any, i: number) => monedas.has(i) ? S(x) : i === 8 ? x + ' %' : fechaIdx.has(i) && /^\d{4}-\d{2}-\d{2}$/.test(String(x)) ? aVista(x) : x
  const suma = (i: number) => filas.reduce((s, f) => s + Number(f.valores[i] || 0), 0)
  const texto = () => `Comisiones ${todo ? 'registradas' : mes}:\n` + filas.map(f => `• ${f.valores[1]} · ${f.valores[3] || 's/cliente'} · ${f.valores[4]} · minuta ${S(f.valores[5] as number)} · comisión ${S(f.valores[9] as number)} (minuta ${S(f.valores[11] as number)} el ${/^\d{4}/.test(String(f.valores[12])) ? aVista(String(f.valores[12])) : f.valores[12]}; desembolso ${S(f.valores[14] as number)})${Number(f.valores[16]) ? ' · bonos ' + S(f.valores[16] as number) : ''}`).join('\n') + `\nTOTAL comisión de minuta: ${S(suma(11))} · desembolso: ${S(suma(14))} · bonos: ${S(suma(16))}`
  return <div className="card" style={{ marginTop: 14 }}>
    <div className="card-title">Detalle de comisiones por venta (para enviar al gerente)</div>
    <div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 8 }}>Cada fila es una minuta y muestra lo que cobra quien la realizó. Se actualiza apenas guarda una venta. Exclusivo: 70 % a la firma de minuta y 30 % al desembolso · Multiproducto con inicial completa: 100 % a la firma. Ventas del 1 al 15 se pagan a fin de mes; del 16 al 30, el 15 del mes siguiente.</div>
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 8 }}>
      <input type="month" value={mes} onChange={e => setMes(e.target.value)} disabled={todo} /><label className="chk"><input type="checkbox" checked={todo} onChange={e => setTodo(e.target.checked)} style={{ width: 'auto' }} /> Ver todas las ventas</label>
      <button className="btn btn-primary" disabled={!filas.length} onClick={() => csv(`detalle_comisiones_${todo ? 'todas' : mes}.xlsx`, [COLUMNAS_DETALLE, ...filas.map(f => f.valores.map((x, i) => i === 8 ? Number(x) : x)), ['TOTAL', '', '', '', '', suma(5), suma(6), suma(7), '', suma(9), '', suma(11), '', '', suma(14), '', suma(16), '', '']])}>⬇ Excel</button>
      <button className="btn btn-sec" disabled={!filas.length} onClick={async () => { try { await navigator.clipboard.writeText(texto()); setAviso('✅ Resumen copiado: péguelo en WhatsApp o correo') } catch { setAviso('No se pudo copiar') } }}>Copiar resumen para WhatsApp</button>{aviso && <span style={{ fontSize: 12 }}>{aviso}</span>}</div>
    <Tabla cols={COLUMNAS_DETALLE} vacio="No hay ventas en este mes." filas={[...filas.map(f => f.valores.map((x, i) => <span key={i} style={{ whiteSpace: i === 18 || i === 17 ? 'normal' : 'nowrap' }}>{fmt(x, i)}</span>)), ...(filas.length ? [['TOTAL', '', '', '', '', S(suma(5)), S(suma(6)), S(suma(7)), '', <b>{S(suma(9))}</b>, '', S(suma(11)), '', '', S(suma(14)), '', S(suma(16)), '', '']] : [])]} />
  </div>
}
