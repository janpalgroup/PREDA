'use client'
import { Suspense, useState } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import PasswordInput from '@/components/PasswordInput'
function Form() {
  const q = useSearchParams(); const router = useRouter(); const token = q.get('token') || ''
  const [p1, setP1] = useState(''); const [p2, setP2] = useState(''); const [err, setErr] = useState(''); const [ok, setOk] = useState(false); const [ld, setLd] = useState(false)
  async function enviar(e: any) {
    e.preventDefault(); setErr('')
    if (p1 !== p2) { setErr('Las contraseñas no coinciden'); return }
    setLd(true)
    try { const r = await fetch('/api/auth/restablecer', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, password: p1 }) }); const d = await r.json(); if (r.ok) setOk(true); else setErr(d.error || 'Error') } catch (x: any) { setErr(x.message) }
    setLd(false)
  }
  return <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)', padding: 20 }}>
    <div className="card" style={{ width: '100%', maxWidth: 400 }}>
      <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 12, textAlign: 'center' }}>Crear nueva contraseña</div>
      {ok ? <div><div style={{ color: 'var(--ok)', marginBottom: 12 }}>✅ Contraseña cambiada. Ya puede ingresar.</div><button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={() => router.push('/')}>Ir a ingresar</button></div>
        : !token ? <div style={{ color: 'var(--err)' }}>Enlace inválido. Pida otra solicitud en la pantalla de ingreso.</div>
        : <form onSubmit={enviar}>
          <div className="field"><label>Nueva contraseña</label><PasswordInput value={p1} onChange={setP1} medidor /></div>
          <div className="field"><label>Confirmar contraseña</label><PasswordInput value={p2} onChange={setP2} /></div>
          {err && <div style={{ color: 'var(--err)', fontSize: 12, marginBottom: 10 }}>{err}</div>}
          <button type="submit" className="btn btn-primary" disabled={ld || !p1 || !p2} style={{ width: '100%', justifyContent: 'center' }}>{ld ? 'Guardando…' : 'Cambiar contraseña'}</button></form>}
    </div></div>
}
export default function Page() { return <Suspense fallback={null}><Form /></Suspense> }
