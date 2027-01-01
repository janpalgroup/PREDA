// Lectura DIRECTA y gratuita (sin API key) de los listados públicos de LinkedIn, Computrabajo y Bumeran.
// Son lectores "de mejor esfuerzo": si un portal cambia su página o bloquea el servidor, esa fuente se informa como fallida y las demás siguen.
export type OfertaPortal = { titulo: string; empresa: string; ubicacion: string; url: string; plataforma: string; publicado?: string; descripcion?: string }

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
export const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const txt = (h: string) => h.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim()

export async function linkedinGuest(cargo: string, lugar: string, dias = 30): Promise<OfertaPortal[]> {
  const u = 'https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=' + encodeURIComponent(cargo) + '&location=' + encodeURIComponent(lugar) + '&f_TPR=r' + dias * 86400 + '&start=0'
  const r = await fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'es-PE,es;q=0.9' }, signal: AbortSignal.timeout(8000) })
  if (!r.ok) throw new Error('LinkedIn respondió ' + r.status)
  const h = await r.text(); const out: OfertaPortal[] = []
  for (const bloque of h.split(/<li>/i).slice(1)) {
    const href = (bloque.match(/href="(https:\/\/[^"]*linkedin\.com\/jobs\/view\/[^"]+)"/i) || [])[1]; if (!href) continue
    const titulo = txt((bloque.match(/base-search-card__title[^>]*>([\s\S]*?)<\/h3>/i) || [])[1] || '')
    const empresa = txt((bloque.match(/base-search-card__subtitle[^>]*>([\s\S]*?)<\/h4>/i) || [])[1] || '')
    const ubicacion = txt((bloque.match(/job-search-card__location[^>]*>([\s\S]*?)<\/span>/i) || [])[1] || '')
    const publicado = (bloque.match(/datetime="([^"]+)"/i) || [])[1]
    if (titulo) out.push({ titulo, empresa, ubicacion, url: href.replace(/&amp;/g, '&'), plataforma: 'LinkedIn', publicado })
  }
  return out
}

export async function computrabajoListado(cargo: string, depto: string): Promise<OfertaPortal[]> {
  const u = 'https://pe.computrabajo.com/trabajo-de-' + slug(cargo) + (depto ? '-en-' + slug(depto) : '') + '?pubdate=30'
  const r = await fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'es-PE,es;q=0.9' }, signal: AbortSignal.timeout(8000) })
  if (!r.ok) throw new Error('Computrabajo respondió ' + r.status)
  const h = await r.text(); const out: OfertaPortal[] = []
  for (const b of h.split(/<article/i).slice(1)) {
    const m = b.match(/<a[^>]+href="(\/ofertas-de-trabajo\/[^"#?]+)[^"]*"[^>]*>([\s\S]*?)<\/a>/i); if (!m) continue
    const titulo = txt(m[2]); if (!titulo) continue
    const empresa = txt((b.match(/<a[^>]+href="\/empresas?\/[^"]*"[^>]*>([\s\S]*?)<\/a>/i) || b.match(/class="[^"]*fc_base[^"]*t_ellipsis[^"]*"[^>]*>([\s\S]*?)<\/a>/i) || [])[1] || '')
    const ubicacion = txt((b.match(/<span class="mr10">([\s\S]*?)<\/span>/i) || b.match(/<p class="fs16 fc_base mt5">([\s\S]*?)<\/p>/i) || [])[1] || '')
    out.push({ titulo, empresa, ubicacion, url: 'https://pe.computrabajo.com' + m[1], plataforma: 'Computrabajo' })
  }
  return out
}

// Laborum usa la misma plataforma que Bumeran; se prueban los identificadores de sitio conocidos y se informa con claridad si ninguno responde.
export async function laborumApi(cargo: string): Promise<OfertaPortal[]> {
  let ultimo = 'sin respuesta'
  for (const site of ['LBPE', 'LAPE', 'LBPR']) {
    try {
      const r = await fetch('https://www.laborum.pe/api/avisos/searchV2?pageSize=20&page=0&sort=RECIENTES', { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/json', 'x-site-id': site, 'Accept': 'application/json' }, body: JSON.stringify({ filtros: [], query: cargo, busqueda: cargo }), signal: AbortSignal.timeout(7000) })
      if (!r.ok) { ultimo = 'respondió ' + r.status; continue }
      const d: any = await r.json(); const out: OfertaPortal[] = []
      for (const a of (d.content || d.avisos || [])) { const id = a.id || a.idAviso; const titulo = String(a.titulo || a.title || ''); if (!id || !titulo) continue
        out.push({ titulo, empresa: a.empresa || a.nombreEmpresa || '', ubicacion: a.localizacion || a.ubicacion || '', url: 'https://www.laborum.pe/empleos/' + slug(titulo) + '-' + id + '.html', plataforma: 'Laborum', publicado: a.fechaPublicacion, descripcion: txt(String(a.detalle || '')).substring(0, 260) }) }
      if (out.length) return out
      ultimo = 'sin resultados'
    } catch (e: any) { ultimo = e?.message || 'error' }
  }
  throw new Error('Laborum: ' + ultimo)
}
export async function bumeranApi(cargo: string): Promise<OfertaPortal[]> {
  const r = await fetch('https://www.bumeran.com.pe/api/avisos/searchV2?pageSize=20&page=0&sort=RECIENTES', {
    method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/json', 'x-site-id': 'BMPE', 'Accept': 'application/json' },
    body: JSON.stringify({ filtros: [], query: cargo, busqueda: cargo }), signal: AbortSignal.timeout(8000),
  })
  if (!r.ok) throw new Error('Bumeran respondió ' + r.status)
  const d: any = await r.json(); const out: OfertaPortal[] = []
  for (const a of (d.content || d.avisos || [])) {
    const id = a.id || a.idAviso; const titulo = String(a.titulo || a.title || ''); if (!id || !titulo) continue
    out.push({ titulo, empresa: a.empresa || a.nombreEmpresa || '', ubicacion: a.localizacion || a.ubicacion || '', url: 'https://www.bumeran.com.pe/empleos/' + slug(titulo) + '-' + id + '.html', plataforma: 'Bumeran', publicado: a.fechaPublicacion, descripcion: txt(String(a.detalle || '')).substring(0, 260) })
  }
  return out
}
