// Envío automático por WhatsApp con la API oficial «WhatsApp Cloud API» de Meta.
// Configuración (Administración → Configuración → APIs): token permanente, ID del número y nombre de la plantilla aprobada (1 variable en el cuerpo: {{1}}).
// Fuera de la ventana de 24 h WhatsApp SOLO permite plantillas aprobadas; por eso cada aviso viaja como texto dentro de la plantilla.
export const PLANTILLA_DEFECTO = 'preda_aviso'
export function normalizarTel(t: any): string | null {
  const d = String(t || '').replace(/\D/g, '').replace(/^00/, '')
  if (/^9\d{8}$/.test(d)) return '51' + d
  if (/^519\d{8}$/.test(d)) return d
  return d.length >= 10 && d.length <= 15 ? d : null
}
type Cfg = { token: string; phoneId: string; plantilla: string; plantillaDoc: string }
export async function cfgWa(db: any): Promise<Cfg | null> {
  const { data } = await db.from('preda_config').select('clave,valor').in('clave', ['wa_token', 'wa_phone_id', 'wa_plantilla', 'wa_plantilla_doc'])
  const m: Record<string, string> = {}; (data || []).forEach((x: any) => { m[x.clave] = String(x.valor || '').trim() })
  const token = m.wa_token || process.env.WHATSAPP_TOKEN || '', phoneId = m.wa_phone_id || process.env.WHATSAPP_PHONE_ID || ''
  return token && phoneId ? { token, phoneId, plantilla: m.wa_plantilla || PLANTILLA_DEFECTO, plantillaDoc: m.wa_plantilla_doc || 'preda_reporte' } : null
}
export async function waActivo(db: any, eid: string): Promise<boolean> {
  const { data } = await db.from('preda_config').select('valor').eq('clave', 'wa_on_' + eid).maybeSingle(); return data?.valor === '1'
}
const limpio = (t: string) => String(t).replace(/[\r\n\t]+/g, ' · ').replace(/ {2,}/g, ' ').trim().substring(0, 900)
export async function enviarWhatsApp(db: any, tel: any, texto: string, cfg?: Cfg | null): Promise<{ ok: boolean; error?: string }> {
  const c = cfg === undefined ? await cfgWa(db) : cfg; if (!c) return { ok: false, error: 'WhatsApp no está configurado (falta el token o el ID del número).' }
  const to = normalizarTel(tel); if (!to) return { ok: false, error: 'Teléfono inválido o vacío.' }
  try {
    const r = await fetch('https://graph.facebook.com/v20.0/' + c.phoneId + '/messages', { method: 'POST', headers: { Authorization: 'Bearer ' + c.token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'template', template: { name: c.plantilla, language: { code: 'es' }, components: [{ type: 'body', parameters: [{ type: 'text', text: limpio(texto) }] }] } }), signal: AbortSignal.timeout(9000) })
    if (r.ok) return { ok: true }
    const j: any = await r.json().catch(() => ({})); return { ok: false, error: 'WhatsApp respondió: ' + (j?.error?.message || r.status) }
  } catch (e: any) { return { ok: false, error: 'No se pudo conectar con WhatsApp: ' + (e?.message || '') } }
}
// Aviso automático: solo si la empresa lo activó y hay configuración; nunca interrumpe la operación que lo origina.
export async function avisarWa(db: any, eid: string, destinos: { telefono?: any }[] | { telefono?: any }, texto: string): Promise<number> {
  try {
    if (!(await waActivo(db, eid))) return 0; const cfg = await cfgWa(db); if (!cfg) return 0
    const lista = (Array.isArray(destinos) ? destinos : [destinos]).filter(d => normalizarTel(d?.telefono)).slice(0, 300); let n = 0
    for (let i = 0; i < lista.length; i += 5) await Promise.all(lista.slice(i, i + 5).map(async d => { if ((await enviarWhatsApp(db, d.telefono, texto, cfg)).ok) n++ }))
    return n
  } catch { return 0 }
}

// Envía un archivo (p. ej. el Excel de comisiones) por WhatsApp: se sube a Meta y se manda con una plantilla aprobada que tenga ENCABEZADO de tipo «Documento» y 1 variable en el cuerpo ({{1}}).
export async function enviarWhatsAppDocumento(db: any, tel: any, archivo: Buffer, nombre: string, texto: string): Promise<{ ok: boolean; error?: string }> {
  const c = await cfgWa(db); if (!c) return { ok: false, error: 'WhatsApp no está configurado (falta el token o el ID del número).' }
  const to = normalizarTel(tel); if (!to) return { ok: false, error: 'Teléfono inválido o vacío.' }
  try {
    const fd = new FormData(); fd.append('messaging_product', 'whatsapp'); fd.append('type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); fd.append('file', new Blob([new Uint8Array(archivo)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), nombre)
    const up = await fetch('https://graph.facebook.com/v20.0/' + c.phoneId + '/media', { method: 'POST', headers: { Authorization: 'Bearer ' + c.token }, body: fd, signal: AbortSignal.timeout(20000) })
    const uj: any = await up.json().catch(() => ({})); if (!up.ok || !uj.id) return { ok: false, error: 'No se pudo subir el archivo a WhatsApp: ' + (uj?.error?.message || up.status) }
    const r = await fetch('https://graph.facebook.com/v20.0/' + c.phoneId + '/messages', { method: 'POST', headers: { Authorization: 'Bearer ' + c.token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'template', template: { name: c.plantillaDoc, language: { code: 'es' }, components: [{ type: 'header', parameters: [{ type: 'document', document: { id: uj.id, filename: nombre } }] }, { type: 'body', parameters: [{ type: 'text', text: limpio(texto) }] }] } }), signal: AbortSignal.timeout(9000) })
    if (r.ok) return { ok: true }
    const j: any = await r.json().catch(() => ({})); return { ok: false, error: 'WhatsApp respondió: ' + (j?.error?.message || r.status) + ' (revise que la plantilla «' + c.plantillaDoc + '» exista, esté aprobada y tenga encabezado de documento)' }
  } catch (e: any) { return { ok: false, error: 'No se pudo conectar con WhatsApp: ' + (e?.message || '') } }
}
