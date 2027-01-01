'use client'
import { enlacesBusqueda } from '@/lib/ofertas-enlaces'
const GRUPOS = ['Portales de empleo', 'Empleo estatal', 'LinkedIn', 'Búsqueda abierta (Google)']
// Busqueda personalizada (cargo + ciudad) en todas las plataformas de empleo, incluidas LinkedIn y portales del Estado.
export default function PanelPlataformas({ cargo, ciudad, pais }: { cargo: string; ciudad: string; pais: string }) {
  const lista = enlacesBusqueda(cargo || 'profesional', ciudad || 'Lima', pais === 'Peru' ? 'Perú' : pais || 'Perú')
  return (
    <div className="card" style={{ marginBottom: 14, border: '1px solid var(--accent)' }}>
      <div className="card-title">🔗 Buscar en todas las plataformas — {cargo || 'cargo objetivo'}</div>
      <div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 10, lineHeight: 1.6 }}>Cada botón abre la plataforma con el cargo y la ciudad ya aplicados. Los portales no ofrecen API gratuita, por eso se abren directamente; los resultados de abajo vienen de Jooble.</div>
      {GRUPOS.map(gr => <div key={gr} style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 6 }}>
        <span style={{ fontSize: 10, color: 'var(--text-3)', width: 150, textTransform: 'uppercase', letterSpacing: .5 }}>{gr}</span>
        {lista.filter(x => x.grupo === gr).map(x => <a key={x.nombre} href={x.url} target="_blank" rel="noopener noreferrer" className="btn btn-sec" style={{ fontSize: 11, padding: '4px 10px', textDecoration: 'none' }} title={x.nota || ''}>{x.nombre} ↗</a>)}
      </div>)}
    </div>
  )
}
