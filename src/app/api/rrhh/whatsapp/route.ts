import { NextRequest, NextResponse } from 'next/server'
import { getCtx, esCtx } from '@/lib/alcance'
import { auditar } from '@/lib/auditoria'
import { cfgWa, waActivo, enviarWhatsApp, PLANTILLA_DEFECTO } from '@/lib/whatsapp'
export const dynamic = 'force-dynamic'
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s })
const esAdmin = (c: any) => ['admin', 'admin_empresa'].includes(c.s.rol)
// Estado del envío automático de ESTA empresa y prueba de envío (solo administradores)
export async function GET() {
  const c = await getCtx(); if (!esCtx(c)) return c; if (!esAdmin(c)) return err('Solo administradores', 403)
  const cfg = await cfgWa(c.admin); return NextResponse.json({ configurado: !!cfg, activo: await waActivo(c.admin, c.eid), plantilla: cfg?.plantilla || PLANTILLA_DEFECTO })
}
export async function POST(req: NextRequest) {
  const c = await getCtx(); if (!esCtx(c)) return c; if (!esAdmin(c)) return err('Solo administradores', 403)
  const b = await req.json().catch(() => ({}))
  if (typeof b.activo === 'boolean') {
    if (b.activo && !(await cfgWa(c.admin))) return err('Primero configure WhatsApp en Administración → Configuración → APIs')
    await c.admin.from('preda_config').upsert({ clave: 'wa_on_' + c.eid, valor: b.activo ? '1' : '0', updated_at: new Date().toISOString() }, { onConflict: 'clave' })
    await auditar(c.db, c.s, 'whatsapp_' + (b.activo ? 'activado' : 'desactivado'), 'empresa', c.eid, {}); return NextResponse.json({ ok: true })
  }
  if (b.probar) { const r = await enviarWhatsApp(c.admin, b.probar, 'Prueba de PREDA: los avisos automáticos por WhatsApp funcionan correctamente.'); return NextResponse.json(r) }
  return err('Solicitud inválida')
}
