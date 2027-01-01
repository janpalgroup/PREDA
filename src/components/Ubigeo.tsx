'use client'
import { UBIGEO } from '@/lib/ubigeo-data'
export const DEPARTAMENTOS_PE = UBIGEO.map(x => x[0])
export const provinciasDe = (dep: string) => (UBIGEO.find(x => x[0] === dep)?.[1] || []).map(p => p[0])
export const distritosDe = (dep: string, prov: string) => (UBIGEO.find(x => x[0] === dep)?.[1].find(p => p[0] === prov)?.[1]) || []
export const TODAS_PROVINCIAS = Array.from(new Set(UBIGEO.flatMap(x => x[1].map(p => p[0])))).sort((a, b) => a.localeCompare(b, 'es'))
// Tres desplegables encadenados: Departamento → Provincia → Distrito (todo el Perú, sin restricciones)
export default function Ubigeo({ v, onChange, req }: { v: { departamento?: string; provincia?: string; distrito?: string }; onChange: (n: { departamento: string; provincia: string; distrito: string }) => void; req?: boolean }) {
  const dep = v.departamento || '', prov = v.provincia || '', dis = v.distrito || ''
  const provs = provinciasDe(dep), diss = distritosDe(dep, prov)
  return <>
    <div className="field"><label>Departamento{req ? ' *' : ''}</label><select value={dep} onChange={e => onChange({ departamento: e.target.value, provincia: '', distrito: '' })}><option value="">— Seleccione —</option>{DEPARTAMENTOS_PE.map(x => <option key={x}>{x}</option>)}{dep && !DEPARTAMENTOS_PE.includes(dep) && <option>{dep}</option>}</select></div>
    <div className="field"><label>Provincia{req ? ' *' : ''}</label><select value={prov} disabled={!dep} onChange={e => onChange({ departamento: dep, provincia: e.target.value, distrito: '' })}><option value="">{dep ? '— Seleccione —' : 'Elija primero el departamento'}</option>{provs.map(x => <option key={x}>{x}</option>)}{prov && !provs.includes(prov) && <option>{prov}</option>}</select></div>
    <div className="field"><label>Distrito{req ? ' *' : ''}</label><select value={dis} disabled={!prov} onChange={e => onChange({ departamento: dep, provincia: prov, distrito: e.target.value })}><option value="">{prov ? '— Seleccione —' : 'Elija primero la provincia'}</option>{diss.map(x => <option key={x}>{x}</option>)}{dis && !diss.includes(dis) && <option>{dis}</option>}</select></div>
  </>
}
// Ciudad: desplegable con todas las provincias del Perú (se puede escribir para filtrar)
export function CiudadSelect({ value, onChange, label = 'Ciudad' }: { value: string; onChange: (v: string) => void; label?: string }) {
  return <div className="field"><label>{label}</label><input list="lista-ciudades-pe" value={value || ''} placeholder="Escriba o elija…" onChange={e => onChange(e.target.value)} /><datalist id="lista-ciudades-pe">{TODAS_PROVINCIAS.map(x => <option key={x} value={x} />)}</datalist></div>
}
