import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/auth'
import { pdfDocumento } from '@/lib/pdf-documento'
export const dynamic = 'force-dynamic'
// PDF de un informe de texto (acompaña al Excel en reportes)
export async function POST(req: NextRequest) {
  const s = await getSession(); if (!s) return NextResponse.json({ error: 'No autenticado' }, { status: 401 }); if (s.rol === 'colaborador') return NextResponse.json({ error: 'Su perfil solo tiene acceso a Mi portal' }, { status: 403 })
  const b = await req.json().catch(() => ({}))
  const buf = await pdfDocumento(String(b.titulo || 'Informe').substring(0, 120), String(b.texto || '').substring(0, 60000))
  return new NextResponse(new Uint8Array(buf), { headers: { 'Content-Type': 'application/pdf' } })
}
