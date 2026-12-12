import { NextRequest, NextResponse } from 'next/server'
import { getCtx, esCtx } from '@/lib/alcance'
import { auditar } from '@/lib/auditoria'
import { reunirRespaldo } from '@/lib/respaldo'
import { respaldoLibro } from '@/lib/respaldo-libro'
export const dynamic = 'force-dynamic'
const _TABLAS_ANTIGUAS = ['preda_procesos', 'preda_candidatos', 'preda_entrevistas', 'preda_informes', 'preda_evaluaciones', 'preda_expedientes', 'preda_postulaciones', 'preda_seguimiento']
const csv = (rows: any[]) => {
  const cols: string[] = Array.from(rows.reduce((a: Set<string>, r: any) => { Object.keys(r).forEach(k => a.add(k)); return a }, new Set<string>())) as string[]
  const esc = (v: any) => { const t = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); return '"' + t.replace(/"/g, '""') + '"' }
  return '﻿' + [cols.join(',')].concat(rows.map((r: any) => cols.map(k => esc(r[k])).join(','))).join('\r\n')
}
// Respaldo / derecho de acceso: exporta toda la información de la empresa activa (solo jefatura o administrador)
export async function GET(req: NextRequest) {
  const c = await getCtx(); if (!esCtx(c)) return c
  if (!c.jefe) return NextResponse.json({ error: 'Solo jefatura o administrador' }, { status: 403 })
  const tabla = req.nextUrl.searchParams.get('tabla'); const formato = 'xlsx'   // todas las descargas son Excel
  const out: any = formato === 'xlsx' ? {} : await reunirRespaldo(c.db, c.eid, tabla)
  await auditar(c.db, c.s, 'exportar', tabla || 'todo', null, { formato: formato || 'json' })
  const f = (c.s as any).empresa_nombre ? String((c.s as any).empresa_nombre).replace(/[^a-z0-9]+/gi, '_') : 'empresa'
  if (formato === 'xlsx') { const buf = await respaldoLibro(c.db, { id: c.eid, nombre: (c.s as any).empresa_nombre || 'Empresa' }); return new NextResponse(new Uint8Array(buf), { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="Respaldo_PREDA_${f}_${new Date().toISOString().substring(0, 10)}.xlsx"` } }) }
  if (formato === 'csv' && tabla) return new NextResponse(csv(out[tabla] || []), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${f}_${tabla}.csv"` } })
  return new NextResponse(JSON.stringify({ exportado: new Date().toISOString(), empresa: (c.s as any).empresa_nombre || c.eid, ...out }, null, 2), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="${f}_respaldo.json"` } })
}
