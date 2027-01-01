'use client'
import { useState } from 'react'
import { fuerza } from '@/lib/clave'
// Campo de contraseña con ojo para ver lo escrito y (opcional) medidor de fuerza
export default function PasswordInput({ value, onChange, placeholder, autoComplete = 'new-password', onEnter, medidor }: { value: string; onChange: (v: string) => void; placeholder?: string; autoComplete?: string; onEnter?: () => void; medidor?: boolean }) {
  const [ver, setVer] = useState(false); const f = fuerza(value || '')
  return <div>
    <div style={{ position: 'relative' }}>
      <input type={ver ? 'text' : 'password'} value={value} placeholder={placeholder} autoComplete={autoComplete} onChange={e => onChange(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && onEnter) onEnter() }} style={{ paddingRight: 40 }} />
      <button type="button" onClick={() => setVer(!ver)} title={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'} style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: 'var(--text-3)', display: 'flex' }}>
        {ver ? <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" /><line x1="1" y1="1" x2="23" y2="23" /></svg>
          : <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>}
      </button>
    </div>
    {medidor && value && <div style={{ marginTop: 4 }}><div style={{ height: 4, borderRadius: 2, background: 'var(--border)' }}><div style={{ height: 4, borderRadius: 2, width: f.n * 25 + '%', background: f.n < 2 ? '#e55' : f.n < 3 ? '#e8a31e' : 'var(--ok)', transition: '.2s' }} /></div><div style={{ fontSize: 10, color: 'var(--text-3)', marginTop: 2 }}>{f.t} · mínimo 10 caracteres, mayúsculas, minúsculas y número</div></div>}
  </div>
}
