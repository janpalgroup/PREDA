// Contenido automático del muro: felicitaciones (cumpleaños, aniversarios, bienvenidas), frase del día y noticias por RSS.
// Todo se genera de forma idempotente (no se duplica) y nunca borra publicaciones.
export const FRASES = [
  'El éxito es la suma de pequeños esfuerzos repetidos día tras día.', 'Trabajar en equipo divide el esfuerzo y multiplica los resultados.', 'La puntualidad es una forma de respeto hacia los demás.',
  'Lo que hoy parece difícil, mañana será tu experiencia.', 'Un buen día empieza con una buena actitud.', 'Nadie es tan bueno como todos juntos.', 'Cada cliente satisfecho comienza con un colaborador comprometido.',
  'Hazlo con ganas y el resultado se notará.', 'La constancia vence al talento cuando el talento no es constante.', 'Aprender algo nuevo cada día es la mejor inversión.', 'Pequeños avances, grandes logros.',
  'Tu actitud define el ambiente del equipo.', 'Hoy es un buen día para superar lo de ayer.', 'La confianza se construye con cumplir lo que se promete.', 'Agradecer también es trabajar en equipo.',
  'Las metas se alcanzan paso a paso, y hoy toca dar uno más.', 'Un equipo unido siempre llega más lejos.', 'Haz de cada tarea una oportunidad para destacar.', 'La excelencia no es un acto, es un hábito.',
  'Lo importante no es empezar rápido, sino no detenerse.', 'Sonríe: la buena energía se contagia.', 'Cuidar tu bienestar también es parte del trabajo.', 'El respeto abre más puertas que el título.',
  'Sé la persona con quien te gustaría trabajar.', 'Cada día es una nueva oportunidad de mejorar.', 'Si el camino es difícil, probablemente vas bien.', 'Reconocer el esfuerzo del otro cuesta poco y vale mucho.',
  'La comunicación clara evita el 90 % de los problemas.', 'Descansar bien también es ser productivo.', 'Gracias por todo lo que aportas cada día.', 'El mejor momento para empezar es ahora.']
