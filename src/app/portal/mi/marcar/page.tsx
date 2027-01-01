'use client'
import { fechaCorta, aVista } from '@/lib/fecha'
import { useEffect, useRef, useState } from 'react'
import { ETQ_MARCA } from '@/lib/marcacion'
const api = async (body?: any) => { const r = await fetch('/api/portal/marcacion', body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined); const d = await r.json().catch(() => ({})); if (!r.ok) { const e: any = new Error(d.error || 'Error'); e.data = d; throw e } return d }
// Marcación de asistencia con selfie + ubicación (pensada para el celular; se puede instalar como app desde el navegador)
export default function Marcar() {
  const [d, setD] = useState<any>(null); const [err, setErr] = useState(''); const [hora, setHora] = useState<Date | null>(null)   // se fija al montar (evita diferencia servidor/cliente)
  const [tipo, setTipo] = useState(''); const [paso, setPaso] = useState<'inicio' | 'gps' | 'camara' | 'enviando' | 'listo'>('inicio')
  const [pos, setPos] = useState<any>(null); const [foto, setFoto] = useState(''); const [motivo, setMotivo] = useState(''); const [pideMotivo, setPideMotivo] = useState(false); const [pideAnt, setPideAnt] = useState(false); const [motAnt, setMotAnt] = useState(''); const [res, setRes] = useState<any>(null)
  const [acepta, setAcepta] = useState(false)
  const vid = useRef<HTMLVideoElement>(null); const stream = useRef<MediaStream | null>(null)
  const cargar = () => api().then(setD).catch(e => setErr(e.message))
  useEffect(() => { setHora(new Date()); cargar(); try { setAcepta(localStorage.getItem('preda_consent_marcacion') === '1') } catch {}; const t = setInterval(() => setHora(new Date()), 1000); return () => { clearInterval(t); parar() } }, [])
  const parar = () => { stream.current?.getTracks().forEach(t => t.stop()); stream.current = null }
  async function empezar(t: string) {
    setErr(''); setTipo(t); setFoto(''); setRes(null); setPideMotivo(false); setMotivo(''); setPideAnt(false); setMotAnt('')
    if (!acepta) { setErr('Acepte el aviso de uso de datos para continuar'); return }
    try { localStorage.setItem('preda_consent_marcacion', '1') } catch {}
    setPaso('gps')
    if (!navigator.geolocation) { setErr('Su dispositivo no permite obtener la ubicación'); setPaso('inicio'); return }
    navigator.geolocation.getCurrentPosition(async p => {
      setPos({ lat: p.coords.latitude, lng: p.coords.longitude, precision: p.coords.accuracy })
      try { stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } }, audio: false }); setPaso('camara'); setTimeout(() => { if (vid.current && stream.current) { vid.current.srcObject = stream.current; vid.current.play().catch(() => {}) } }, 50) }
      catch { setErr('No se pudo abrir la cámara. Permita el acceso a la cámara en su navegador (candado de la barra de direcciones).'); setPaso('inicio') }
    }, e => { setErr(e.code === 1 ? 'Debe permitir el acceso a su ubicación (candado de la barra de direcciones → Ubicación → Permitir).' : 'No se pudo obtener su ubicación. Active el GPS e intente de nuevo.'); setPaso('inicio') }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 })
  }
  function capturar() {
    const v = vid.current; if (!v || !v.videoWidth) return
    const lado = Math.min(v.videoWidth, v.videoHeight), c = document.createElement('canvas'); c.width = c.height = 480
    c.getContext('2d')!.drawImage(v, (v.videoWidth - lado) / 2, (v.videoHeight - lado) / 2, lado, lado, 0, 0, 480, 480)
    setFoto(c.toDataURL('image/jpeg', 0.72)); parar()
  }
  async function enviar() {
    setPaso('enviando'); setErr('')
    try { const r = await api({ tipo, ...pos, foto, motivo, motivo_anticipada: motAnt }); setRes(r); setPaso('listo'); cargar() }
    catch (e: any) { if (e.data?.pide_motivo_anticipada) { setPideAnt(true); setErr(e.message); setPaso('camara') } else if (e.data?.pide_motivo) { setPideMotivo(true); setErr(e.message); setPaso('camara') } else { setErr(e.message); setPaso(foto ? 'camara' : 'inicio') } }
  }
  const reintentar = () => { setFoto(''); empezar(tipo) }
  const cancelar = () => { parar(); setPaso('inicio'); setFoto(''); setErr('') }
  const COL: any = { entrada: 'var(--ok)', salida: '#e55', refrigerio_inicio: '#e8a31e', refrigerio_fin: '#4a8cff' }
  return <div style={{ padding: 16, maxWidth: 480, margin: '0 auto' }}>
    <div style={{ textAlign: 'center', marginBottom: 12 }}>
      <div style={{ fontSize: 13, color: 'var(--text-3)' }}>{d?.nombre || ''}</div>
      <div style={{ fontSize: 44, fontWeight: 800, letterSpacing: 1 }}>{hora ? hora.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: 'America/Lima' }) : '--:--:--'}</div>
      <div style={{ fontSize: 12, color: 'var(--text-3)' }}>{hora ? hora.toLocaleDateString('es-PE', { weekday: 'long', timeZone: 'America/Lima' }) + ' ' + fechaCorta(hora) : ''} · hora de Perú</div>
    </div>
    {err && <div className="info-box" style={{ color: 'var(--err)', marginBottom: 10 }}>{err}</div>}
    {paso === 'inicio' && d && <>
      {!acepta && <label className="chk" style={{ fontSize: 12, lineHeight: 1.5, marginBottom: 10 }}><input type="checkbox" checked={acepta} onChange={e => setAcepta(e.target.checked)} /><span>Autorizo el uso de mi <b>foto (selfie)</b> y mi <b>ubicación</b> solo para registrar mi asistencia, conforme a la Ley 29733 de Protección de Datos Personales. Solo RR.HH. de mi empresa puede verlas.</span></label>}
      {d.siguientes.length === 0 ? <div className="card" style={{ textAlign: 'center' }}>✅ Ya completó sus marcaciones de hoy.</div>
        : d.siguientes.map((t: string) => <button key={t} className="btn" onClick={() => empezar(t)} style={{ width: '100%', padding: '18px 0', fontSize: 12.5, fontWeight: 800, marginBottom: 10, background: COL[t], color: '#fff', border: 'none', borderRadius: 12 }}>{t === 'entrada' ? '📍 ' : ''}Marcar {ETQ_MARCA[t].toLowerCase()}</button>)}
      {d.sedes.length === 0 && <div style={{ fontSize: 11, color: 'var(--warn)', textAlign: 'center' }}>Su empresa aún no configuró sedes: la ubicación se registra pero no se valida.</div>}
      <div className="card" style={{ marginTop: 12 }}><div className="card-title">Hoy</div>
        {d.hoy.length === 0 ? <div style={{ fontSize: 12, color: 'var(--text-3)' }}>Sin marcaciones todavía.</div> : d.hoy.map((m: any, i: number) => <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '4px 0', borderTop: i ? '1px solid var(--border)' : 'none' }}><span>{ETQ_MARCA[m.tipo]}</span><span><b>{String(m.hora).substring(0, 5)}</b> {m.dentro === false ? '⚠ fuera de sede' : m.dentro ? '✔ en sede' : ''}</span></div>)}</div>
      {d.historial.length > 0 && <details style={{ marginTop: 10, fontSize: 12 }}><summary style={{ cursor: 'pointer' }}>Mis últimas marcaciones</summary>{d.historial.map((m: any, i: number) => <div key={i} style={{ padding: '3px 0', color: 'var(--text-3)' }}>{aVista(m.fecha)} · {ETQ_MARCA[m.tipo]} · {String(m.hora).substring(0, 5)}{m.dentro === false ? ' · fuera de sede' : ''}</div>)}</details>}
    </>}
    {paso === 'gps' && <div className="card" style={{ textAlign: 'center' }}><span className="spin" /> Obteniendo su ubicación…<div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 6 }}>Si el navegador lo pide, toque «Permitir».</div><button className="btn btn-sec" style={{ marginTop: 10 }} onClick={cancelar}>Cancelar</button></div>}
    {paso === 'camara' && <div className="card" style={{ textAlign: 'center' }}>
      <div style={{ fontWeight: 700, marginBottom: 6 }}>{ETQ_MARCA[tipo]} · tómese una selfie</div>
      {pos && <div style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 6 }}>📍 Ubicación obtenida (±{Math.round(pos.precision)} m)</div>}
      {!foto ? <><video ref={vid} playsInline muted style={{ width: '100%', maxWidth: 360, borderRadius: 12, background: '#000' }} />
        <div className="btn-row" style={{ justifyContent: 'center' }}><button className="btn btn-primary" style={{ padding: '5px 12px', fontSize: 12.5 }} onClick={capturar}>📸 Tomar foto</button><button className="btn btn-sec" onClick={cancelar}>Cancelar</button></div></>
        : <><img src={foto} alt="Su selfie" style={{ width: '100%', maxWidth: 360, borderRadius: 12 }} />
          {pideMotivo && <div className="field" style={{ textAlign: 'left', marginTop: 8 }}><label>Motivo (está fuera de la sede)</label><input value={motivo} onChange={e => setMotivo(e.target.value)} placeholder="Ej.: visita a cliente, trabajo en campo" /></div>}
          {pideAnt && <div className="field" style={{ textAlign: 'left', marginTop: 8 }}><label>Motivo de la salida anticipada (lo aprueba su supervisor/jefe)</label><input value={motAnt} onChange={e => setMotAnt(e.target.value)} placeholder="Ej: cita médica" /></div>}
          <div className="btn-row" style={{ justifyContent: 'center' }}><button className="btn btn-ok" style={{ padding: '5px 12px', fontSize: 12.5 }} onClick={enviar} disabled={(pideMotivo && motivo.trim().length < 5) || (pideAnt && motAnt.trim().length < 5)}>✔ Confirmar marcación</button><button className="btn btn-sec" onClick={reintentar}>Repetir foto</button></div></>}
    </div>}
    {paso === 'enviando' && <div className="card" style={{ textAlign: 'center' }}><span className="spin" /> Registrando…</div>}
    {paso === 'listo' && res && <div className="card" style={{ textAlign: 'center' }}>
      <div style={{ fontSize: 40 }}>{res.dentro === false ? '⚠️' : '✅'}</div>
      <div style={{ fontSize: 16, fontWeight: 800 }}>{res.etiqueta} registrada a las {String(res.hora).substring(0, 5)}</div>
      <div style={{ fontSize: 12, color: 'var(--text-3)', margin: '6px 0' }}>{res.sede ? (res.dentro ? 'En ' + res.sede + ' (a ' + res.distancia + ' m)' : 'Fuera de ' + res.sede + ' (a ' + res.distancia + ' m): quedó registrado con su motivo') : 'Ubicación registrada'}</div>
      {res.pendiente_aprobacion && <div className="info-box" style={{ margin: '8px 0' }}>{res.pendiente_aprobacion === 'horas_extra' ? 'Sus ' + res.minutos_pendientes + ' min extra quedaron pendientes: cuentan como horas extra solo si su supervisor/jefe las aprueba.' : 'Salida anticipada (' + res.minutos_pendientes + ' min) pendiente de aprobación de su supervisor/jefe.'}</div>}
      <button className="btn btn-primary" onClick={() => { setPaso('inicio'); setRes(null) }}>Listo</button></div>}
  </div>
}
