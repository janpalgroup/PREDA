'use client'
import EquipoPanel from '@/components/EquipoPanel'
export default function EquipoPage() {
  return <div style={{ padding: 20, maxWidth: 1100 }}><div style={{ fontSize: 20, fontWeight: 800, marginBottom: 4 }}>Administración de mi empresa</div><div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 14 }}>Usuarios, accesos y contraseñas de su empresa.</div><EquipoPanel /></div>
}
