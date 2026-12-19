import { NextRequest, NextResponse } from 'next/server'
import { createHash, randomBytes } from 'crypto'
import { actorAdmin, esActor, puedeSobre } from '@/lib/equipo'
import { enviarCorreo, plantillaCorreo } from '@/lib/correo'
import { auditar } from '@/lib/auditoria'
export const dynamic = 'force-dynamic'
// Solicitudes de restablecer contraseña pendientes que ESTE administrador puede resolver
export async function GET() {
  const a = await actorAdmin(); if (!esActor(a)) return a
  const desde = new Date(Date.now() - 3 * 864e5).toISOString()
  const { data: sol } = await a.db.from('preda_reset_solicitudes').select('id,usuario_id,created_at').eq('estado', 'pendiente').gte('created_at', desde).order('created_at', { ascending: false })
  const ids = Array.from(new Set((sol || []).map((x: any) => x.usuario_id)))
  const { data: us } = ids.length ? await a.db.from('preda_usuarios').select('id,nombre,email,rol,empresas,activo').in('id', ids) : { data: [] as any[] }
  const lista = (sol || []).map((x: any) => ({ x, u: (us || []).find((u: any) => u.id === x.usuario_id) })).filter(({ u }: any) => u && u.activo !== false && puedeSobre(a, u))
    .map(({ x, u }: any) => ({ id: x.id, nombre: u.nombre, email: u.email, rol: u.rol, fecha: x.created_at }))
  return NextResponse.json({ solicitudes: lista })
}
export async function POST(req: NextRequest) {
  const a = await actorAdmin(); if (!esActor(a)) return a
  const { id, accion } = await req.json()
  const { data: s } = await a.db.from('preda_reset_solicitudes').select('id,usuario_id,estado').eq('id', id).single()
  if (!s || s.estado !== 'pendiente') return NextResponse.json({ error: 'La solicitud ya no está pendiente' }, { status: 404 })
  const { data: u } = await a.db.from('preda_usuarios').select('id,nombre,email,rol,empresas,activo').eq('id', s.usuario_id).single()
  if (!u || !puedeSobre(a, u)) return NextResponse.json({ error: 'No tiene autoridad sobre este usuario' }, { status: 403 })
  const ahora = new Date().toISOString()
  if (accion === 'rechazar') {
    await a.db.from('preda_reset_solicitudes').update({ estado: 'rechazada', aprobado_por: a.s.id, resuelto_at: ahora }).eq('id', id)
    await auditar(a.db, a.s, 'clave_rechazada', 'usuario', u.id, {}); return NextResponse.json({ ok: true })
  }
  if (accion !== 'aprobar') return NextResponse.json({ error: 'Acción inválida' }, { status: 400 })
  await a.db.from('preda_reset_solicitudes').update({ estado: 'expirada' }).eq('usuario_id', u.id).eq('estado', 'aprobada')   // un solo enlace vigente por usuario
  const token = randomBytes(32).toString('hex')
  await a.db.from('preda_reset_solicitudes').update({ estado: 'aprobada', token_hash: createHash('sha256').update(token).digest('hex'), expira: new Date(Date.now() + 60 * 60 * 1000).toISOString(), aprobado_por: a.s.id, resuelto_at: ahora }).eq('id', id)
  const link = new URL(req.url).origin + '/restablecer?token=' + token
  const correo = await enviarCorreo(u.email, 'PREDA · Restablecer contraseña', plantillaCorreo('Restablecer su contraseña', `Su administrador aprobó su solicitud. Cree su nueva contraseña aquí (el enlace vence en 1 hora y sirve una sola vez):<br><br><a href="${link}">${link}</a><br><br>Si usted no la pidió, ignore este mensaje.`))
  await auditar(a.db, a.s, 'clave_aprobada', 'usuario', u.id, { correo_enviado: correo })
  return NextResponse.json({ ok: true, link, correo_enviado: correo, usuario: u.nombre })   // el enlace se muestra UNA vez al aprobador
}
