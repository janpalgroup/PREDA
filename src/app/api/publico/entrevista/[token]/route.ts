import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { groqChat } from '@/lib/groq'
// Ruta PUBLICA: el acceso lo da el token secreto del enlace. El candidato nunca ve puntajes.
export const dynamic = 'force-dynamic'
export const maxDuration = 60
const bad = (m: string, st = 400) => NextResponse.json({ error: m }, { status: st })
async function cargar(token: string) {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return null
  const { data } = await supabaseAdmin().from('preda_entrev_remotas').select('*').eq('token', token).single()
  return data
}
function vigente(e: any) {
  if (e.estado === 'anulada') return 'Este enlace fue anulado. Solicita uno nuevo.'
  if (e.expira && new Date(e.expira).getTime() < Date.now()) return 'Este enlace venció. Solicita uno nuevo.'
  return ''
}
export async function GET(_: NextRequest, { params }: { params: { token: string } }) {
  const e = await cargar(params.token); if (!e) return bad('Enlace no válido', 404)
  if (e.estado === 'completada') return NextResponse.json({ estado: 'completada', nombre: e.candidato_nombre, cargo: e.cargo })
  const m = vigente(e); if (m) return bad(m, 410)
  return NextResponse.json({ estado: e.estado, nombre: e.candidato_nombre, cargo: e.cargo, empresa: e.empresa_plaza, preguntas: (e.preguntas || []).map((x: any) => ({ comp: x.comp, q: x.q })) })
}
async function apiKey() {
  let k = process.env.NEXT_PUBLIC_GROQ_API_KEY || ''
  try { const { data } = await supabaseAdmin().from('preda_config').select('valor').eq('clave', 'groq_api_key').single(); if (data?.valor && !k) k = data.valor } catch {}
  return k.replace(/^Bearer\s+/i, '').replace(/\s+/g, '').trim()
}
export async function POST(req: NextRequest, { params }: { params: { token: string } }) {
  const e = await cargar(params.token); if (!e) return bad('Enlace no válido', 404)
  if (e.estado === 'completada') return bad('Esta entrevista ya fue enviada', 409)
  const m = vigente(e); if (m) return bad(m, 410)
  const b = await req.json().catch(() => ({}))
  if (b.consentimiento !== true) return bad('Debes aceptar el tratamiento de tus datos personales para continuar', 403)
  const pregs: any[] = e.preguntas || []
  const resp = pregs.map((_, i) => { const r = (Array.isArray(b.respuestas) ? b.respuestas : [])[i] || {}; return { texto: String(r.texto || '').substring(0, 5000).trim(), seg: Math.max(0, Math.min(3600, Math.round(Number(r.seg) || 0))) } })
  if (!resp.some(r => r.texto.length > 5)) return bad('Responde al menos una pregunta antes de enviar', 422)
  const db = supabaseAdmin()
  const ahora = new Date().toISOString()
  // Guarda primero (aunque la IA falle, el reclutador ya recibe las respuestas)
  const { error: e1 } = await db.from('preda_entrev_remotas').update({ respuestas: resp, estado: 'completada', consentimiento_at: ahora, completado_at: ahora }).eq('id', e.id).neq('estado', 'completada')
  if (e1) return bad('No se pudo guardar. Intenta de nuevo.', 500)
  // Analisis IA (opcional, no bloquea al candidato)
  let perfil: any = null, informe = '', puntaje: number | null = null
  try {
    const key = await apiKey()
    if (key.startsWith('gsk_')) {
      const palabras = resp.reduce((a, r) => a + (r.texto ? r.texto.split(/\s+/).length : 0), 0)
      const bloques = pregs.map((p, i) => 'P' + (i + 1) + ' [' + p.comp + '] ' + p.q + '\nRESPUESTA (' + resp[i].seg + 's): ' + (resp[i].texto || '(sin respuesta)')).join('\n\n')
      const prompt = 'Analiza esta PRE-ENTREVISTA REMOTA (respuestas escritas o dictadas) del candidato ' + (e.candidato_nombre || '') + ' para el cargo "' + e.cargo + '"' + (e.empresa_plaza ? ' en ' + e.empresa_plaza : '') + '.\n' +
        (e.requisitos ? 'PLAZA: ' + String(e.requisitos).substring(0, 800) + '\n' : '') + '\n' + bloques + '\n\n' +
        'Responde SOLO JSON valido:\n{"puntaje_global":0-100,"veredicto":"2-3 frases con el balance general y si conviene avanzar","dimensiones":{"comunicacion":0-100,"estructura":0-100,"seguridad":0-100,"ajuste":0-100,"persuasion":0-100,"presion":0-100},"por_pregunta":[{"n":1,"puntaje":0-10,"feedback":"que hizo bien y mal","mejora":"como responder mejor","ejemplo":""}],"fortalezas":["..."],"mejoras":["..."],"plan_practica":["..."],"riesgos":["señales que un reclutador notaria"]}\nEvalua sobre todo el ajuste al perfil del puesto. Basa todo solo en lo que dijo el candidato.'
      const r = await groqChat([{ role: 'system', content: 'Eres coach de entrevistas y psicologo organizacional en Peru. Responde SOLO JSON valido en espanol.' }, { role: 'user', content: prompt }], 4000, key)
      try { const a = r.indexOf('{'), z = r.lastIndexOf('}'); perfil = { ...JSON.parse(r.slice(a, z + 1)), metricas: { respuestas: resp.filter(x => x.texto).length, palabras, remota: true } } } catch { perfil = { texto_crudo: r, metricas: { remota: true } } }
      puntaje = perfil?.puntaje_global != null ? Math.round(Number(perfil.puntaje_global)) : null
      informe = perfil?.veredicto ? perfil.veredicto + '\n\nFORTALEZAS\n- ' + (perfil.fortalezas || []).join('\n- ') + '\n\nMEJORAS\n- ' + (perfil.mejoras || []).join('\n- ') : (perfil?.texto_crudo || '')
    }
  } catch {}
  // Llega a PREDA: queda en el historial de entrevistas del expediente
  try {
    const items = pregs.map((p, i) => ({ comp: p.comp, q: p.q, tipo: 'principal', transcripcion: resp[i].texto, audio_path: null, seg: resp[i].seg }))
    const { data: ent } = await db.from('preda_entrevistas').insert({
      empresa_id: e.empresa_id, expediente_id: e.expediente_id, usuario_id: e.usuario_id, modo: 'practica', candidato_nombre: e.candidato_nombre, cargo: e.cargo, tipo: (e.tipo || 'Remota') + ' (remota)',
      plaza: { cargo: e.cargo, empresa: e.empresa_plaza, requisitos: e.requisitos, remota: true }, preguntas: items, perfil, puntaje, informe: informe || null, updated_at: ahora,
    }).select('id').single()
    if (ent) await db.from('preda_entrev_remotas').update({ entrevista_id: ent.id }).eq('id', e.id)
  } catch {}
  return NextResponse.json({ ok: true })
}
