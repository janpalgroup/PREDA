// Búsqueda de empleo por niveles de precisión según el CV (mejorado): del cargo exacto a cargos cercanos.
export type PerfilCV = { titulo_principal: string; equivalentes: string[]; relacionados: string[]; habilidades: string[]; anios: number; nivel: string; industrias: string[] }
export const NIVELES: Record<number, { nombre: string; desc: string }> = {
  1: { nombre: 'Exacta', desc: 'El cargo que eligió más sus habilidades clave' },
  2: { nombre: 'Equivalente', desc: 'Otros nombres del mismo puesto (mismo trabajo, distinto título)' },
  3: { nombre: 'Relacionada', desc: 'Cargos cercanos donde su experiencia también aplica' },
  4: { nombre: 'Amplia', desc: 'Por habilidades e industria, sin importar el título' } }
const uniq = (a: string[]) => Array.from(new Set(a.map(x => x.trim()).filter(Boolean)))
export const norm = (s: string) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9+#. ]/g, ' ').replace(/\s+/g, ' ').trim()
export function limpiarPerfil(p: any, cargoBase: string): PerfilCV {
  const arr = (x: any, n: number) => uniq(Array.isArray(x) ? x.map(String) : []).slice(0, n)
  return { titulo_principal: String(p?.titulo_principal || cargoBase || '').trim(), equivalentes: arr(p?.equivalentes, 4), relacionados: arr(p?.relacionados, 4), habilidades: arr(p?.habilidades, 12), anios: Math.max(0, Math.min(60, Number(p?.anios) || 0)), nivel: String(p?.nivel || '').toLowerCase(), industrias: arr(p?.industrias, 5) }
}
// Consultas por nivel (máx. 6 en total para cuidar la cuota gratuita de las búsquedas)
export function armarConsultas(perfil: PerfilCV, cargosUsuario: string[], niveles: number[]): { q: string; nivel: number }[] {
  const out: { q: string; nivel: number }[] = []; const hab = perfil.habilidades; const base = uniq([...cargosUsuario, perfil.titulo_principal]).slice(0, 2)
  if (niveles.includes(1)) base.forEach(c => out.push({ q: c + (hab[0] ? ' ' + hab[0] : ''), nivel: 1 }))
  if (niveles.includes(2)) perfil.equivalentes.slice(0, 2).forEach(c => out.push({ q: c, nivel: 2 }))
  if (niveles.includes(3)) perfil.relacionados.slice(0, 2).forEach(c => out.push({ q: c, nivel: 3 }))
  if (niveles.includes(4) && hab.length >= 2) out.push({ q: hab.slice(0, 3).join(' '), nivel: 4 })
  const vistos = new Set<string>(); return out.filter(x => { const k = norm(x.q); if (!k || vistos.has(k)) return false; vistos.add(k); return true }).slice(0, 6)
}
const toks = (s: string) => new Set(norm(s).split(' ').filter(t => t.length > 2 && !['de', 'del', 'las', 'los', 'para', 'con', 'y'].includes(t)))
const sim = (a: Set<string>, b: Set<string>) => { if (!a.size || !b.size) return 0; let n = 0; a.forEach(x => b.has(x) && n++); return n / Math.min(a.size, b.size) }
// Afinidad objetiva (0-100) entre el CV y un aviso: título parecido + habilidades presentes + nivel de cargo coherente
export function puntuarOferta(perfil: PerfilCV, o: { titulo?: string; descripcion?: string; descripcion_larga?: string }): { score: number; coincidencias: string[] } {
  const titulo = String(o.titulo || ''); const texto = norm(titulo + ' ' + (o.descripcion_larga || o.descripcion || ''))
  const tt = toks(titulo); const titulos = [perfil.titulo_principal, ...perfil.equivalentes, ...perfil.relacionados]
  const tsim = Math.max(0, ...titulos.map((t, i) => sim(toks(t), tt) * (i === 0 ? 1 : i <= perfil.equivalentes.length ? 0.9 : 0.65)))
  const coin = perfil.habilidades.filter(h => { const n = norm(h); return n && (` ${texto} `).includes(` ${n} `) || (n.length > 3 && texto.includes(n)) })
  const hs = perfil.habilidades.length ? Math.min(1, coin.length / Math.min(perfil.habilidades.length, 6)) : 0.4
  const jr = /practicante|trainee|pasante|junior|\bjr\b|auxiliar/.test(norm(titulo)), sr = /gerente|director|jefe|head|lider|senior|\bsr\b/.test(norm(titulo))
  const alto = /senior|jefatura|gerencia/.test(perfil.nivel) || perfil.anios >= 8, bajo = /practicante|junior/.test(perfil.nivel) || (perfil.anios > 0 && perfil.anios < 2)
  const niv = (alto && jr) || (bajo && sr) ? 0 : 1
  return { score: Math.round(100 * (0.45 * tsim + 0.4 * hs + 0.15 * niv)), coincidencias: coin }
}
export const etiquetaAfinidad = (n: number) => n >= 80 ? 'Alta' : n >= 60 ? 'Media' : 'Baja'
