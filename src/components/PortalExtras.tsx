'use client'
import React, { useCallback, useEffect, useState } from 'react'
import { comprimir } from '@/components/MuroPortal'
const get = async (r: string) => { const x = await fetch('/api/portal/' + r); const d = await x.json().catch(() => ({})); if (!x.ok) throw new Error(d.error || 'Error'); return d }

/** Franja visible en todo Mi portal cuando ya es hora de ingreso y aún no hay marcación. Se vuelve a revisar cada 3 minutos. */
export function AvisoMarcacion() {
  const [d, setD] = useState<any>(null)
  useEffect(() => { const f = () => { if (document.visibilityState === 'visible') get('marcacion-hoy').then(setD).catch(() => {}) }; f(); const t = setInterval(f, 180000); document.addEventListener('visibilitychange', f); return () => { clearInterval(t); document.removeEventListener('visibilitychange', f) } }, [])
  if (!d?.aviso) return null
  return <a href="/portal/mi/marcar" className="no-print" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none', color: '#fff', background: d.tarde ? 'linear-gradient(90deg,#c92a2a,#e03131)' : 'linear-gradient(90deg,#e8590c,#f08c00)', padding: '10px 14px', fontSize: 13.5, fontWeight: 700 }}>
    <span style={{ fontSize: 22 }}>{d.tarde ? '🚨' : '⏰'}</span><span style={{ flex: 1 }}>{d.tarde ? `Aún no registras tu ingreso (tu hora era ${d.ingreso}).` : `Tu hora de ingreso es ${d.ingreso}. No olvides marcar.`}</span><span style={{ background: '#fff', color: '#c92a2a', borderRadius: 14, padding: '4px 12px', fontSize: 12 }}>📍 Marcar ahora</span></a>
}

const wa = (tel: string, texto: string) => { let t = String(tel || '').replace(/\D/g, ''); if (t.length === 9) t = '51' + t; return t.length >= 11 ? `https://wa.me/${t}?text=${encodeURIComponent(texto)}` : '' }
const ETQ: any = { marco: ['✔', 'var(--ok)'], tarde: ['No marcó', '#e55'], pendiente: ['🕒 Aún en hora', '#e8a31e'], justificado: ['📝 Justificado', 'var(--text-3)'] }
export function EquipoHoy() {
  const [d, setD] = useState<any>(null); const [err, setErr] = useState('')
  const cargar = useCallback(() => { get('equipo-hoy').then(setD).catch(e => setErr(e.message)) }, [])
  useEffect(() => { cargar() }, [cargar])
  if (err) return <div className="info-box">{err}</div>; if (!d) return <div className="empty">Cargando…</div>
  const sin = d.equipo.filter((e: any) => e.estado === 'tarde').length; const exc = d.equipo.filter((e: any) => e.refrigerio === 'excedido' || e.refrigerio === 'exceso').length
  return <div className="card"><div className="card-title">👥 Mi equipo hoy · {d.hora} <button className="btn btn-sec" style={{ marginLeft: 8 }} onClick={cargar}>🔄 Actualizar</button></div>
    {!d.equipo.length ? <div className="empty">No tiene personal a cargo.</div> : <>
      <div style={{ fontSize: 12.5, marginBottom: 8 }}>{sin ? <b style={{ color: '#e55' }}>{sin} persona{sin > 1 ? 's' : ''} sin marcar ingreso.</b> : <span style={{ color: 'var(--ok)' }}>Todos al día ✔</span>}{exc > 0 && <b style={{ color: '#e8a31e', marginLeft: 10 }}>🍽 {exc} con refrigerio excedido</b>}</div>
      {d.equipo.map((e: any) => { const [t, c] = ETQ[e.estado]; const link = wa(e.telefono, `Hola ${e.nombre.split(',')[1]?.trim().split(' ')[0] || ''}, aún no registras tu marcación de ingreso de hoy. Por favor márcala en PREDA: ${typeof window !== 'undefined' ? window.location.origin : ''}/portal/mi/marcar`)
        return <div key={e.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '6px 0', borderTop: '1px solid var(--border)', fontSize: 12.5, flexWrap: 'wrap' }}>
          <div><b>{e.nombre}</b><div style={{ fontSize: 10.5, color: 'var(--text-3)' }}>Ingreso {e.ingreso}{e.hora_marca ? ' · marcó ' + e.hora_marca : ''}{e.motivo ? ' · ' + e.motivo : ''}</div></div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}><span style={{ color: c, fontWeight: 600 }}>{e.estado === 'tarde' && <span className="pulso" />}{e.estado === 'marco' ? '✔ Marcó' : t}</span>{e.refrigerio === 'en' && <span className="tag-mini">🍽 En refrigerio ({e.refrig_min}/{e.refrig_permitido} min)</span>}{e.refrigerio === 'excedido' && <span className="tag-mini" style={{ background: 'rgba(230,80,80,.2)', color: '#e55' }}>🍽 Excedido +{e.refrig_min - e.refrig_permitido} min</span>}{e.refrigerio === 'exceso' && <span className="tag-mini" style={{ background: 'rgba(232,163,30,.2)', color: '#e8a31e' }}>🍽 Usó {e.refrig_min} min (permitido {e.refrig_permitido})</span>}{(e.estado === 'tarde' || e.estado === 'pendiente') && (link ? <a className="btn btn-ok" style={{ textDecoration: 'none' }} href={link} target="_blank" rel="noopener noreferrer">💬 Recordar por WhatsApp</a> : <span style={{ fontSize: 10, color: 'var(--text-3)' }}>sin teléfono</span>)}</div></div> })}</>}</div>
}

