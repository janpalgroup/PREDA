// Enlaces oficiales para obtener cada API. Se verifican solos y se actualizan si la página cambia de dirección.
export type Enlace = { id: string; url: string; respaldo: string }
export const ENLACES: Enlace[] = [
  { id: 'groq', url: 'https://console.groq.com/keys', respaldo: 'https://console.groq.com' },
  { id: 'decolecta', url: 'https://decolecta.com/profile', respaldo: 'https://decolecta.com' },
  { id: 'decolecta_docs', url: 'https://decolecta.gitbook.io/docs', respaldo: 'https://decolecta.com' },
  { id: 'jooble', url: 'https://jooble.org/api/about', respaldo: 'https://jooble.org' },
  { id: 'google_key', url: 'https://console.cloud.google.com/apis/credentials', respaldo: 'https://console.cloud.google.com' },
  { id: 'google_cse', url: 'https://programmablesearchengine.google.com/controlpanel/all', respaldo: 'https://programmablesearchengine.google.com' },
  { id: 'whatsapp', url: 'https://developers.facebook.com/apps/', respaldo: 'https://developers.facebook.com/docs/whatsapp/cloud-api/get-started' },
  { id: 'google_docs', url: 'https://developers.google.com/custom-search/v1/overview', respaldo: 'https://developers.google.com/custom-search' },
]
export type Res = { id: string; url: string; estado: 'ok' | 'actualizado' | 'respaldo' | 'login' | 'sin_verificar' | 'caido'; nota: string }
const LOGIN = /(accounts\.google\.com|\/login|\/signin|\/sign-in|\/auth|\/oauth|servicelogin)/i
const base = (h: string) => h.split('.').slice(-2).join('.')
async function sigue(url: string, ms = 7000): Promise<{ status: number; final: string }> {
  let u = url
  for (let i = 0; i < 6; i++) {
    const r = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(ms), headers: { 'User-Agent': 'Mozilla/5.0 (PREDA link check)', Accept: 'text/html' } })
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { u = new URL(r.headers.get('location')!, u).toString(); continue }
    return { status: r.status, final: u }
  }
  return { status: 310, final: u }
}
export async function verificar(e: Enlace, actual: string): Promise<Res> {
  try {
    const r = await sigue(actual)
    if (LOGIN.test(r.final) && r.status < 400) return { id: e.id, url: actual, estado: 'login', nota: 'Correcto (pide iniciar sesión)' }
    if (r.status === 401 || r.status === 403 || r.status === 429 || r.status === 999) return { id: e.id, url: actual, estado: 'sin_verificar', nota: 'El sitio no permite verificarlo automáticamente' }
    if (r.status >= 200 && r.status < 300) {
      let a = '', b = ''; try { a = new URL(actual).hostname; b = new URL(r.final).hostname } catch {}
      const cambio = r.final.replace(/\/$/, '') !== actual.replace(/\/$/, '')
      if (cambio && a && base(a) === base(b)) return { id: e.id, url: r.final, estado: 'actualizado', nota: 'La página cambió de dirección; el enlace se actualizó solo' }
      return { id: e.id, url: actual, estado: 'ok', nota: 'Funciona' }
    }
    // la página ya no existe: se usa la principal del sitio si responde
    const rb = await sigue(e.respaldo).catch(() => ({ status: 0, final: '' }))
    if (rb.status >= 200 && rb.status < 400) return { id: e.id, url: e.respaldo, estado: 'respaldo', nota: 'La página específica ya no existe (' + r.status + '); se usa la página principal del sitio' }
    return { id: e.id, url: actual, estado: 'caido', nota: 'No responde (' + r.status + '). Revisa el sitio oficial' }
  } catch (err: any) {
    return { id: e.id, url: actual, estado: 'sin_verificar', nota: 'No se pudo comprobar ahora (' + (err?.name === 'TimeoutError' ? 'tiempo agotado' : 'red') + ')' }
  }
}
