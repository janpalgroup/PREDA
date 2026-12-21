// Nivel 2: importa las publicaciones de las cuentas de la empresa (Facebook, Instagram, TikTok) al muro.
// Solo lee publicaciones PÚBLICAS. Los tokens se guardan cifrados (AES-256-GCM) y nunca se envían a la pantalla.
import { cifrar, descifrar } from '@/lib/cifrado'
export type Item = { externo_id: string; texto: string; fecha: string; enlace: string; red: 'facebook' | 'instagram' | 'tiktok' }
const G = 'https://graph.facebook.com/v21.0'
export const parseFacebook = (j: any): Item[] => (j?.data || []).filter((x: any) => x.permalink_url).map((x: any) => ({ externo_id: String(x.id), texto: String(x.message || x.story || '').slice(0, 5000), fecha: x.created_time, enlace: x.permalink_url, red: 'facebook' as const }))
export const parseInstagram = (j: any): Item[] => (j?.data || []).filter((x: any) => x.permalink).map((x: any) => ({ externo_id: String(x.id), texto: String(x.caption || '').slice(0, 5000), fecha: x.timestamp, enlace: x.permalink, red: 'instagram' as const }))
export const parseTikTok = (j: any): Item[] => (j?.data?.videos || []).map((x: any) => ({ externo_id: String(x.id), texto: String(x.video_description || x.title || '').slice(0, 5000), fecha: new Date((x.create_time || 0) * 1000).toISOString(), enlace: String(x.share_url || `https://www.tiktok.com/@_/video/${x.id}`), red: 'tiktok' as const }))
const json = async (r: Response) => { const j: any = await r.json().catch(() => ({})); if (!r.ok || j.error) throw new Error(j.error?.message || j.error_description || j.error?.code || ('HTTP ' + r.status)); return j }
export async function traer(red: string, cuenta: string, s: any): Promise<{ items: Item[]; nuevoSecreto?: any }> {
  if (red === 'facebook') return { items: parseFacebook(await json(await fetch(`${G}/${encodeURIComponent(cuenta)}/posts?fields=id,message,story,created_time,permalink_url&limit=10&access_token=${encodeURIComponent(s.token)}`))) }
  if (red === 'instagram') return { items: parseInstagram(await json(await fetch(`${G}/${encodeURIComponent(cuenta)}/media?fields=id,caption,permalink,timestamp&limit=10&access_token=${encodeURIComponent(s.token)}`))) }
  if (red === 'tiktok') {
    const t = await json(await fetch('https://open.tiktokapis.com/v2/oauth/token/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_key: s.client_key, client_secret: s.client_secret, grant_type: 'refresh_token', refresh_token: s.refresh_token }) }))
    const v = await json(await fetch('https://open.tiktokapis.com/v2/video/list/?fields=id,title,video_description,create_time,share_url,embed_link', { method: 'POST', headers: { Authorization: 'Bearer ' + t.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ max_count: 10 }) }))
    return { items: parseTikTok(v), nuevoSecreto: t.refresh_token && t.refresh_token !== s.refresh_token ? { ...s, refresh_token: t.refresh_token } : undefined }
  }
  throw new Error('Red no soportada')
}
export const leerSecretos = (t: string | null) => { try { return JSON.parse(descifrar(t || '') || '{}') } catch { return {} } }
export const guardarSecretos = (o: any) => cifrar(JSON.stringify(o))
/** Sincroniza una empresa: inserta como borrador (o publicado si "auto_publicar") lo que aún no existe. Nunca borra ni modifica publicaciones existentes. */
export async function sincronizarEmpresa(db: any, eid: string): Promise<{ red: string; nuevas: number; error?: string }[]> {
  const { data: cons } = await db.from('preda_muro_conexiones').select('*').eq('empresa_id', eid).eq('activo', true); const out: any[] = []
  for (const k of cons || []) {
    try {
      const s = leerSecretos(k.secretos); const { items, nuevoSecreto } = await traer(k.red, k.cuenta || '', s)
      if (nuevoSecreto) await db.from('preda_muro_conexiones').update({ secretos: guardarSecretos(nuevoSecreto) }).eq('id', k.id)
      const ids = items.map(i => i.externo_id); const { data: ya } = ids.length ? await db.from('preda_muro_posts').select('externo_id').eq('empresa_id', eid).eq('origen', k.red).in('externo_id', ids) : { data: [] }
      const existen = new Set((ya || []).map((x: any) => x.externo_id)); const nuevos = items.filter(i => !existen.has(i.externo_id))
      if (nuevos.length) await db.from('preda_muro_posts').insert(nuevos.map(i => ({ empresa_id: eid, autor_nombre: 'Marketing · ' + k.red, tipo: 'comunicado', texto: i.texto, enlace_social: i.enlace, red: i.red, origen: k.red, externo_id: i.externo_id, revision: k.auto_publicar ? 'publicado' : 'pendiente', publicar_desde: i.fecha || new Date().toISOString() })))
      await db.from('preda_muro_conexiones').update({ ultimo_sync: new Date().toISOString(), ultimo_error: null, ultimo_total: nuevos.length }).eq('id', k.id); out.push({ red: k.red, nuevas: nuevos.length })
    } catch (e: any) { await db.from('preda_muro_conexiones').update({ ultimo_sync: new Date().toISOString(), ultimo_error: String(e.message).slice(0, 300) }).eq('id', k.id); out.push({ red: k.red, nuevas: 0, error: e.message }) }
  }
  return out
}
