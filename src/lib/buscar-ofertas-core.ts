import { NextResponse } from 'next/server'
import { groqChat } from '@/lib/groq'
import { supabaseAdmin } from '@/lib/supabase'
import { armarConsultas, limpiarPerfil, puntuarOferta, etiquetaAfinidad, type PerfilCV } from '@/lib/precision'
import { linkedinGuest, computrabajoListado, bumeranApi, laborumApi, type OfertaPortal } from '@/lib/portales'
import { clasificarZona, compatibilidadTotal, rangoDe, type ZonaSel } from '@/lib/zona'
import { clasificarLink, limpiarUrl, verificarLink, enParalelo } from '@/lib/ofertas'


const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

async function searchJooble(cargo: string, ub: string, key: string, sector: string): Promise<any[]> {
  const kws = sector === 'estatal' ? [cargo + ' convocatoria CAS', cargo + ' entidad publica'] : [cargo]
  const all: any[] = []
  for (const kw of kws) {
    try {
      const r = await fetch('https://jooble.org/api/' + key, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ keywords: kw, location: ub, resultonpage: 25, page: 1 }), signal: AbortSignal.timeout(8000) })
      if (!r.ok) continue
      const d = await r.json()
      ;(d.jobs || []).filter((j: any) => !/,\s*[A-Z]{2}\s*$|\b(USA|United States|EE\.?UU)\b/.test(String(j.location || ''))).forEach((j: any) => all.push(j))
    } catch {}
    await sleep(80)
  }
  return all
}

type Consulta = { plat: string; q: string }
const SITIOS_PRIVADO: [string, string][] = [['Computrabajo', 'site:pe.computrabajo.com/ofertas-de-trabajo'], ['Bumeran', 'site:bumeran.com.pe/empleos'], ['LinkedIn', 'site:linkedin.com/jobs/view'], ['Indeed', 'site:pe.indeed.com/viewjob'], ['Laborum', 'site:laborum.pe/empleos'], ['Aptitus', 'site:aptitus.com/ofertas-de-empleo'], ['Trabajando.pe', 'site:trabajando.pe/trabajo-empleo'], ['LinkedIn (publicación)', 'site:linkedin.com/posts (hiring OR "estamos buscando" OR "se busca" OR "únete")']]
// Una consulta POR PORTAL (si se juntan con OR, Google reparte mal y un solo portal domina). Orden: portal primero, así todos quedan cubiertos aunque se acabe la cuota.
function consultasGoogle(cargos: string[], city: string, sector: string, empresas: string[] = []): Consulta[] {
  const emp = empresas.length ? ' (' + empresas.map(e => '"' + e + '"').join(' OR ') + ')' : ''
  const out: Consulta[] = []
  if (sector === 'estatal') {
    for (const cargo of cargos) { const c = '"' + cargo + '"' + emp
      out.push({ plat: 'Talento Perú (SERVIR)', q: c + ' ' + city + ' convocatoria site:talentoperu.servir.gob.pe' }, { plat: 'Empleos Perú (MTPE)', q: c + ' ' + city + ' site:empleosperu.gob.pe' }, { plat: 'Estado (gob.pe)', q: c + ' ' + city + ' convocatoria CAS (site:gob.pe OR site:servir.gob.pe)' }, { plat: 'Estado (bases PDF)', q: c + ' proceso de seleccion bases (site:gob.pe) filetype:pdf' }) }
    return out
  }
  for (const [plat, site] of SITIOS_PRIVADO) for (const cargo of cargos) out.push({ plat, q: '"' + cargo + '"' + emp + ' ' + city + ' ' + site })
  return out
}

