import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/auth'
import { supabaseAdmin } from '@/lib/supabase'
export const dynamic = 'force-dynamic'
// Prueba real de cada proveedor con la clave guardada (o la enviada). Solo administración (middleware).
async function clave(k: string, v?: string) { if (v) return v.trim(); const { data } = await supabaseAdmin().from('preda_config').select('valor').eq('clave', k).maybeSingle(); return String(data?.valor || '').trim() }
const t = (ms = 9000) => AbortSignal.timeout(ms)
export async function POST(req: NextRequest) {
  const s = await getSession(); if (!s || s.rol !== 'admin') return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
  const { servicio, valor } = await req.json().catch(() => ({})); const r = (ok: boolean, msg: string) => NextResponse.json({ ok, msg })
  try {
    if (servicio === 'groq') { const k = (await clave('groq_api_key', valor)).replace(/^Bearer\s+/i, ''); if (!k) return r(false, 'Falta la clave')
      const x = await fetch('https://api.groq.com/openai/v1/models', { headers: { Authorization: 'Bearer ' + k }, signal: t() })
      return x.ok ? r(true, 'Conectado: la clave de Groq es válida') : r(false, x.status === 401 ? 'Clave inválida o revocada' : 'Groq respondió ' + x.status) }
    if (servicio === 'decolecta') { const k = await clave('decolecta_token', valor); if (!k) return r(false, 'Falta el token')
      const x = await fetch('https://api.decolecta.com/v1/reniec/dni?numero=00000000', { headers: { Authorization: 'Bearer ' + k, Accept: 'application/json' }, signal: t() })
      return x.status === 401 || x.status === 403 ? r(false, 'Token inválido') : r(true, 'Token aceptado por Decolecta (respuesta ' + x.status + ')') }
    if (servicio === 'jooble') { const k = await clave('jooble_api_key', valor); if (!k) return r(false, 'Falta la clave')
      const x = await fetch('https://jooble.org/api/' + k, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ keywords: 'ventas', location: 'Lima' }), signal: t() })
      return x.ok ? r(true, 'Jooble responde correctamente') : r(false, 'Jooble respondió ' + x.status + ' (clave inválida o sin activar)') }
    if (servicio === 'google') { const k = await clave('google_api_key', valor), cx = await clave('google_cse_id'); if (!k || !cx) return r(false, 'Faltan la API Key o el ID del buscador (cx)')
      const x = await fetch('https://www.googleapis.com/customsearch/v1?key=' + encodeURIComponent(k) + '&cx=' + encodeURIComponent(cx) + '&q=test&num=1', { signal: t() })
      return x.ok ? r(true, 'Google Custom Search responde correctamente') : r(false, 'Google respondió ' + x.status + ' (revise clave, cx y que la API esté habilitada)') }
    if (servicio === 'whatsapp') { const k = await clave('wa_token', valor), id = await clave('wa_phone_id'); if (!k || !id) return r(false, 'Faltan el token o el ID del número')
      const x = await fetch('https://graph.facebook.com/v20.0/' + encodeURIComponent(id) + '?fields=display_phone_number,verified_name', { headers: { Authorization: 'Bearer ' + k }, signal: t() })
      const j: any = await x.json().catch(() => ({})); return x.ok ? r(true, 'Conectado al número ' + (j.display_phone_number || id) + (j.verified_name ? ' (' + j.verified_name + ')' : '')) : r(false, 'WhatsApp respondió: ' + (j?.error?.message || x.status)) }
    return NextResponse.json({ error: 'Servicio desconocido' }, { status: 400 })
  } catch (e: any) { return r(false, 'No se pudo conectar: ' + (e?.name === 'TimeoutError' ? 'tiempo agotado' : 'error de red')) }
}
