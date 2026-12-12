'use client'
import { useEffect, useState } from 'react'
export default function WhatsAppPanel() {
  const [e, setE] = useState<any>(null); const [m, setM] = useState(''); const [tel, setTel] = useState(''); const [ocupado, setOcupado] = useState(false)
  const cargar = () => fetch('/api/rrhh/whatsapp').then(r => r.ok ? r.json() : null).then(setE).catch(() => setE(null))
  useEffect(() => { cargar() }, [])
  const post = async (b: any) => { setOcupado(true); setM(''); try { const r = await fetch('/api/rrhh/whatsapp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); const d = await r.json(); if (!r.ok || d.error || d.ok === false) setM('⚠ ' + (d.error || 'No se pudo')); else { setM(b.probar ? '✅ Mensaje de prueba enviado' : '✅ Guardado'); cargar() } } catch (x: any) { setM('⚠ ' + x.message) } setOcupado(false) }
  if (!e) return null
  return <div className="card" style={{ marginTop: 14 }}><div className="card-title">📲 Avisos automáticos por WhatsApp</div>
    {!e.configurado ? <div className="info-box" style={{ fontSize: 12 }}>Aún no está conectado. El administrador del sistema debe registrar el token y el ID del número en <b>Administración → Configuración → APIs → WhatsApp Cloud API</b>.</div> : <>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}><input type="checkbox" checked={e.activo} disabled={ocupado} onChange={x => post({ activo: x.target.checked })} /> Enviar avisos automáticos a los trabajadores de esta empresa</label>
      <div style={{ fontSize: 11.5, color: 'var(--text-3)', margin: '8px 0', lineHeight: 1.6 }}>Se envía por el teléfono de la ficha del empleado: <b>nueva solicitud</b> (al jefe), <b>respuesta a la solicitud</b> (al trabajador), <b>boleta disponible</b> al cerrar la planilla mensual y <b>venta registrada</b> (al vendedor). Plantilla usada: <code>{e.plantilla}</code>. Informe a sus trabajadores que recibirán estos avisos.</div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><input style={{ width: 200 }} placeholder="Su celular (9XXXXXXXX)" value={tel} onChange={x => setTel(x.target.value)} /><button className="btn btn-sec" disabled={ocupado || !tel} onClick={() => post({ probar: tel })}>Enviar mensaje de prueba</button></div></>}
    {m && <div style={{ fontSize: 12, marginTop: 8 }}>{m}</div>}</div>
}