async function searchGoogle(cs: Consulta[], gk: string, cx: string, errores: string[]): Promise<{ origen: Consulta; item: any }[]> {
  const all: { origen: Consulta; item: any }[] = []
  await enParalelo(cs, 4, async (c) => {
    try {
      const r = await fetch('https://www.googleapis.com/customsearch/v1?key=' + gk + '&cx=' + cx + '&q=' + encodeURIComponent(c.q) + '&num=10&dateRestrict=d60', { signal: AbortSignal.timeout(8000) })
      const d = await r.json()
      if (d.error) { const m = 'Google: ' + String(d.error.message || d.error.code).substring(0, 160); if (!errores.includes(m)) errores.push(m) }
      ;(d.items || []).forEach((x: any) => all.push({ origen: c, item: x }))
    } catch (e: any) { const m = 'Google: ' + e.message; if (!errores.includes(m)) errores.push(m) }
  })
  return all
}

function modalidadDe(txt: string): string {
  if (/remoto|remote|home.?office|teletrabajo/i.test(txt)) return 'Remoto'
  if (/h[íi]brido|hybrid|semipresencial/i.test(txt)) return 'Hibrido'
  return 'Presencial'
}

function ofertaDeGoogle(item: any, cargo: string, sector: string, c: ReturnType<typeof clasificarLink>) {
  const snip = String(item.snippet || '').replace(/\s+/g, ' ')
  const t0 = String(item.title || cargo)
  let empresa = ''
  const m1 = t0.match(/ en (.+?)(?: - [A-Za-zÁÉÍÓÚáéíóúñ ,]+)?$/), m2 = t0.match(/^(.+?) busca personas para el cargo de (.+?)(?: en .*)?$/i)
  let titulo = t0
  if (m2) { empresa = m2[1]; titulo = m2[2] } else if (m1 && /computrabajo/i.test(c.plataforma)) empresa = m1[1]
  titulo = titulo.replace(/^(Empleo de|Trabajos? de)\s*/i, '').replace(/\s*[-|·]\s*(LinkedIn|Bumeran|Computrabajo|Indeed(\.com)?|Aptitus|Laborum|Jobs?|Empleos?).*$/i, '').replace(/\s+-\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\s+\d{4}$/i, '').trim()
  return { titulo, empresa, ubicacion: '', modalidad: modalidadDe(snip + t0), salario: 'No especificado', descripcion: snip.substring(0, 260), plataforma: c.plataforma, dias_publicado: null, link_postular: c.url, requisitos: [], sector, tipo: 'oferta_formal', fuente: 'google' }
}

