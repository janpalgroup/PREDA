import { NextResponse } from 'next/server'
// El cambio de empresa con la sesión abierta está deshabilitado: la empresa se elige solo al iniciar sesión.
export async function POST() { return NextResponse.json({ error: 'Para cambiar de empresa cierre sesión e ingrese de nuevo.' }, { status: 403 }) }
