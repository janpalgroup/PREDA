import { NextRequest, NextResponse } from 'next/server'
import { getCtx, esCtx } from '@/lib/alcance'
import { usuarioActual } from '@/lib/usuario'
import { efectivos } from '@/lib/permisos'
import { auditar } from '@/lib/auditoria'
import { vincularEmpleados } from '@/lib/vinculo'
export const dynamic = 'force-dynamic'
export const maxDuration = 60
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s })
async function ok(c: any) { const u = await usuarioActual(c.admin, c.s.id); return efectivos(u?.rol || c.s.rol, u?.permisos).includes('rrhh:empleados') }
// Usuarios de ESTA empresa (para vincular a la ficha) y vinculación/creación automática de accesos al portal
export async function GET() {
  const c = await getCtx(); if (!esCtx(c)) return c; if (!(await ok(c))) return err('Sin permiso', 403)
  const { data } = await c.admin.from('preda_usuarios').select('id,nombre,email,rol,empresas,activo').order('nombre')
  return NextResponse.json({ usuarios: (data || []).filter((u: any) => u.rol !== 'admin' && u.activo !== false && Array.isArray(u.empresas) && u.empresas.includes(c.eid)).map((u: any) => ({ id: u.id, nombre: u.nombre, email: u.email, rol: u.rol })) })
}
export async function POST(req: NextRequest) {
  const c = await getCtx(); if (!esCtx(c)) return c; if (!(await ok(c))) return err('Sin permiso', 403)
  const b = await req.json().catch(() => ({}))
  const r = await vincularEmpleados(c, { crear: !!b.crear, origin: new URL(req.url).origin, ids: Array.isArray(b.ids) ? b.ids : null, dnis: Array.isArray(b.dnis) ? b.dnis : null })
  await auditar(c.db, c.s, 'rrhh_vincular_accesos', 'empleado', null, { vinculados: r.vinculados, creados: r.creados, omitidos: r.omitidos.length })
  return NextResponse.json(r)
}
