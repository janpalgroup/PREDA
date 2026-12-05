'use client'
import { useEffect, useRef, useState } from 'react'
import { aVista, aIso, formatoMonto } from '@/lib/fecha'
import { simbolo } from '@/lib/moneda'
type Ev = { target: { value: string } }
// Fecha en formato dd-mm-aaaa (escribiendo o con el calendario). Emite aaaa-mm-dd.
export function FechaInput({ value, onChange, disabled, style, className, placeholder, min, max, required }: { value?: string | null; onChange?: (e: Ev) => void; disabled?: boolean; style?: React.CSSProperties; className?: string; placeholder?: string; min?: string; max?: string; required?: boolean }) {
  const [t, setT] = useState(aVista(value)); const nat = useRef<HTMLInputElement>(null)
  useEffect(() => { if ((value || '') !== aIso(t)) setT(aVista(value)) }, [value])  // eslint-disable-line
  const escribir = (raw: string) => {
    const d = raw.replace(/\D/g, '').slice(0, 8); const txt = d.length > 4 ? d.slice(0, 2) + '-' + d.slice(2, 4) + '-' + d.slice(4) : d.length > 2 ? d.slice(0, 2) + '-' + d.slice(2) : d
    setT(txt); if (!txt) onChange?.({ target: { value: '' } }); else { const iso = aIso(txt); if (iso && (!min || iso >= min) && (!max || iso <= max)) onChange?.({ target: { value: iso } }) }
  }
  const invalida = !!t && t.length === 10 && !aIso(t)
  return (
    <div style={{ position: 'relative', ...style }} className={className}>
      <input type="text" inputMode="numeric" autoComplete="off" disabled={disabled} required={required} placeholder={placeholder || 'dd-mm-aaaa'} maxLength={10} value={t} onChange={e => escribir(e.target.value)} style={{ width: '100%', paddingRight: 34, borderColor: invalida ? '#e55' : undefined }} />
      <button type="button" disabled={disabled} tabIndex={-1} aria-label="Abrir calendario" onClick={() => { const n: any = nat.current; try { n?.showPicker ? n.showPicker() : n?.click() } catch { n?.click() } }} style={{ position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 0, cursor: 'pointer', fontSize: 15, padding: 2 }}>📅</button>
      <input ref={nat} type="date" tabIndex={-1} aria-hidden min={min} max={max} value={value || ''} onChange={e => { setT(aVista(e.target.value)); onChange?.({ target: { value: e.target.value } }) }} style={{ position: 'absolute', right: 0, bottom: 0, width: 1, height: 1, opacity: 0, pointerEvents: 'none' }} />
    </div>)
}
// Monto con el símbolo de la moneda de la empresa y separación de miles/decimales mientras se escribe. Emite el número como texto.
export function MonedaInput({ value, onChange, disabled, style, placeholder, required }: { value?: number | string | null; onChange?: (e: Ev) => void; disabled?: boolean; style?: React.CSSProperties; placeholder?: string; required?: boolean }) {
  const num = (v: any) => v === '' || v === null || v === undefined ? null : Number(v)
  const fmt = (v: any) => { const n = num(v); return n === null || isNaN(n) ? '' : n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) }
  const [t, setT] = useState(fmt(value)); const foco = useRef(false)
  useEffect(() => { if (!foco.current && num(value) !== formatoMonto(t).valor) setT(fmt(value)) }, [value])  // eslint-disable-line
  return (
    <div style={{ position: 'relative', ...style }}>
      <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', fontSize: 13, color: 'var(--text-3)', pointerEvents: 'none' }}>{simbolo()}</span>
      <input type="text" inputMode="decimal" autoComplete="off" disabled={disabled} required={required} placeholder={placeholder || '0.00'} value={t} style={{ width: '100%', paddingLeft: 12 + simbolo().length * 8, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}
        onFocus={() => { foco.current = true }}
        onChange={e => { const r = formatoMonto(e.target.value); setT(r.texto); onChange?.({ target: { value: r.valor === null ? '' : String(r.valor) } }) }}
        onBlur={() => { foco.current = false; const n = formatoMonto(t).valor; setT(n === null ? '' : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })) }} />
    </div>)
}
