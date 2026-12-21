import { NextRequest, NextResponse } from 'next/server'
import { getCtx, esCtx } from '@/lib/alcance'
import { usuarioActual } from '@/lib/usuario'
import { efectivos } from '@/lib/permisos'
import { auditar } from '@/lib/auditoria'
import { puedePublicar } from '@/lib/muro'
import { urlSegura, paginaFacebookValida, sincronizarFuentes } from '@/lib/muro-auto'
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
export async function GET() { const x = await ctx(); if (x.fallo) return x.fallo; const c = (x as any).c
  const { data } = await c.db.from('preda_muro_fuentes').select('id,tipo,nombre,url,activo,auto_publicar,ultimo_sync,ultimo_error,ultimo_total').eq('empresa_id', c.eid).order('created_at'); return NextResponse.json(data || []) }
export async function POST(req: NextRequest) {
  const x = await ctx(); if (x.fallo) return x.fallo; const c = (x as any).c; const b = await req.json().catch(() => ({}))
  if (b.accion === 'sincronizar') { const r = await sincronizarFuentes(c.db, c.eid); return NextResponse.json({ resultado: r }) }
  if (b.id) { const { error } = await c.db.from('preda_muro_fuentes').update({ activo: !!b.activo, auto_publicar: !!b.auto_publicar }).eq('empresa_id', c.eid).eq('id', b.id); if (error) return err(error.message, 500); return NextResponse.json({ ok: true }) }   // se desactiva, no se borra
  const tipo = b.tipo === 'fb_pagina' ? 'fb_pagina' : 'rss'; const url = String(b.url || '').trim(); const nombre = String(b.nombre || '').trim().slice(0, 80)
  if (!nombre) return err('Escriba un nombre'); if (tipo === 'rss' ? !urlSegura(url) : !paginaFacebookValida(url)) return err(tipo === 'rss' ? 'La dirección del RSS debe ser https:// de un sitio público' : 'Use el enlace https:// de una página pública de Facebook')
  const { error } = await c.db.from('preda_muro_fuentes').upsert({ empresa_id: c.eid, tipo, nombre, url, activo: true, auto_publicar: !!b.auto_publicar }, { onConflict: 'empresa_id,tipo,url' }); if (error) return err(error.message, 500)
  await auditar(c.db, c.s, 'muro_fuente', 'muro', null, { tipo, nombre }); return NextResponse.json({ ok: true })
}