export const fraseDelDia = (fecha: string) => { const d = new Date(fecha + 'T12:00:00Z'); const dia = Math.floor((+d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 86400000); return FRASES[dia % FRASES.length] }
const bisiesto = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
const md = (f: any) => String(f || '').substring(5, 10)
export type Tarjeta = { kind: 'cumple' | 'aniversario' | 'bienvenida'; externo_id: string; empleado_id: string; nombre: string; area: string; anios: number }
/** Qué felicitaciones corresponden a `hoy` (AAAA-MM-DD, hora de Lima). Requiere foto de perfil y respeta a quien eligió no aparecer. */
export function felicitaciones(emps: any[], hoy: string): Tarjeta[] {
  const out: Tarjeta[] = []; const y = Number(hoy.substring(0, 4)); const hoyMD = hoy.substring(5, 10)
  for (const e of emps) {
    if (e.estado !== 'activo' || e.sin_felicitaciones || !e.foto_perfil) continue   // la foto de perfil es obligatoria para publicar la tarjeta
    const nombre = `${String(e.nombres || '').trim().split(/\s+/)[0]} ${String(e.apellidos || '').trim().split(/\s+/)[0]}`.trim(); const base = { empleado_id: e.id, nombre, area: e.area || '' }
    const nac = md(e.fecha_nacimiento); if (nac && (nac === hoyMD || (nac === '02-29' && hoyMD === '02-28' && !bisiesto(y)))) out.push({ ...base, kind: 'cumple', externo_id: `cumple:${hoy}:${e.id}`, anios: 0 })
    const ing = String(e.fecha_ingreso || ''); if (/^\d{4}-\d{2}-\d{2}$/.test(ing)) {
      const anios = y - Number(ing.substring(0, 4)); if (md(ing) === hoyMD && anios >= 1) out.push({ ...base, kind: 'aniversario', externo_id: `aniv:${hoy}:${e.id}`, anios })
      const dias = Math.round((Date.parse(hoy) - Date.parse(ing)) / 86400000); if (dias >= 0 && dias <= 6) out.push({ ...base, kind: 'bienvenida', externo_id: `bienv:${e.id}`, anios: 0 })
    }
  }
  return out
}
export const textoTarjeta = (t: Tarjeta) => t.kind === 'cumple' ? { titulo: `🎂 ¡Feliz cumpleaños, ${t.nombre}!`, texto: 'Todo el equipo te desea un excelente día. ¡Que lo disfrutes mucho!' }
  : t.kind === 'aniversario' ? { titulo: `🏅 ${t.nombre} cumple ${t.anios} año${t.anios > 1 ? 's' : ''} con nosotros`, texto: 'Gracias por tu compromiso y por ser parte del equipo. ¡Felicitaciones!' }
  : { titulo: `👋 ¡Bienvenido(a), ${t.nombre}!`, texto: `Le damos la bienvenida${t.area ? ' al área de ' + t.area : ' a la empresa'}. ¡Mucho éxito en esta nueva etapa!` }

// ── RSS ──
const dec = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
const limpio = (s: string) => dec(s).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
export function parseRss(xml: string, max = 8): { titulo: string; enlace: string; fecha: string; resumen: string }[] {
  const out: any[] = []
  for (const m of String(xml).matchAll(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi)) {
    const b = m[0]; const g = (t: string) => { const r = new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`, 'i').exec(b); return r ? r[1] : '' }
    const titulo = limpio(g('title')); let enlace = limpio(g('link')); if (!enlace) { const h = /<link[^>]*href=["']([^"']+)["']/i.exec(b); enlace = h ? dec(h[1]) : '' }
    const f = limpio(g('pubDate') || g('published') || g('updated') || g('dc:date')); const t = Date.parse(f)
    if (titulo && /^https:\/\//i.test(enlace)) out.push({ titulo: titulo.slice(0, 150), enlace: enlace.slice(0, 500), fecha: isNaN(t) ? new Date().toISOString() : new Date(t).toISOString(), resumen: limpio(g('description') || g('summary') || g('content:encoded') || g('content')).slice(0, 300) })
    if (out.length >= max) break
  }
  return out
}
/** Evita que el servidor sea usado para consultar direcciones internas (SSRF): solo https a sitios públicos. */
export function urlSegura(u: string): boolean {
  try { const x = new URL(u); if (x.protocol !== 'https:' || x.port || x.username || x.password) return false
    const h = x.hostname.toLowerCase(); if (!h.includes('.') || /^(localhost|metadata)/.test(h) || /\.(local|internal|localhost|lan)$/.test(h)) return false
    if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) return false; if (h.includes(':') || h.startsWith('[')) return false; return true } catch { return false }
}
const fb = (u: string) => { try { const x = new URL(u); return x.protocol === 'https:' && /^(www\.|m\.)?facebook\.com$/.test(x.hostname) } catch { return false } }
export const paginaFacebookValida = fb
export async function leerFeed(url: string): Promise<string> {
  let actual = url
  for (let i = 0; i < 4; i++) {
    if (!urlSegura(actual)) throw new Error('Dirección no permitida')
    const r = await fetch(actual, { redirect: 'manual', signal: AbortSignal.timeout(8000), headers: { 'User-Agent': 'PREDA-Muro/1.0', Accept: 'application/rss+xml, application/atom+xml, text/xml, */*' } })
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { actual = new URL(r.headers.get('location')!, actual).toString(); continue }
    if (!r.ok) throw new Error('HTTP ' + r.status); return (await r.text()).slice(0, 600000)
  }
  throw new Error('Demasiadas redirecciones')
}
const sup = (db: any, fila: any) => db.from('preda_muro_posts').upsert(fila, { onConflict: 'empresa_id,origen,externo_id', ignoreDuplicates: true })
export async function generarAutomaticos(db: any, eid: string, hoy: string) {
  const { data: emps } = await db.from('preda_empleados').select('id,nombres,apellidos,area,estado,fecha_nacimiento,fecha_ingreso,sin_felicitaciones,foto_perfil').eq('empresa_id', eid).eq('estado', 'activo')
  const lista = felicitaciones(emps || [], hoy); const ahora = new Date().toISOString()
  for (const t of lista) { const x = textoTarjeta(t); await sup(db, { empresa_id: eid, autor_nombre: 'PREDA', tipo: 'felicitacion', titulo: x.titulo, texto: x.texto, origen: 'auto', externo_id: t.externo_id, revision: 'publicado', publicar_desde: ahora, tarjeta: { kind: t.kind, nombre: t.nombre, area: t.area, anios: t.anios, empleado_id: t.empleado_id } }) }
  await sup(db, { empresa_id: eid, autor_nombre: 'PREDA', tipo: 'otro', titulo: '💡 Frase del día', texto: fraseDelDia(hoy), origen: 'auto', externo_id: 'frase:' + hoy, revision: 'publicado', publicar_desde: ahora, tarjeta: { kind: 'frase' } })
  return lista.length + 1
}
export async function sincronizarFuentes(db: any, eid: string): Promise<{ fuente: string; nuevas: number; error?: string }[]> {
  const { data: fs } = await db.from('preda_muro_fuentes').select('*').eq('empresa_id', eid).eq('tipo', 'rss').eq('activo', true); const out: any[] = []
  for (const f of fs || []) {
    try {
      const items = parseRss(await leerFeed(f.url)); const ids = items.map(i => i.enlace)
      const { data: ya } = ids.length ? await db.from('preda_muro_posts').select('externo_id').eq('empresa_id', eid).eq('origen', 'rss').in('externo_id', ids) : { data: [] }
      const existen = new Set((ya || []).map((x: any) => x.externo_id)); const nuevos = items.filter(i => !existen.has(i.enlace))
      if (nuevos.length) await db.from('preda_muro_posts').insert(nuevos.map(i => ({ empresa_id: eid, autor_nombre: 'Noticias · ' + f.nombre, tipo: 'comunicado', titulo: i.titulo, texto: i.resumen, origen: 'rss', externo_id: i.enlace, revision: f.auto_publicar ? 'publicado' : 'pendiente', publicar_desde: i.fecha, tarjeta: { kind: 'noticia', fuente: f.nombre, enlace: i.enlace } })))
      await db.from('preda_muro_fuentes').update({ ultimo_sync: new Date().toISOString(), ultimo_error: null, ultimo_total: nuevos.length }).eq('id', f.id); out.push({ fuente: f.nombre, nuevas: nuevos.length })
    } catch (e: any) { await db.from('preda_muro_fuentes').update({ ultimo_sync: new Date().toISOString(), ultimo_error: String(e.message).slice(0, 300) }).eq('id', f.id); out.push({ fuente: f.nombre, nuevas: 0, error: e.message }) }
  }
  return out
}
