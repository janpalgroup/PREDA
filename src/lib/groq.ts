const MODELS = [
  process.env.GROQ_MODEL || '',
  'llama-3.3-70b-versatile',
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'llama-3.1-8b-instant',
].filter(Boolean)
// Cola simple: máximo 3 llamadas simultáneas por instancia para no chocar con el límite por minuto del plan gratuito
let activos = 0; const espera: (() => void)[] = []
async function turno() { if (activos >= 3) await new Promise<void>(r => espera.push(r)); activos++ }
function liberar() { activos--; const n = espera.shift(); if (n) n() }
const dormir = (ms: number) => new Promise(r => setTimeout(r, ms))
export async function groqChat(messages: any[], max_tokens: number, apiKey: string): Promise<string> {
  await turno()
  try { return await groqChatInterno(messages, max_tokens, apiKey) } finally { liberar() }
}
async function groqChatInterno(messages: any[], max_tokens: number, apiKey: string): Promise<string> {
  let lastErr = 'Sin respuesta de Groq'
  for (const model of MODELS) {
    let res: Response, d: any
    // Reintenta con espera si Groq responde 429 (límite por minuto) hasta 3 veces por modelo
    for (let intento = 0; ; intento++) {
      res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey },
        body: JSON.stringify({ model, max_tokens, messages }),
      })
      d = await res.json().catch(() => ({} as any))
      if (res.status === 429 && intento < 3) { const ra = Number(res.headers.get('retry-after')); await dormir(Math.min(((ra > 0 ? ra : 2 ** (intento + 1))) * 1000, 8000)); continue }
      break
    }
    if (!d.error && d.choices?.[0]?.message?.content != null) return d.choices[0].message.content
    lastErr = d.error?.message || ('HTTP ' + res.status)
    if (!/model|decommission|access|not exist|not found|rate|limit|capacity/i.test(lastErr)) break
  }
  throw new Error(lastErr)
}

import { supabaseAdmin } from '@/lib/supabase'
export async function getGroqKey(): Promise<string> {
  let raw = process.env.NEXT_PUBLIC_GROQ_API_KEY || ''
  if (!raw) {
    try {
      const { data } = await supabaseAdmin().from('preda_config').select('valor').eq('clave', 'groq_api_key').single()
      if (data?.valor) raw = data.valor
    } catch {}
  }
  return raw.replace(/^Bearer\s+/i, '').replace(/\s+/g, '').trim()
}
