'use client'
import { useEffect, useState } from 'react'
import { api, Tabla, S, csv } from '@/components/RrhhUi'
// Control de pagos del mes: qué se le paga a cada colaborador (sueldo, bonos, comisiones, descuentos) y qué le falta.
export default function ControlPagos({ periodo, version }: { periodo: string; version: number }) {
  const [d, setD] = useState<any>(null); const [err, setErr] = useState(''); const [abierto, setAbierto] = useState(true); const [solo, setSolo] = useState(false)
  useEffect(() => { setErr(''); api('control', 'GET', null, '?periodo=' + periodo).then(setD).catch(e => setErr(e.message)) }, [periodo, version])
  const filas: any[] = (d?.filas || []).filter((f: any) => !solo || f.pendientes.some((p: any) => p.tipo !== 'info'))
  const nPend = (d?.filas || []).reduce((n: number, f: any) => n + f.pendientes.filter((p: any) => p.tipo !== 'info').length, 0)
  const col = (t: string) => t === 'info' ? 'var(--text-3)' : t === 'planilla' ? 'var(--err)' : 'var(--warn)'
  return <div className="card" style={{ marginTop: 14 }}>
    <div className="card-title" style={{ cursor: 'pointer' }} onClick={() => setAbierto(!abierto)}>{abierto ? '▾' : '▸'} Control de pagos de {periodo} {nPend > 0 && <span style={{ color: 'var(--warn)', fontSize: 12 }}> · {nPend} pendiente(s)</span>}</div>
    {abierto && <>
      <div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 8 }}>Qué se le está pagando a cada colaborador este mes y qué falta: bonos que corresponden pero no entraron, comisiones vencidas que no pasaron a planilla, metas sin resultado.</div>
      {err && <div className="info-box">{err}</div>}
      {d && <>
        <label className="chk" style={{ marginBottom: 8 }}><input type="checkbox" checked={solo} onChange={e => setSolo(e.target.checked)} style={{ width: 'auto' }} /> Ver solo a quienes tienen pendientes</label>
        <Tabla cols={['Colaborador', 'Tipo', 'Sueldo / base', 'Bonos', 'Comisiones', 'Otros', 'Descuentos', 'Neto', 'Pendientes']} vacio="Sin colaboradores." filas={filas.map((f: any) => [<b>{f.nombre}</b>, f.tipo === 'comercial' ? 'Variable + comisiones' : 'Fijo + bonos', S(f.base), S(f.bonos), S(f.comisiones), S(f.otros), S(f.descuentos), <b>{f.en_planilla ? S(f.neto) : '—'}</b>,
          f.pendientes.length ? <div style={{ fontSize: 12 }}>{f.pendientes.map((p: any, i: number) => <div key={i} style={{ color: col(p.tipo), marginBottom: 3 }}>{p.tipo === 'info' ? 'ℹ️' : '⚠️'} {p.texto}</div>)}</div> : <span style={{ color: 'var(--ok)' }}>✔ Al día</span>])} />
        <button className="btn btn-sec" style={{ marginTop: 8 }} onClick={() => csv(`control_pagos_${periodo}.xlsx`, [['Colaborador', 'Tipo', 'Base', 'Bonos', 'Comisiones', 'Otros', 'Descuentos', 'Neto', 'Pendientes'], ...(d.filas || []).map((f: any) => [f.nombre, f.tipo, f.base, f.bonos, f.comisiones, f.otros, f.descuentos, f.neto, f.pendientes.map((p: any) => p.texto).join(' | ')])])}>⬇ Excel</button></>}
    </>}
  </div>
}
