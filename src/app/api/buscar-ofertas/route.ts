import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/auth'
import { ejecutarBusqueda } from '@/lib/buscar-ofertas-core'

export const runtime = 'nodejs'
export const maxDuration = 60

export async function POST(req: NextRequest) {
  const s = await getSession(); if (!s) return NextResponse.json({ error: 'No autenticado' }, { status: 401 }); if(s.rol==='colaborador')return NextResponse.json({error:'Su perfil solo tiene acceso a Mi portal'},{status:403}); 
  return ejecutarBusqueda(await req.json())
}

