'use client'
import { useEffect, useRef, useState } from 'react'
import { useParams } from 'next/navigation'
// Pagina PUBLICA: el postulante responde la pre-entrevista sin iniciar sesion.
export default function EntrevistaRemota() {
  const { token } = useParams() as { token: string }
  const [d, setD] = useState<any>(null); const [err, setErr] = useState(''); const [cargando, setCargando] = useState(true)
  const [acepta, setAcepta] = useState(false); const [paso, setPaso] = useState(-1)
  const [resp, setResp] = useState<{ texto: string; seg: number }[]>([])
  const [enviando, setEnviando] = useState(false); const [fin, setFin] = useState(false); const [aviso, setAviso] = useState('')
  const [dictando, setDictando] = useState(false)
  const t0 = useRef(Date.now()); const recRef = useRef<any>(null)
  const dictado = typeof window !== 'undefined' && !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition)
  useEffect(() => {
    fetch('/api/publico/entrevista/' + token).then(async r => { const j = await r.json(); if (!r.ok) setErr(j.error || 'Error'); else { setD(j); if (j.estado === 'completada') setFin(true); else setResp((j.preguntas || []).map(() => ({ texto: '', seg: 0 }))) } }).catch(() => setErr('No se pudo conectar')).finally(() => setCargando(false))
  }, [])
  function parar() { try { recRef.current?.stop() } catch {}; setDictando(false) }
  function dictar() {
    if (dictando) { parar(); return }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition; if (!SR) return
    const r = new SR(); r.lang = 'es-PE'; r.continuous = true; r.interimResults = false
    r.onresult = (ev: any) => { let t = ''; for (let i = ev.resultIndex; i < ev.results.length; i++) if (ev.results[i].isFinal) t += ev.results[i][0].transcript + ' '; if (t) setResp(p => p.map((x, k) => k === paso ? { ...x, texto: (x.texto ? x.texto + ' ' : '') + t.trim() } : x)) }
    r.onend = () => setDictando(false); r.onerror = () => setDictando(false)
    recRef.current = r; r.start(); setDictando(true)
  }
  function ir(n: number) { parar(); const ahora = Date.now(); const s = Math.round((ahora - t0.current) / 1000); if (paso >= 0) setResp(p => p.map((x, k) => k === paso ? { ...x, seg: x.seg + s } : x)); t0.current = ahora; setPaso(n); setAviso(''); window.scrollTo(0, 0) }
  async function enviar() {
    parar(); setEnviando(true); setAviso('')
    const s = Math.round((Date.now() - t0.current) / 1000); const fin2 = resp.map((x, k) => k === paso ? { ...x, seg: x.seg + s } : x)
    try {
      const r = await fetch('/api/publico/entrevista/' + token, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ consentimiento: true, respuestas: fin2 }) })
      const j = await r.json(); if (!r.ok) setAviso(j.error || 'Error'); else setFin(true)
    } catch { setAviso('No se pudo enviar. Revisa tu internet; tus respuestas siguen en pantalla.') }
    setEnviando(false)
  }
  const wrap: React.CSSProperties = { maxWidth: 680, margin: '0 auto', padding: '24px 16px 60px' }
  if (cargando) return <div style={wrap}>Cargando…</div>
  if (err) return <div style={wrap}><div className="card" style={{ textAlign: 'center', padding: 30 }}><div style={{ fontSize: 34 }}>⚠️</div><div style={{ marginTop: 8 }}>{err}</div></div></div>
  if (fin) return <div style={wrap}><div className="card" style={{ textAlign: 'center', padding: 30 }}><div style={{ fontSize: 40 }}>✅</div><div style={{ fontSize: 18, fontWeight: 600, margin: '8px 0' }}>¡Gracias{d?.nombre ? ', ' + d.nombre.split(' ')[0] : ''}!</div><div style={{ fontSize: 13, color: 'var(--text-3)' }}>Tu pre-entrevista para <b>{d?.cargo}</b> fue enviada. Ya puedes cerrar esta ventana.</div></div></div>
  const pregs: any[] = d?.preguntas || []; const p = pregs[paso]
  return (
    <div style={wrap}>
      <div style={{ fontSize: 20, fontWeight: 600, marginBottom: 4 }}>Pre-entrevista — {d.cargo}</div>
      <div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 14 }}>{d.nombre}{d.empresa ? ' · ' + d.empresa : ''}</div>
      {paso < 0 ? (
        <div className="card">
          <div style={{ fontSize: 13, lineHeight: 1.7 }}>Responderás <b>{pregs.length} preguntas</b> sobre el puesto, a tu ritmo y con ejemplos reales. Puedes escribir{dictado ? ' o dictar con el micrófono' : ''}. No hay respuestas correctas únicas: sé claro y concreto. Una vez enviada no podrás modificarla.</div>
          <label className="chk" style={{ marginTop: 12 }}><input type="checkbox" checked={acepta} onChange={e => setAcepta(e.target.checked)} style={{ width: 'auto' }} />Acepto que mis respuestas y datos se traten para fines del proceso de selección (Ley 29733).</label>
          <button className="btn btn-ok" disabled={!acepta} onClick={() => { t0.current = Date.now(); setPaso(0) }} style={{ fontSize: 12.5, padding: '5px 14px', marginTop: 12 }}>Comenzar</button>
        </div>
      ) : (
        <div className="card">
          <div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 6 }}>Pregunta {paso + 1} de {pregs.length}</div>
          <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 12 }}>{p.q}</div>
          <textarea value={resp[paso]?.texto || ''} onChange={e => setResp(r => r.map((x, k) => k === paso ? { ...x, texto: e.target.value } : x))} placeholder="Escribe tu respuesta…" style={{ minHeight: 150, width: '100%', fontSize: 14 }} />
          {dictado && <button className="btn btn-sec" onClick={dictar} style={{ fontSize: 12, marginTop: 8 }}>{dictando ? '⏹ Detener dictado' : '🎙️ Dictar respuesta'}</button>}
          {aviso && <div style={{ color: 'var(--warn)', fontSize: 12, marginTop: 8 }}>{aviso}</div>}
          <div className="btn-row" style={{ marginTop: 14, justifyContent: 'space-between' }}>
            <button className="btn btn-sec" disabled={paso === 0} onClick={() => ir(paso - 1)} style={{ fontSize: 12 }}>← Anterior</button>
            {paso < pregs.length - 1 ? <button className="btn btn-primary" onClick={() => ir(paso + 1)} style={{ fontSize: 12 }}>Siguiente →</button>
              : <button className="btn btn-ok" disabled={enviando} onClick={() => { if (confirm('Una vez enviada no podrás modificarla. ¿Enviar?')) enviar() }} style={{ fontSize: 12 }}>{enviando ? 'Enviando…' : 'Enviar entrevista'}</button>}
          </div>
        </div>
      )}
    </div>
  )
}
