'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { claveDeRuta } from '@/lib/permisos'
import { useMoneda } from '@/components/RrhhUi'
import AppShell, { NavSec } from '@/components/AppShell'
const NAV: NavSec[] = [{ s: 'MI PORTAL', i: [{ href: '/portal/mi', l: 'Mi portal', e: '🪪' }, { href: '/portal/mi/marcar', l: 'Marcar asistencia', e: '📍' }, { href: '/portal/mi/aprobaciones', l: 'Aprobaciones', e: '✅' }] }]
export default function PortalLayout({ children }: { children: React.ReactNode }) {
  const mon = useMoneda(); const router = useRouter(); const [user, setUser] = useState<any>(null)
  useEffect(() => { fetch('/api/auth/session').then(r => r.json()).then(d => { if (!d.user || !d.user.empresa_id) { router.push('/'); return } setUser(d.user) }) }, [])
  const nav = NAV.map(sec => ({ ...sec, i: sec.i.filter(it => { const k = claveDeRuta(it.href); return !!user && !!k && (user.permisos || []).includes(k) }) })).filter(sec => sec.i.length > 0)
  const pie = <button className="navbtn" style={{ color: 'var(--accent2)' }} onClick={() => router.push('/modulos')}><span style={{ width: 18, textAlign: 'center' }}>🏠</span>Ir a Módulos</button>
  return <AppShell badge="MI PORTAL" badgeStyle={{ background: 'rgba(30,200,120,.15)', color: 'var(--ok)' }} nav={nav} user={user} pie={pie}><div className="rrhh-scroll" key={mon}>{children}</div></AppShell>
}
