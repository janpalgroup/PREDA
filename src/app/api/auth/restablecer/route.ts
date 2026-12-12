import { NextRequest, NextResponse } from 'next/server'
import { createHash } from 'crypto'
import bcrypt from 'bcryptjs'
import { supabaseAdmin } from '@/lib/supabase'
import { validarClave } from '@/lib/clave'
import { invalidarUsuarios } from '@/lib/usuario'
import { auditar } from '@/lib/auditoria'
export const dynamic = 'force-dynamic'
export async function POST(req: NextRequest) {
  const { token, password } = await req.json()
  if (!token || typeof token !== 'string' || token.length < 40) return NextResponse.json({ error: 'Enlace inválido' }, { status: 400 })
  const m = validarClave(String(password || '')); if (m) return NextResponse.json({ error: m }, { status: 400 })
  const db = supabaseAdmin(); const h = createHash('sha256').update(token).digest('hex')
  const { data: s } = await db.from('preda_reset_solicitudes').select('id,usuario_id,estado,expira').eq('token_hash', h).maybeSingle()
  if (!s || s.estado !== 'aprobada' || !s.expira || new Date(s.expira).getTime() < Date.now()) return NextResponse.json({ error: 'El enlace venció o ya fue usado. Pida otra solicitud en la pantalla de ingreso.' }, { status: 400 })
  const { error } = await db.from('preda_usuarios').update({ password: await bcrypt.hash(String(password), 10), updated_at: new Date().toISOString() }).eq('id', s.usuario_id).neq('rol', 'admin')
  if (error) return NextResponse.json({ error: 'No se pudo cambiar la contraseña' }, { status: 500 })
  await db.from('preda_reset_solicitudes').update({ estado: 'usada', token_hash: null, resuelto_at: new Date().toISOString() }).eq('id', s.id)
  invalidarUsuarios(); await auditar(db, { id: s.usuario_id }, 'clave_restablecida', 'usuario', s.usuario_id, {})
  return NextResponse.json({ ok: true })
}