function ofertaDeJooble(job: any, sector: string, c: ReturnType<typeof clasificarLink>) {
  const txt = (job.snippet || '') + ' ' + (job.title || '')
  return { titulo: String(job.title || '').replace(/<[^>]+>/g, '').trim(), empresa: job.company || '', ubicacion: job.location || '', modalidad: modalidadDe(txt), salario: job.salary || 'No especificado', descripcion: String(job.snippet || '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim().substring(0, 260), plataforma: 'Jooble', dias_publicado: null, link_postular: c.url, requisitos: [], sector, tipo: 'oferta_formal', fuente: 'jooble' }
}

// Motor de búsqueda (lo usan la pantalla de ofertas y las alertas por correo)
export async function ejecutarBusqueda(b: any): Promise<NextResponse> {
  const cargos: string[] = (Array.isArray(b.cargos) && b.cargos.length ? b.cargos : [b.cargo]).map((x: any) => String(x || '').trim()).filter(Boolean).slice(0, 4)
  const { pais, departamento, cvTexto, perfil } = b
  const distritos: string[] = (Array.isArray(b.distritos) ? b.distritos : [b.distrito]).map((x: any) => String(x || '').trim()).filter(Boolean).slice(0, 6)
  const distrito = distritos[0] || ''
  const provincia = String(b.provincia || '').trim()
  const diasMax = [3, 7, 15, 30, 60].includes(Number(b.dias)) ? Number(b.dias) : 30
  const incluirOtras = b.incluir_otras === true
  // Empresas específicas (opcional): si se llena, solo se muestran avisos de esas empresas; si está vacío, búsqueda normal
  const empresasF: string[] = (Array.isArray(b.empresas) ? b.empresas : []).map((x: any) => String(x || '').trim()).filter((x: string) => x.length >= 2).slice(0, 5)
  const nEmp = (s: any) => ' ' + String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim() + ' '
  const zonaSel: ZonaSel = { departamento, provincia, distritos }
  const sector: string = b.sector || 'privado'
  const verificar = b.verificar !== false
  const niveles: number[] = (Array.isArray(b.niveles) && b.niveles.length ? b.niveles : [1, 2, 3]).map(Number).filter((n: number) => n >= 1 && n <= 4)
  if (!cargos.length) return NextResponse.json({ error: 'Cargo requerido' }, { status: 400 })
  if (!cvTexto) return NextResponse.json({ error: 'CV requerido' }, { status: 400 })
  const t0 = Date.now()

  let groqKey = (process.env.NEXT_PUBLIC_GROQ_API_KEY || '').replace(/^Bearer\s+/i, '').trim()
  let joobleKey = process.env.JOOBLE_API_KEY || '', googleKey = process.env.GOOGLE_API_KEY || '', googleCse = process.env.GOOGLE_CSE_ID || ''
  try {
    const { data: cfg } = await supabaseAdmin().from('preda_config').select('clave,valor').in('clave', ['groq_api_key', 'jooble_api_key', 'google_api_key', 'google_cse_id'])
    cfg?.forEach((c: any) => {
      if (c.clave === 'groq_api_key' && !groqKey) groqKey = String(c.valor || '').replace(/^Bearer\s+/i, '').trim()
      if (c.clave === 'jooble_api_key' && !joobleKey) joobleKey = c.valor
      if (c.clave === 'google_api_key' && !googleKey) googleKey = c.valor
      if (c.clave === 'google_cse_id' && !googleCse) googleCse = c.valor
    })
  } catch {}
  if (!groqKey?.startsWith('gsk_')) return NextResponse.json({ error: 'Groq API Key no configurada' }, { status: 500 })

  // 0) Perfil del CV (mejorado): cargo, títulos equivalentes y cercanos, habilidades y nivel → consultas por nivel de precisión
  let perfilCV: PerfilCV = limpiarPerfil(b.perfil_cv, cargos[0])
  if (!b.perfil_cv) {
    try {
      const t = await groqChat([{ role: 'system', content: 'Eres reclutador senior. Responde SOLO JSON válido.' }, { role: 'user', content: 'Del siguiente CV extrae el perfil para buscar empleo.\nCargo objetivo indicado: ' + cargos.join(' / ') + '\nCV:\n' + String(cvTexto).substring(0, 3500) + '\n\nJSON: {"titulo_principal":"cargo exacto al que apunta","equivalentes":["otros nombres del MISMO puesto, máx 4"],"relacionados":["cargos cercanos donde su experiencia aplica, máx 4"],"habilidades":["habilidades/herramientas/competencias concretas del CV, máx 12"],"anios":años de experiencia total,"nivel":"practicante|junior|semi-senior|senior|jefatura|gerencia","industrias":["máx 5"]}' }], 700, groqKey)
      const a = t.indexOf('{'), z = t.lastIndexOf('}'); perfilCV = limpiarPerfil(JSON.parse(t.slice(a, z + 1)), cargos[0])
    } catch {}
  }
  const consultasN = armarConsultas(perfilCV, cargos, niveles); const nivelDe = new Map<string, number>()
  if (consultasN.length) { cargos.length = 0; consultasN.forEach(c => { cargos.push(c.q); nivelDe.set(c.q, c.nivel) }) } else cargos.forEach(c => nivelDe.set(c, 1))
  const ub = [distrito, departamento, pais].filter(Boolean).join(', ')
  const city = String(departamento || distrito || 'Lima').trim()
  const sectores = sector === 'ambos' ? ['privado', 'estatal'] : [sector]

  // 1) Recoger candidatos de todas las fuentes y cargos (se informa qué fuente respondió y cuál falló)
  const crudos: any[] = []; const errores: string[] = []; const fuentes: Record<string, number> = {}
  const cuenta = (n: string, k: number) => { fuentes[n] = (fuentes[n] || 0) + k }
  const tareas: Promise<void>[] = []
  for (const sec of sectores) {
    if (joobleKey) tareas.push((async () => { for (const cargo of cargos) for (const lug of (distritos.length ? distritos.slice(0, 3) : [''])) { try { const js = await searchJooble(cargo + (empresasF.length === 1 ? ' ' + empresasF[0] : ''), [lug, departamento, pais].filter(Boolean).join(', '), joobleKey, sec); js.forEach(j => { if (j.link) crudos.push({ origen: 'jooble', sec, cargo, item: j, url: j.link }) }); cuenta('Jooble', js.length) } catch (e: any) { errores.push('Jooble: ' + e.message) } } })())
    if (googleKey && googleCse) tareas.push((async () => { const cons = (distritos.length ? distritos.slice(0, 2).flatMap(d => consultasGoogle(cargos, d + ' ' + city, sec, empresasF)) : consultasGoogle(cargos, city, sec, empresasF)).slice(0, 30); const rs = await searchGoogle(cons, googleKey, googleCse, errores); rs.forEach(x => { if (x.item.link) { crudos.push({ origen: 'google', sec, cargo: (x.origen.q.match(/"([^"]+)"/) || [])[1] || x.origen.q, item: x.item, url: x.item.link }); cuenta('Google · ' + x.origen.plat, 1) } }) })())
  }
  // Portales leídos directamente (sin API key): LinkedIn, Computrabajo, Bumeran
  const lugar = (distrito ? distrito + ', ' : '') + city + ', Perú'
  for (const sec of sectores) if (sec === 'privado') tareas.push((async () => {
    const trabajos: Promise<void>[] = []
    for (const cargo of cargos.slice(0, 4)) {
      const lanzar = (nom: string, f: () => Promise<OfertaPortal[]>) => trabajos.push(f().then(lista => { lista.slice(0, 25).forEach(o => crudos.push({ origen: 'portal', sec, cargo, item: o, url: o.url })); cuenta(nom, lista.length) }).catch((e: any) => { const m = nom + ': ' + String(e.message || e).substring(0, 90); if (!errores.includes(m)) errores.push(m) }))
      for (const d of (distritos.length ? distritos.slice(0, 3) : [''])) lanzar('LinkedIn', () => linkedinGuest(cargo, (d ? d + ', ' : '') + city + ', Perú', diasMax)); lanzar('Computrabajo', () => computrabajoListado(cargo, city)); lanzar('Laborum', () => laborumApi(cargo)); lanzar('Bumeran', () => bumeranApi(cargo))
    }
    await Promise.all(trabajos)
  })())
  await Promise.all(tareas)
  if (!joobleKey && !(googleKey && googleCse) && crudos.length === 0) {
    return NextResponse.json({ ok: false, sin_api: true, mensaje: 'Para buscar ofertas REALES configura al menos una fuente en Administracion → Configuracion:\n1. GOOGLE CUSTOM SEARCH (API Key + ID de buscador): busca en Computrabajo, Bumeran, LinkedIn, Indeed, Aptitus, Laborum y portales del Estado.\n2. JOOBLE API (gratis): jooble.org/api/about' })
  }

  // Filtros de zona, antigüedad y duplicados (se aplican antes y después de verificar cada aviso)
  let fueraEmpresa = 0, fueraZona = 0, viejas = 0, repetidas = 0
  const etiquetar = (o: any) => { const z = clasificarZona([o.ubicacion, o.titulo].filter(Boolean).join(' , '), zonaSel); o.zona = z.zona; o.zona_lugar = z.lugar }
  const filtrar = (lista: any[]) => { const vistas = new Set<string>(); return lista.filter(o => {
    etiquetar(o)
    if (empresasF.length) { const t = nEmp([o.empresa, o.titulo, o.descripcion, o.link_postular].join(' ')); if (!empresasF.some(e => t.includes(nEmp(e)))) { fueraEmpresa++; return false } }
    if (o.zona === 'otra' && !incluirOtras) { fueraZona++; return false }
    if (o.dias_publicado != null && o.dias_publicado > diasMax) { viejas++; return false }
    const k = (String(o.titulo).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + '|' + String(o.empresa || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim())
    if (o.empresa && vistas.has(k)) { repetidas++; return false }
    if (o.empresa) vistas.add(k); return true }) }
  // 2) Solo se aceptan enlaces de UN aviso concreto
  const vistos = new Set<string>(); const directas: any[] = []; let descartados = 0; const ejemplosDescartados: string[] = []
  crudos.sort((x, y) => (nivelDe.get(x.cargo) || 1) - (nivelDe.get(y.cargo) || 1))
  for (const r of crudos) {
    const c = clasificarLink(r.url, r.sec)
    if (!c.directo) { descartados++; if (ejemplosDescartados.length < 4) ejemplosDescartados.push(c.plataforma + ': ' + (c.motivo || '')); continue }
    const key = limpiarUrl(c.url).toLowerCase()
    if (vistos.has(key)) continue
    vistos.add(key)
    const of: any = r.origen === 'portal' ? { titulo: r.item.titulo, empresa: r.item.empresa, ubicacion: r.item.ubicacion, modalidad: modalidadDe(r.item.titulo), salario: 'No especificado', descripcion: r.item.descripcion || '', plataforma: c.plataforma, dias_publicado: r.item.publicado ? Math.max(0, Math.floor((Date.now() - new Date(r.item.publicado).getTime()) / 86400000)) : null, link_postular: c.url, requisitos: [], sector: r.sec, tipo: 'oferta_formal', fuente: 'portal' } : r.origen === 'jooble' ? ofertaDeJooble(r.item, r.sec, c) : ofertaDeGoogle(r.item, r.cargo, r.sec, c); (of as any).nivel = nivelDe.get(r.cargo) || 1; directas.push(of)
  }
  // Variedad por plataforma: maximo 10 por portal, 48 en total
  const cont: Record<string, number> = {}
  const raw = filtrar(directas).filter(o => { cont[o.plataforma] = (cont[o.plataforma] || 0) + 1; return cont[o.plataforma] <= 12 }).slice(0, 54)
  if (raw.length === 0) {
    return NextResponse.json({ ok: true, cargo: cargos.join(', '), cargos, ubicacion: ub, sector, total: 0, ofertas: [], plataformas: [], porPlataforma: {}, descartados, fuentes, errores_fuentes: errores, crudos: crudos.length, aviso: 'Se encontraron ' + crudos.length + ' resultados pero ninguno era el enlace de un aviso concreto (eran listados, buscadores o portadas), asi que se descartaron. Prueba con otro cargo o ampliando la ubicacion.' })
  }

  // 3) Verificar primero que el aviso exista y siga vigente; de paso se lee su descripción real para evaluar mejor el CV
  let caidos = 0; let candidatas: any[] = raw
  if (verificar) {
    const tope = raw.slice(0, 30)
    await enParalelo(tope, 8, async (o) => {
      if (Date.now() - t0 > 28000) { o.estado_link = 'no_verificable'; o.detalle_link = 'No se alcanzo a verificar por tiempo'; return }
      const v = await verificarLink(o.link_postular, 5500)
      o.estado_link = v.estado; o.detalle_link = v.detalle || ''
      if (v.estado === 'verificado') {
        if (v.titulo) o.titulo = v.titulo
        if (v.empresa) o.empresa = v.empresa
        if (v.ubicacion) o.ubicacion = v.ubicacion
        if (v.salario && o.salario === 'No especificado') o.salario = v.salario
        if (v.descripcion) { o.descripcion = v.descripcion.substring(0, 400); o.descripcion_larga = v.descripcion }
        if (v.valido_hasta) o.valido_hasta = v.valido_hasta
        if (v.publicado) { o.publicado = v.publicado; const d = Math.floor((Date.now() - new Date(v.publicado).getTime()) / 86400000); if (!isNaN(d) && d >= 0) o.dias_publicado = d }
      }
    })
    raw.slice(30).forEach(o => { o.estado_link = 'no_verificable'; o.detalle_link = 'Enlace directo al aviso (no se verifico por limite de tiempo)' })
    candidatas = filtrar(raw.filter(o => o.estado_link !== 'caido')); caidos = raw.filter(o => o.estado_link === 'caido').length
  }

  // 4) Compatibilidad con el CV (lotes en paralelo, usando la descripción completa cuando se pudo leer)
  const cvR = String(cvTexto).substring(0, 2200)
  const prefs = perfil ? 'PREFERENCIAS: ' + JSON.stringify(perfil).substring(0, 400) + '\n' : ''
  const lotes: any[][] = []
  for (let i = 0; i < candidatas.length; i += 8) lotes.push(candidatas.slice(i, i + 8))
  const evals = await enParalelo(lotes, 3, async (lote) => {
    const prompt = 'Evalua la compatibilidad del CV con cada oferta.\n\nCV:\n' + cvR + '\n' + prefs + '\nOFERTAS:\n' + lote.map((o: any, idx: number) => 'OFERTA ' + (idx + 1) + ': ' + o.titulo + ' en ' + (o.empresa || 'empresa') + '\n' + String(o.descripcion_larga || o.descripcion || '').substring(0, 700)).join('\n\n') +
      '\n\nResponde SOLO un arreglo JSON: [{"oferta":1,"compatibilidad":0-100,"razon":"una frase concreta (que coincide y que falta)","recomendacion":"Postular | Mejorar CV primero | No recomendada"}]'
    try {
      const t = await groqChat([{ role: 'system', content: 'PREDA matching laboral. Responde SOLO JSON valido.' }, { role: 'user', content: prompt }], 1800, groqKey)
      const a = t.indexOf('['), z = t.lastIndexOf(']')
      return JSON.parse(a >= 0 && z > a ? t.slice(a, z + 1) : t) as any[]
    } catch { return [] as any[] }
  })
  let resultados: any[] = []
  lotes.forEach((lote, li) => lote.forEach((o: any, idx: number) => {
    const ev = evals[li] || []
    const e = ev.find((x: any) => Number(x.oferta) === idx + 1) || ev[idx] || {}
    const { descripcion_larga, ...limpio } = o
    const ia = Math.max(0, Math.min(100, Number(e.compatibilidad) || 0)); const obj = puntuarOferta(perfilCV, o); const contenido = ia > 0 ? Math.round(0.6 * ia + 0.4 * obj.score) : obj.score; const afin = compatibilidadTotal(contenido, o.zona || 'sin_dato', o.dias_publicado)
    resultados.push({ ...limpio, nivel: o.nivel || 1, afinidad: afin, precision: etiquetaAfinidad(afin), coincidencias: obj.coincidencias, compat_ia: ia, compat_contenido: contenido, compat_cargo: obj.score, rango: rangoDe(afin), id: 'o_' + li + '_' + idx + '_' + Date.now(), compatibilidad: afin, razon: e.razon || '', recomendacion: e.recomendacion || '', checklist: false })
  }))
  resultados.sort((a, b2) => (b2.compatibilidad || 0) - (a.compatibilidad || 0) || (a.dias_publicado ?? 999) - (b2.dias_publicado ?? 999))
  const por: Record<string, any[]> = {}
  resultados.forEach(o => { const p = o.plataforma || 'Otras'; (por[p] = por[p] || []).push(o) })
  const metodo = 'portales_directos'
  return NextResponse.json({
    ok: true, cargo: cargos.join(', '), cargos, perfil_cv: perfilCV, niveles, consultas: consultasN, ubicacion: ub, metodo, sector, total: resultados.length,
    verificadas: resultados.filter(o => o.estado_link === 'verificado').length,
    ofertasAltas: resultados.filter(o => o.compatibilidad >= 80).length,
    sin_google: !(googleKey && googleCse), descartados, caidos, fuera_empresa: fueraEmpresa, empresas: empresasF, fuera_zona: fueraZona, viejas, repetidas, dias: diasMax, distritos, fuentes, errores_fuentes: errores, crudos: crudos.length, plataformas: Object.keys(por), porPlataforma: por, ofertas: resultados,
  })
}
