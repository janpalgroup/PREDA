import { NextRequest, NextResponse } from 'next/server'
import { generateSecret, generateURI, verify } from 'otplib'
import QRCode from 'qrcode'
import bcrypt from 'bcryptjs'
import { getSession } from '@/lib/auth'
import { supabaseAdmin } from '@/lib/supabase'
export const dynamic = 'force-dynamic'
const bad = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s })
// Verificación en dos pasos (TOTP): Google Authenticator, Microsoft Authenticator, Authy, etc.
export async function GET() {
  const s = await getSession(); if (!s) return bad('No autenticado', 401)
  const { data, error } = await supabaseAdmin().from('preda_usuarios').select('totp_activo').eq('id', s.id).single()
  return NextResponse.json({ activo: !!data?.totp_activo, disponible: !error })
}
export async function POST(req: NextRequest) {
  const s = await getSession(); if (!s) return bad('No autenticado', 401)
  const db = supabaseAdmin(); const b = await req.json().catch(() => ({}))
  const { data: u } = await db.from('preda_usuarios').select('email,password,totp_secret,totp_activo').eq('id', s.id).single(); if (!u) return bad('Usuario no encontrado', 404)
  if (b.accion === 'iniciar') {
    if (u.totp_activo) return bad('La verificación en dos pasos ya está activa')
    const secret = generateSecret(); const { error } = await db.from('preda_usuarios').update({ totp_secret: secret, totp_activo: false }).eq('id', s.id)
    if (error) return bad('No se pudo iniciar (¿ejecutó el SQL v27?): ' + error.message, 500)
    const uri = generateURI({ issuer: 'PREDA', label: u.email, secret }); return NextResponse.json({ secret, qr: await QRCode.toDataURL(uri, { margin: 1, width: 220 }) })
  }
  if (b.accion === 'activar') {
    if (!u.totp_secret) return bad('Primero genere el código QR')
    const r = await verify({ secret: u.totp_secret, token: String(b.codigo || '').replace(/\s/g, '') }); if (!r.valid) return bad('Código incorrecto. Revise la hora de su celular e intente de nuevo.')
    await db.from('preda_usuarios').update({ totp_activo: true }).eq('id', s.id); return NextResponse.json({ ok: true })
  }
  if (b.accion === 'desactivar') {
    if (!u.totp_activo) return NextResponse.json({ ok: true })
    if (!(await bcrypt.compare(String(b.password || ''), u.password))) return bad('Contraseña incorrecta', 401)
    const r = await verify({ secret: u.totp_secret, token: String(b.codigo || '').replace(/\s/g, '') }); if (!r.valid) return bad('Código incorrecto')
    await db.from('preda_usuarios').update({ totp_activo: false, totp_secret: null }).eq('id', s.id); return NextResponse.json({ ok: true })
  }
  return bad('Acción inválida')
}
