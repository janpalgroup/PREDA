'use client'
import { useEffect, useState } from 'react'
export default function SeguridadEstado() {
  const [d, setD] = useState<any>(null)
  useEffect(() => { fetch('/api/config-sistema/seguridad').then(r => r.json()).then(setD).catch(() => {}) }, [])
  if (!d || d.error) return null
  const F = ({ ok, t, ayuda }: { ok: boolean; t: string; ayuda?: string }) => <div style={{ display: 'flex', gap: 8, padding: '6px 0', fontSize: 12, borderTop: '1px solid var(--border)' }}><span>{ok ? '✅' : '⚠️'}</span><div><b>{t}</b>{!ok && ayuda && <div style={{ color: 'var(--text-3)', marginTop: 2 }}>{ayuda}</div>}</div></div>
  return <div className="card" style={{ marginBottom: 14 }}><div className="card-title">🛡️ Estado de seguridad</div>
    <F ok={d.jwt_propio && d.jwt_largo} t="Secreto de sesión propio (JWT_SECRET)" ayuda="Cree en Vercel → Settings → Environment Variables la variable JWT_SECRET con un texto aleatorio de 32+ caracteres y redespliegue. Todos deberán volver a ingresar." />
    <F ok={!!d.datakey} t="Clave de cifrado de datos sensibles (DATA_KEY)" ayuda="Cree en Vercel la variable DATA_KEY (texto aleatorio de 32+ caracteres) ANTES de recibir fichas de candidatos y guárdela aparte: si se pierde o cambia, la salud/discapacidad ya cifradas no se podrán leer." />
    <F ok={d.bloqueo_login} t="Bloqueo por intentos fallidos de ingreso" ayuda="Ejecute el SQL v26 (ejecutar_en_supabase_v26.sql) en Supabase." />
    <F ok={d.admins_activos >= 2} t={`Administradores activos: ${d.admins_activos}`} ayuda="Conviene tener al menos 2 para no quedar bloqueado." />
    <div style={{ fontSize: 11, color: 'var(--text-3)', paddingTop: 6 }}>Intentos fallidos de ingreso en las últimas 24 h: <b>{d.fallos_24h}</b></div></div>
}
