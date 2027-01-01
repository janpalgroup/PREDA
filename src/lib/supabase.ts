import { createClient } from '@supabase/supabase-js'
const URL  = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co'
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder'
const SVC  = process.env.SUPABASE_SERVICE_ROLE_KEY || 'placeholder'
export const supabase      = createClient(URL, ANON)
export const supabaseAdmin = () => createClient(URL, SVC, { auth: { autoRefreshToken:false, persistSession:false } })

// ── Cliente "por empresa" (modo estricto) ──
// Con SUPABASE_JWT_SECRET definido, cada petición habla con la base usando un token de corta duración que lleva la empresa y el usuario.
// Las políticas RLS del SQL v30 hacen que la PROPIA BASE rechace cualquier fila de otra empresa, aunque el código de la aplicación tuviera un error.
import { SignJWT } from 'jose'
export const modoEstricto = () => !!process.env.SUPABASE_JWT_SECRET
export async function supabaseTenant(t: { empresa_id: string; user_id: string; rol: string }) {
  const jwt = await new SignJWT({ role: 'authenticated', aud: 'authenticated', sub: t.user_id, empresa_id: t.empresa_id, rol: t.rol })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' }).setIssuedAt().setExpirationTime('5m').sign(new TextEncoder().encode(process.env.SUPABASE_JWT_SECRET || ''))
  return createClient(URL, ANON, { auth: { autoRefreshToken: false, persistSession: false }, global: { headers: { Authorization: 'Bearer ' + jwt } } })
}
