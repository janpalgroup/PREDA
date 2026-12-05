import { NextRequest, NextResponse } from 'next/server'
import { getCtx, esCtx } from '@/lib/alcance'
import { usuarioActual } from '@/lib/usuario'
import { efectivos } from '@/lib/permisos'
import { auditar } from '@/lib/auditoria'
export const dynamic = 'force-dynamic'
// Devuelve un enlace temporal (60 s) a la selfie. Solo RR.HH. de la MISMA empresa; cada consulta queda auditada.
export async function GET(req: NextRequest) {
  const c = await getCtx(); if (!esCtx(c)) return c
  const u = await usuarioActual(c.admin, c.s.id)
  if (!efectivos(u?.rol || c.s.rol, u?.permisos).includes('rrhh:marcaciones')) return NextResponse.json({ error: 'Sin permiso' }, { status: 403 })
  const id = req.nextUrl.searchParams.get('id'); if (!id) return NextResponse.json({ error: 'Falta id' }, { status: 400 })
  const { data: m } = await c.db.from('preda_marcaciones').select('foto_path,empresa_id,empleado_id').eq('id', id).eq('empresa_id', c.eid).maybeSingle()
  if (!m?.foto_path || !String(m.foto_path).startsWith(c.eid + '/')) return NextResponse.json({ error: 'Foto no disponible' }, { status: 404 })
  const { data, error } = await c.admin.storage.from('preda-marcaciones').createSignedUrl(m.foto_path, 60)
  if (error || !data) return NextResponse.json({ error: 'No se pudo abrir la foto' }, { status: 500 })
  await auditar(c.db, c.s, 'marcacion_foto_vista', 'empleado', m.empleado_id, {})
  return NextResponse.json({ url: data.signedUrl })
}
