'use client'
import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
// Página PÚBLICA y anónima: el colaborador responde sin iniciar sesión.
export default function Encuesta() {
  const { token } = useParams() as { token: string }
  const [d, setD] = useState<any>(null); const [err, setErr] = useState(''); const [r, setR] = useState<any[]>([]); const [fin, setFin] = useState(false); const [env, setEnv] = useState(false); const [aviso, setAviso] = useState('')
  useEffect(() => { fetch('/api/publico/encuesta/' + token).then(async x => { const j = await x.json(); if (!x.ok) setErr(j.error || 'Error'); else { setD(j); setR(j.preguntas.map(() => null)) } }).catch(() => setErr('No se pudo cargar la encuesta')) }, [])
  const enviar = async () => { setEnv(true); setAviso(''); try { const x = await fetch('/api/publico/encuesta/' + token, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ respuestas: r }) }); const j = await x.json(); if (!x.ok) setAviso(j.error || 'Error'); else setFin(true) } catch { setAviso('No se pudo enviar. Revisa tu internet; tus respuestas siguen en pantalla.') } setEnv(false) }
  const wrap: React.CSSProperties = { maxWidth: 680, margin: '0 auto', padding: '24px 16px 60px' }
  if (err) return <div style={wrap}><div className="card" style={{ textAlign: 'center', padding: 30 }}><div style={{ fontSize: 34 }}>⚠️</div><div style={{ marginTop: 8 }}>{err}</div></div></div>
  if (fin) return <div style={wrap}><div className="card" style={{ textAlign: 'center', padding: 30 }}><div style={{ fontSize: 40 }}>✅</div><div style={{ fontSize: 18, fontWeight: 600, margin: '8px 0' }}>¡Gracias por tu respuesta!</div><div style={{ color: 'var(--text-3)' }}>Fue enviada de forma anónima.</div></div></div>
  if (!d) return <div style={wrap}>Cargando…</div>
  return <div style={wrap}>
    <div className="card"><div style={{ fontSize: 12, color: 'var(--text-3)' }}>{d.empresa}</div><h1 style={{ fontSize: 22, margin: '4px 0 8px' }}>{d.titulo}</h1>
      <div style={{ fontSize: 13, color: 'var(--text-3)' }}>Tus respuestas son <b>anónimas</b>: no se guarda tu nombre ni tu usuario. Responde con sinceridad. 1 = totalmente en desacuerdo, 5 = totalmente de acuerdo.</div></div>
    {d.preguntas.map((p: any, i: number) => <div key={i} className="card" style={{ marginTop: 12 }}>
      <div style={{ fontWeight: 600, marginBottom: 8 }}>{i + 1}. {p.q}</div>
      {p.t === 'escala' ? <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{[1, 2, 3, 4, 5].map(n => <button key={n} type="button" className={r[i] === n ? 'btn btn-primary' : 'btn btn-sec'} style={{ minWidth: 48 }} onClick={() => setR(r.map((x, k) => k === i ? n : x))}>{n}</button>)}</div>
        : <textarea rows={3} style={{ width: '100%' }} maxLength={2000} value={r[i] || ''} onChange={e => setR(r.map((x, k) => k === i ? e.target.value : x))} />}</div>)}
    {aviso && <div className="info-box" style={{ marginTop: 12 }}>{aviso}</div>}
    <button className="btn btn-primary" style={{ marginTop: 14, width: '100%' }} disabled={env || !r.some(x => x !== null && x !== '')} onClick={enviar}>{env ? 'Enviando…' : 'Enviar respuestas'}</button>
  </div>
}
