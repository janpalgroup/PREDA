// Evita duplicados como "COMERCIAL" / "Comercial" / "comercial " en cargo, área o sede.
export const clave = (s: any) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().replace(/\s+/g, ' ').toLowerCase()
const limpio = (s: any) => String(s ?? '').trim().replace(/\s+/g, ' ')
/** Valores únicos sin distinguir mayúsculas/tildes; conserva la grafía más usada. */
export function unicos(valores: any[]): string[] {
  const m = new Map<string, Map<string, number>>()
  for (const v of valores) { const t = limpio(v); if (!t) continue; const k = clave(t); const g = m.get(k) || new Map(); g.set(t, (g.get(t) || 0) + 1); m.set(k, g) }
  return [...m.values()].map(g => [...g.entries()].sort((a, b) => b[1] - a[1])[0][0]).sort((a, b) => a.localeCompare(b, 'es'))
}
/** Devuelve la grafía ya existente si el valor coincide ignorando mayúsculas; si no, el valor limpio. */
export function canonico(valor: any, existentes: any[]): string {
  const t = limpio(valor); if (!t) return ''
  const u = unicos(existentes); return u.find(x => clave(x) === clave(t)) || t
}