/** Franja permanente hasta que el colaborador suba su foto de perfil (obligatoria para sus tarjetas de cumpleaños, aniversario y bienvenida). */
export function AvisoFoto({ onIr }: { onIr: () => void }) {
  return <div role="button" onClick={onIr} className="no-print" style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10, color: '#fff', background: 'linear-gradient(90deg,#1c7ed6,#5f3dc4)', padding: '9px 14px', fontSize: 13, fontWeight: 600 }}>
    <span style={{ fontSize: 20 }}>📷</span><span style={{ flex: 1 }}>Sube tu <b>foto de perfil</b> (obligatoria): se usa en tus felicitaciones y tarjetas del muro.</span><span style={{ background: '#fff', color: '#364fc7', borderRadius: 14, padding: '3px 11px', fontSize: 12 }}>Subir ahora</span></div>
}
/** RR.HH.: cargar la foto de perfil de un colaborador desde su ficha. */
export function FotoEmpleadoAdmin({ empleadoId }: { empleadoId: string }) {
  const [msg, setMsg] = useState('')
  return <div style={{ fontSize: 12, margin: '4px 0 8px' }}><label className="btn btn-sec" style={{ cursor: 'pointer' }}>📷 Cargar foto de perfil<input type="file" accept="image/*" style={{ display: 'none' }} onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { const r = await fetch('/api/rrhh/empleado-foto', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ empleado_id: empleadoId, imagen: await comprimir(f, 320, 120) }) }); const d = await r.json().catch(() => ({})); setMsg(r.ok ? '✅ Foto guardada' : '❌ ' + (d.error || 'Error')) } catch (x: any) { setMsg('❌ ' + x.message) } }} /></label> <span>{msg}</span>
    <span style={{ color: 'var(--text-3)', fontSize: 10.5, marginLeft: 6 }}>Obligatoria para las tarjetas de cumpleaños, aniversario y bienvenida del muro.</span></div>
}
/** Foto de perfil (obligatoria) y privacidad de felicitaciones. */
export function MiFoto({ yo, alCambiar }: { yo: any; alCambiar: () => void }) {
  const [msg, setMsg] = useState('')
  const post = async (b: any) => { const r = await fetch('/api/portal/muro', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Error') }
  return <div className="card" style={{ marginTop: 12 }}><div className="card-title">Mi foto de perfil <span className="tag-mini" style={{ background: yo.foto ? 'rgba(30,200,120,.15)' : 'rgba(232,163,30,.2)', color: yo.foto ? 'var(--ok)' : '#e8a31e' }}>{yo.foto ? 'cargada ✔' : 'obligatoria'}</span></div>
    <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
      {yo.foto ? <img src={yo.foto} alt="" style={{ width: 64, height: 64, borderRadius: '50%', objectFit: 'cover' }} /> : <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'var(--adim)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, fontWeight: 700 }}>{String(yo.nombre || '?').split(' ').slice(0, 2).map((x: string) => x[0]).join('')}</div>}
      <label className="btn btn-sec" style={{ cursor: 'pointer' }}>📷 {yo.foto ? 'Cambiar foto' : 'Subir foto de perfil'}<input type="file" accept="image/*" style={{ display: 'none' }} onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { await post({ accion: 'mi-foto', imagen: await comprimir(f, 320, 120) }); setMsg('✅ Foto guardada'); alCambiar() } catch (x: any) { setMsg('❌ ' + x.message) } }} /></label></div>
    <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12.5, marginTop: 10 }}><input type="checkbox" style={{ width: 'auto' }} defaultChecked={!!yo.sin_felicitaciones} onChange={async e => { try { await post({ accion: 'mi-privacidad', sin_felicitaciones: e.target.checked }); setMsg('✅ Preferencia guardada') } catch (x: any) { setMsg('❌ ' + x.message) } }} />No mostrar mi cumpleaños ni mi aniversario en el muro</label>
    <div style={{ fontSize: 10.5, color: 'var(--text-3)', marginTop: 4 }}>Use una foto de rostro, clara y reciente. Se muestra solo dentro de PREDA en sus tarjetas de cumpleaños, aniversario y bienvenida.</div>{msg && <div style={{ fontSize: 12, marginTop: 4 }}>{msg}</div>}</div>
}
