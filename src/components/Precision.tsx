'use client'
import { NIVELES } from '@/lib/precision'
// Elección de niveles de precisión de la búsqueda (de cargo exacto a cargos cercanos) y su insignia en cada oferta.
export function SelectorPrecision({ niveles, setNiveles }: { niveles: number[]; setNiveles: (n: number[]) => void }) {
  const t = (n: number) => setNiveles(niveles.includes(n) ? (niveles.length > 1 ? niveles.filter(x => x !== n) : niveles) : [...niveles, n].sort())
  return <div style={{ margin: '4px 0 12px' }}>
    <div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 6 }}>Precisión de la búsqueda: PREDA lee su CV y busca por niveles. Más niveles = más resultados, menos exactos.</div>
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{[1, 2, 3, 4].map(n => <label key={n} style={{ cursor: 'pointer', padding: '7px 11px', borderRadius: 9, fontSize: 12, border: '1px solid ' + (niveles.includes(n) ? 'var(--ok)' : 'var(--border)'), background: niveles.includes(n) ? 'rgba(26,173,110,.08)' : 'transparent', maxWidth: 230 }}>
      <input type="checkbox" checked={niveles.includes(n)} onChange={() => t(n)} style={{ width: 'auto', marginRight: 6 }} /><b>{n}. {NIVELES[n].nombre}</b><div style={{ color: 'var(--text-3)', fontSize: 11, marginTop: 2 }}>{NIVELES[n].desc}</div></label>)}</div></div>
}
export function InsigniaPrecision({ o }: { o: any }) {
  if (!o?.nivel) return null
  const col = o.afinidad >= 80 ? 'var(--ok)' : o.afinidad >= 60 ? 'var(--warn)' : 'var(--err)'
  return <div style={{ fontSize: 11, marginTop: 3, display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
    <span style={{ padding: '1px 8px', borderRadius: 10, border: '1px solid ' + col, color: col }}>Afinidad {o.precision}</span>
    <span style={{ padding: '1px 8px', borderRadius: 10, border: '1px solid var(--border)', color: 'var(--text-3)' }}>Nivel {o.nivel}: {NIVELES[o.nivel]?.nombre}</span>
    {(o.coincidencias || []).length > 0 && <span style={{ color: 'var(--text-3)' }}>Coincide: {o.coincidencias.slice(0, 5).join(', ')}</span>}</div>
}
