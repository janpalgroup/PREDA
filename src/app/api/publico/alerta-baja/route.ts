import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
export const dynamic = 'force-dynamic'
// Enlace de «darme de baja» incluido en cada correo de alerta (no requiere iniciar sesión; el token es único por alerta).
export async function GET(req: NextRequest) {
  const t = req.nextUrl.searchParams.get('t') || ''
  let ok = false
  if (/^[a-f0-9]{20,64}$/.test(t)) { const { data } = await supabaseAdmin().from('preda_alertas_empleo').update({ activa: false }).eq('token', t).select('id'); ok = !!data?.length }
  const msg = ok ? 'Listo: ya no recibirá más alertas de empleo.' : 'El enlace no es válido o ya se dio de baja.'
  return new NextResponse('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:Arial;text-align:center;padding:60px"><h2>PREDA</h2><p>' + msg + '</p></body>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
}
