// Formato de fechas del sistema: dd-mm-aaaa (se guardan como aaaa-mm-dd)
export const aVista = (v: any): string => { if (!v) return ''; const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v)); return m ? `${m[3]}-${m[2]}-${m[1]}` : String(v) }
export const aIso = (t: string): string => { const m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(t.trim()); if (!m) return ''; const d = +m[1], mo = +m[2], a = +m[3]; const f = new Date(Date.UTC(a, mo - 1, d)); return f.getUTCFullYear() === a && f.getUTCMonth() === mo - 1 && f.getUTCDate() === d ? `${a}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}` : '' }
// Fecha y hora: 03-12-2026 09:16
export const fechaHora = (v: any): string => { if (!v) return ''; const d = new Date(v); if (isNaN(+d)) return aVista(v); const l = new Date(+d - 5 * 3600e3); return `${String(l.getUTCDate()).padStart(2, '0')}-${String(l.getUTCMonth() + 1).padStart(2, '0')}-${l.getUTCFullYear()} ${String(l.getUTCHours()).padStart(2, '0')}:${String(l.getUTCMinutes()).padStart(2, '0')}` }
// Convierte cualquier fecha ISO (aaaa-mm-dd) dentro de un texto a dd-mm-aaaa
export const textoConFechas = (t: string) => t.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, '$3-$2-$1')
// Monedas: "1,234.50" con separación de miles y 2 decimales
export const formatoMonto = (txt: string): { texto: string; valor: number | null } => {
  let s = txt.replace(/[^0-9.]/g, ''); const p = s.indexOf('.'); if (p >= 0) s = s.slice(0, p + 1) + s.slice(p + 1).replace(/\./g, '').slice(0, 2)
  if (!s) return { texto: '', valor: null }
  const [e, d] = s.split('.'); const ent = (e || '0').replace(/^0+(?=\d)/, ''); const texto = ent.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (d !== undefined ? '.' + d : '')
  return { texto, valor: Number(ent + (d !== undefined && d !== '' ? '.' + d : '')) }
}
// Solo fecha (zona Lima) desde Date / ISO con hora: 03-12-2026
export const fechaCorta = (v: any): string => { if (!v) return ''; if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return aVista(v); return fechaHora(v).substring(0, 10) }
