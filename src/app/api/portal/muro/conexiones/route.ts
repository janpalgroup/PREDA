import { NextRequest, NextResponse } from 'next/server'
import { getCtx, esCtx } from '@/lib/alcance'
import { usuarioActual } from '@/lib/usuario'
import { efectivos } from '@/lib/permisos'
import { auditar } from '@/lib/auditoria'
import { puedePublicar } from '@/lib/muro'
import { guardarSecretos, leerSecretos, sincronizarEmpresa, traer } from '@/lib/muro-redes'
export const dynamic = 'force-dynamic'
export const maxDuration = 30
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s })
async function ctx() {
  const c = await getCtx(); if (!esCtx(c)) return { fallo: c as any }
  const u = await usuarioActual(c.admin, c.s.id); const rol = u?.rol || c.s.rol; if (!efectivos(rol, u?.permisos).includes('portal:mi')) return { fallo: err('Sin permiso', 403) }
  const { data: yo } = await c.db.from('preda_empleados').select('area,cargo').eq('empresa_id', c.eid).eq('usuario_id', c.s.id).maybeSingle()
  if (!puedePublicar(rol, yo)) return { fallo: err('Solo Marketing y gerencia', 403) }
  return { c }
}
const CAMPOS: Record<string, string[]> = { facebook: ['token'], instagram: ['token'], tiktok: ['client_key', 'client_secret', 'refresh_token'] }
// Nunca devuelve tokens: solo estado de cada conexión
export async function GET() {
  const x = await ctx(); if (x.fallo) return x.fallo; const c = (x as any).c
  const { data } = await c.db.from('preda_muro_conexiones').select('red,cuenta,activo,auto_publicar,ultimo_sync,ultimo_error,ultimo_total,secretos').eq('empresa_id', c.eid)
  return NextResponse.json((data || []).map((k: any) => ({ red: k.red, cuenta: k.cuenta, activo: k.activo, auto_publicar: k.auto_publicar, ultimo_sync: k.ultimo_sync, ultimo_error: k.ultimo_error, ultimo_total: k.ultimo_total, con_claves: !!k.secretos })))
}
export async function POST(req: NextRequest) {
  const x = await ctx(); if (x.fallo) return x.fallo; const c = (x as any).c; const b = await req.json().catch(() => ({}))
  if (b.accion === 'sincronizar') { const r = await sincronizarEmpresa(c.db, c.eid); await auditar(c.db, c.s, 'muro_sincronizar', 'muro', null, { r }); return NextResponse.json({ resultado: r }) }
  if (!CAMPOS[b.red]) return err('Red no válida')
  const { data: ex } = await c.db.from('preda_muro_conexiones').select('*').eq('empresa_id', c.eid).eq('red', b.red).maybeSingle()
  const sec = leerSecretos(ex?.secretos || null); CAMPOS[b.red].forEach(k => { const v = String(b[k] || '').trim(); if (v) sec[k] = v })   // campo vacío = conservar el actual
  const cuenta = b.red === 'tiktok' ? (ex?.cuenta || 'tiktok') : String(b.cuenta || ex?.cuenta || '').trim()
  if (b.red !== 'tiktok' && !cuenta) return err('Indique el ID de la página / cuenta')
  if (CAMPOS[b.red].some(k => !sec[k])) return err('Faltan datos de conexión')
  const fila = { empresa_id: c.eid, red: b.red, cuenta, secretos: guardarSecretos(sec), activo: b.activo !== false, auto_publicar: !!b.auto_publicar, updated_at: new Date().toISOString() }
  const { error } = await c.db.from('preda_muro_conexiones').upsert(fila, { onConflict: 'empresa_id,red' }); if (error) return err(error.message, 500)
  let prueba = ''; if (b.probar) { try { const r = await traer(b.red, cuenta, sec); prueba = `Conexión correcta: se leyeron ${r.items.length} publicaciones recientes.` } catch (e: any) { return NextResponse.json({ ok: true, aviso: 'Guardado, pero la prueba falló: ' + e.message }) } }
  await auditar(c.db, c.s, 'muro_conexion', 'muro', null, { red: b.red, activo: fila.activo }); return NextResponse.json({ ok: true, aviso: prueba })
}
