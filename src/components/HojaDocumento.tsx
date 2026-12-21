'use client'
import React from 'react'
// Hoja de un contrato/documento: título centrado, cláusulas en negrita, firmas en dos columnas (igual que el PDF).
export default function HojaDocumento({ contenido }: { contenido: string }) {
  const lineas = String(contenido || '').split('\n'); let firmas = false
  return <div className="hoja vista" style={{ maxWidth: 780, margin: '0 auto', padding: '44px 52px', fontFamily: 'Georgia, "Times New Roman", serif', fontSize: 13, lineHeight: 1.65, textAlign: 'justify' }}>
    {lineas.map((l, i) => {
      if (/^_{5,}/.test(l.trim())) firmas = true
      if (firmas && /\S\s{3,}\S/.test(l)) { const [a, b] = l.trim().split(/\s{3,}/); return <div key={i} className="firmas" style={{ textAlign: 'left', gap: 40 }}><span>{a}</span><span>{b}</span></div> }
      if (firmas && /^_{5,}/.test(l.trim())) { const p = l.trim().split(/\s{3,}/); return <div key={i} className="firmas" style={{ marginTop: 40 }}>{p.map((x, k) => <span key={k}>{x}</span>)}</div> }
      if (i === 0) return <div key={i} style={{ textAlign: 'center', fontWeight: 700, fontSize: 15, marginBottom: 10 }}>{l}</div>
      if (/^CLÁUSULA\s/.test(l)) return <div key={i} className="cl" style={{ fontWeight: 700, marginTop: 10 }}>{l}</div>
      return <div key={i} style={{ whiteSpace: 'pre-wrap', minHeight: l.trim() ? undefined : 8 }}>{l}</div>
    })}
  </div>
}
