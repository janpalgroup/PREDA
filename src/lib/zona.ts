// Clasificación de la ubicación de una oferta frente a la zona elegida (distritos / provincia / departamento) y puntaje de compatibilidad.
import { UBIGEO } from '@/lib/ubigeo-data'
export type ZonaSel = { departamento?: string; provincia?: string; distritos?: string[] }
export type Zona = 'zona' | 'otra' | 'sin_dato'
const n = (s: any) => ' ' + String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ ]/g, ' ').replace(/\s+/g, ' ').trim() + ' '
const tiene = (t: string, nombre: string) => t.includes(n(nombre))

export function clasificarZona(textoUbicacion: string, sel: ZonaSel): { zona: Zona; lugar: string } {
  const t = n(textoUbicacion)
  if (t.trim().length < 3) return { zona: 'sin_dato', lugar: '' }
  const dep = UBIGEO.find(x => x[0] === sel.departamento)
  const prov = dep?.[1].find(p => p[0] === sel.provincia)
  const elegidos = (sel.distritos || []).filter(Boolean)
  const esAmbiguo = (d: string) => n(d) === n(sel.provincia) || n(d) === n(sel.departamento)   // «Lima» es distrito, provincia y departamento
  const coincideDistrito = (d: string) => esAmbiguo(d) ? /cercado/.test(t) : tiene(t, d)
  // 1) Distritos elegidos: si el texto nombra uno, está en la zona
  for (const d of elegidos) if (coincideDistrito(d)) return { zona: 'zona', lugar: d }
  // 2) Sin distritos elegidos: vale cualquier distrito de la provincia, o la provincia/departamento por nombre
  if (!elegidos.length) {
    if (prov) { for (const d of prov[1]) if (!esAmbiguo(d) && d.length >= 3 && tiene(t, d)) return { zona: 'zona', lugar: d }; if (sel.provincia && tiene(t, sel.provincia)) return { zona: 'zona', lugar: sel.provincia } }
    else if (dep && tiene(t, dep[0])) return { zona: 'zona', lugar: dep[0] }
  }
  // 3) Otros distritos del mismo departamento, o otros departamentos, nombrados con claridad
  const otros: string[] = []
  if (dep) for (const p of dep[1]) for (const d of p[1]) if (d.length >= 3 && !esAmbiguo(d) && !elegidos.some(e => n(e) === n(d))) otros.push(d)
  for (const d of otros) if (tiene(t, d)) return { zona: 'otra', lugar: d }
  for (const x of UBIGEO) if (x[0] !== sel.departamento && !(sel.departamento === 'Lima' && x[0] === 'Callao') && !(sel.departamento === 'Callao' && x[0] === 'Lima') && tiene(t, x[0])) return { zona: 'otra', lugar: x[0] }
  return { zona: 'sin_dato', lugar: '' }
}

export const puntajeUbicacion = (z: Zona) => z === 'zona' ? 100 : z === 'sin_dato' ? 55 : 0
export const puntajeFrescura = (dias: number | null | undefined) => dias == null ? 55 : dias <= 3 ? 100 : dias <= 7 ? 90 : dias <= 15 ? 75 : dias <= 30 ? 55 : 30
// Compatibilidad total = contenido (cargo + habilidades + IA) 65 % · ubicación 20 % · frescura 15 %
export const compatibilidadTotal = (contenido: number, z: Zona, dias: number | null | undefined) => Math.round(0.65 * contenido + 0.2 * puntajeUbicacion(z) + 0.15 * puntajeFrescura(dias))
export const rangoDe = (c: number) => c >= 90 ? '90-100' : c >= 75 ? '75-89' : c >= 60 ? '60-74' : '<60'
