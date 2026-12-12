// Envío de correos con Resend (opcional). Sin RESEND_API_KEY no hace nada (el sistema sigue funcionando).
// Plan gratuito de Resend: sin dominio propio solo puede enviar a su propio correo; para enviar a terceros verifique un dominio en resend.com/domains y defina RESEND_FROM.
export async function enviarCorreoDetalle(para: string | null | undefined, asunto: string, html: string, adjuntos?: { filename: string; content: string }[]): Promise<{ ok: boolean; error?: string }> {
  const key = process.env.RESEND_API_KEY
  if (!key) return { ok: false, error: 'El correo no está configurado: falta la variable RESEND_API_KEY en Vercel.' }
  if (!para || !/^\S+@\S+\.\S+$/.test(para)) return { ok: false, error: 'Correo de destino inválido.' }
  try {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.RESEND_FROM || 'PREDA <onboarding@resend.dev>', to: [para], subject: asunto, html, ...(adjuntos?.length ? { attachments: adjuntos } : {}) }) })
    if (r.ok) return { ok: true }
    const j: any = await r.json().catch(() => ({})); return { ok: false, error: 'Resend respondió: ' + (j.message || r.status) }
  } catch (e: any) { return { ok: false, error: 'No se pudo conectar con el servicio de correo: ' + (e?.message || '') } }
}
export async function enviarCorreo(para: string | null | undefined, asunto: string, html: string, adjuntos?: { filename: string; content: string }[]): Promise<boolean> { return (await enviarCorreoDetalle(para, asunto, html, adjuntos)).ok }
export const plantillaCorreo = (titulo: string, cuerpo: string) => `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;border:1px solid #e3e6ee;border-radius:10px;padding:22px"><h2 style="margin:0 0 10px;color:#2b4fd8">PREDA</h2><h3 style="margin:0 0 12px">${titulo}</h3><div style="font-size:14px;line-height:1.5;color:#333">${cuerpo}</div></div>`
