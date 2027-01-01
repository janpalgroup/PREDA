import { NextRequest, NextResponse } from 'next/server'
import { gzipSync } from 'zlib'
import { supabaseAdmin } from '@/lib/supabase'
import { reunirRespaldo } from '@/lib/respaldo'
import { respaldoLibro } from '@/lib/respaldo-libro'
import { enviarCorreo, plantillaCorreo } from '@/lib/correo'
export const dynamic = 'force-dynamic'
export const maxDuration = 60
// Respaldo automático semanal: lo ejecuta Vercel Cron (vercel.json). Envía a cada administrador un .json.gz por empresa.
export async function GET(req: NextRequest) {
  const sec = process.env.CRON_SECRET
  if (!sec || req.headers.get('authorization') !== 'Bearer ' + sec) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  const db = supabaseAdmin()
  const { data: admins } = await db.from('preda_usuarios').select('email,nombre').eq('rol', 'admin').eq('activo', true)
  const { data: emps } = await db.from('preda_empresas').select('id,nombre')
  const adjuntos: { filename: string; content: string }[] = []
  for (const e of (emps || [])) {
    const datos = await reunirRespaldo(db, e.id)
    const gz = gzipSync(Buffer.from(JSON.stringify({ exportado: new Date().toISOString(), empresa: e.nombre, ...datos })))
    const xl = await respaldoLibro(db, { id: e.id, nombre: e.nombre })
    adjuntos.push({ filename: `Respaldo_PREDA_${String(e.nombre).replace(/[^a-z0-9]+/gi, '_')}_${new Date().toISOString().substring(0, 10)}.xlsx`, content: xl.toString('base64') })
    adjuntos.push({ filename: `respaldo_${String(e.nombre).replace(/[^a-z0-9]+/gi, '_')}_${new Date().toISOString().substring(0, 10)}.json.gz`, content: gz.toString('base64') })
  }
  const peso = adjuntos.reduce((a, x) => a + x.content.length, 0)
  let enviados = 0
  if (peso < 30 * 1024 * 1024) for (const a of (admins || [])) if (await enviarCorreo(a.email, 'PREDA · Respaldo semanal', plantillaCorreo('Respaldo semanal', 'Adjunto el libro de Excel «Respaldo PREDA» de cada empresa (empleados, tiempo de servicio, planillas, accesos, asistencia, marcaciones, comisiones y demás datos) y una copia técnica (.json.gz). Guárdelo en un lugar seguro: contiene datos personales.'), adjuntos)) enviados++
  return NextResponse.json({ empresas: adjuntos.length, correos: enviados, omitido_por_tamano: peso >= 30 * 1024 * 1024 })
}
