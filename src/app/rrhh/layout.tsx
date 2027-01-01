'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { claveDeRuta } from '@/lib/permisos'
import { useMoneda } from '@/components/RrhhUi'
import AppShell, { NavSec } from '@/components/AppShell'
const NAV: NavSec[] = [
  { s: 'PANEL', i: [{ href: '/rrhh/dashboard', l: 'Panel 360', e: '📊' }, { href: '/rrhh/alertas', l: 'Alertas', e: '🔔' }] },
  { s: 'PERSONAL', i: [{ href: '/rrhh/empleados', l: 'Empleados', e: '👥' }, { href: '/rrhh/asistencia', l: 'Asistencia', e: '🕒' }, { href: '/rrhh/marcaciones', l: 'Marcaciones y sedes', e: '📍' }, { href: '/rrhh/descansos', l: 'Descansos semanales', e: '🛌' }, { href: '/rrhh/vacaciones', l: 'Vacaciones', e: '🏖️' }] },
  { s: 'PLANILLA', i: [{ href: '/rrhh/planilla', l: 'Planilla y boletas', e: '💰' }] },
  { s: 'DOCUMENTOS', i: [{ href: '/rrhh/documentos', l: 'Contratos y documentos', e: '📑' }, { href: '/rrhh/equipos', l: 'Equipos comerciales', e: '👥' }, { href: '/rrhh/desarrollo', l: 'Objetivos y capacitación', e: '🎯' }, { href: '/rrhh/ciclo', l: 'Ingreso, salida y movimientos', e: '🔄' }, { href: '/rrhh/memos', l: 'Memos y disciplina', e: '⚠️' }] },
  { s: 'ANÁLISIS', i: [{ href: '/rrhh/reportes', l: 'Reportes', e: '📈' }, { href: '/rrhh/config', l: 'Configuración RR.HH.', e: '⚙️' }] },
]
export default function RrhhLayout({ children }: { children: React.ReactNode }) {
  const mon = useMoneda(); const router = useRouter(); const [user, setUser] = useState<any>(null); const [n, setN] = useState<number | null>(null)
  useEffect(() => { fetch('/api/rrhh/alertas').then(r => r.json()).then(d => setN(typeof d.criticas === 'number' ? d.criticas : null)).catch(() => {}) }, [])
  useEffect(() => { fetch('/api/auth/session').then(r => r.json()).then(d => { if (!d.user || !d.user.empresa_id) { router.push('/'); return } setUser(d.user) }) }, [])
  const ok = (href: string) => { const k = claveDeRuta(href); return !!user && !!k && (user.permisos || []).includes(k) }
  const nav = NAV.map(sec => ({ ...sec, i: sec.i.filter(it => ok(it.href)).map(it => it.href === '/rrhh/alertas' && n ? { ...it, l: 'Alertas (' + n + ')' } : it) })).filter(sec => sec.i.length > 0)
  const pie = <button className="navbtn" style={{ color: 'var(--accent2)' }} onClick={() => router.push('/modulos')}><span style={{ width: 18, textAlign: 'center' }}>🏠</span>Ir a Módulos</button>
  return <AppShell badge="RR.HH." badgeStyle={{ background: 'rgba(232,163,30,.15)', color: '#e8a31e' }} nav={nav} user={user} pie={pie}><div className="rrhh-scroll" key={mon}>{children}</div></AppShell>
}
