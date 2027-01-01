import { NextResponse } from 'next/server'
import { getSession } from '@/lib/auth'
import { supabaseAdmin } from '@/lib/supabase'
import { usuarioActual } from '@/lib/usuario'
import { efectivos } from '@/lib/permisos'
export const ROLES_GESTIONABLES = ['supervisor', 'gerencia', 'analista', 'planillero', 'colaborador']
export type Actor = { s: any; db: any; rol: 'admin' | 'admin_empresa'; empresa: string | null; ef: string[] }
// Quien administra: el administrador general o el administrador de UNA empresa (se lee fresco de la BD, nunca del token)
export async function actorAdmin(): Promise<Actor | NextResponse> {
  const s: any = await getSession(); if (!s) return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
  const db = supabaseAdmin(); const u = await usuarioActual(db, s.id)
  if (!u || u.activo === false || (u.rol !== 'admin' && u.rol !== 'admin_empresa')) return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
  if (u.rol === 'admin') return { s, db, rol: 'admin', empresa: null, ef: efectivos('admin', null) }
  const empresa = Array.isArray(u.empresas) && u.empresas.length === 1 ? u.empresas[0] : null
  if (!empresa) return NextResponse.json({ error: 'Su usuario no tiene una empresa asignada' }, { status: 403 })
  return { s: { ...s, rol: 'admin_empresa', empresa_id: empresa }, db, rol: 'admin_empresa', empresa, ef: efectivos('admin_empresa', u.permisos) }
}
export const esActor = (a: any): a is Actor => !(a instanceof NextResponse)
// ¿Puede este actor gestionar (aprobar claves, editar) a este usuario?
export const puedeSobre = (a: Actor, t: any) =>
  !!t && t.rol !== 'admin' && (a.rol === 'admin' || (t.rol !== 'admin_empresa' && Array.isArray(t.empresas) && t.empresas.includes(a.empresa)))
